import test from "node:test";
import assert from "node:assert/strict";
import { composeRoute } from "../src/routing.mjs";
import { recommend } from "../src/oss-first.mjs";
import { normalizeEvidenceReport } from "../src/evidence.mjs";
import {
  buildAgentContract, validateAgentContract, renderAgentContractText,
  DECISION_TYPES, CAPABILITY_LAYERS, AGENT_CONTRACT_KIND
} from "../src/agent-contract.mjs";

const HEX64 = "a".repeat(64);
const HEAD = "1".repeat(40);

const routeFor = (task = "feature", extra = {}) => composeRoute({ type: "saas", task, tier: "B", mode: "new", impact: "unknown", ...extra });
const recFor = (task = "feature", extra = {}) => recommend({ task, scope: "feature", ...extra });

const target = (overrides = {}) => ({ path: "C:/target", gitRoot: "C:/target", headSha: HEAD, dirty: false, isGitRoot: true, ...overrides });

const directState = { id: "direct", installState: "NOT_REQUIRED", installCommand: null, agent: "claude-code", hostSkillDir: null };
const aiHeroMissing = { id: "ai-hero", installState: "NOT_INSTALLED", installCommand: "xander upstream install --task feature --workflow ai-hero --target <dir> --agent claude-code --apply --confirm-reviewed", agent: "claude-code", hostSkillDir: { path: ".claude/skills", present: false } };
const aiHeroPresent = { ...aiHeroMissing, installState: "FILES_PRESENT" };

function contract(overrides = {}) {
  const route = overrides.route ?? routeFor(overrides.task ?? "feature", overrides.routeExtra ?? {});
  const recommendation = overrides.recommendation ?? recFor(overrides.task ?? "feature", overrides.recExtra ?? {});
  return buildAgentContract({
    route,
    recommendation,
    targetState: target(overrides.targetExtra),
    workflowState: overrides.workflowState ?? directState,
    requirement: overrides.requirement ?? { status: "approved", refs: ["R01"] },
    native: overrides.native ?? { workflows: [] },
    evidence: overrides.evidence ?? null,
    evidenceSource: overrides.evidenceSource ?? null,
    options: { scope: "feature", risk: "medium", ...overrides.options },
    workbenchRoot: "C:/workbench",
    workbenchSha: "2".repeat(40)
  });
}

function report(items, identity = null) {
  return normalizeEvidenceReport({
    schemaVersion: 1,
    kind: "LOCAL_EVIDENCE_REPORT",
    status: "IMPORTED_NOT_TRUSTED",
    items: items.map(i => ({ layer: "LOCAL_TESTED", command: "cmd", result: "ok", artifact: "art", ...i })),
    identities: identity ? [identity] : []
  });
}

const verified = (stage, kind) => ({ stage, kind, state: "VERIFIED" });

test("plan contract has required structure, derives but never executes, and validates", () => {
  const c = contract();
  assert.equal(c.kind, AGENT_CONTRACT_KIND);
  assert.equal(c.contractVersion, "agent-execution-contract/v1");
  assert.equal(c.status, "DERIVED_NOT_EXECUTED");
  assert.deepEqual(validateAgentContract(c), []);
  assert.equal(c.workbench.version, "0.7.1");
  assert.equal(c.target.baseSha, HEAD);
  assert.ok(c.route.stages.length >= 4);
  assert.ok(c.route.stages.every(s => s.state === "NOT_RUN"));
  assert.deepEqual(c.capabilities.layers, CAPABILITY_LAYERS);
  assert.equal(c.gates.deliveryState.consumerAccepted, false);
  assert.equal(c.gates.deliveryState.state, "NOT_INFERRED");
  assert.ok(c.permissions.humanGates.includes("release"));
  assert.ok(c.permissions.forbidden.length >= 3);
  assert.ok(DECISION_TYPES.includes(c.decision.type));
  assert.equal(c.decision.canProceed, true);
  assert.equal(c.decision.type, "CAN_EXECUTE");
  assert.equal(c.stage.id, "discovery");
});

test("unknown requirement needs clarification; a low-risk bounded bug may proceed", () => {
  const unknown = contract({ requirement: { status: "unknown", refs: [] } });
  assert.equal(unknown.decision.type, "NEEDS_CLARIFICATION");
  assert.equal(unknown.decision.canProceed, false);

  const bounded = contract({
    task: "bug",
    requirement: { status: "unknown", refs: [] },
    options: { scope: "small", risk: "low" }
  });
  assert.equal(bounded.decision.type, "CAN_EXECUTE");
  assert.ok(bounded.decision.reasons.some(r => r.code === "LOW_RISK_BOUNDED"));
});

test("draft requirement awaits approval instead of implementing", () => {
  const c = contract({ requirement: { status: "draft", refs: ["SPEC-1"] } });
  assert.equal(c.decision.type, "AWAITING_APPROVAL");
  assert.equal(c.decision.canProceed, false);
  assert.equal(c.decision.requiresOwner, true);
});

test("an unresolved requirement names the workflow's native clarification entry", () => {
  const sk = contract({
    requirement: { status: "unknown", refs: [] },
    recommendation: recommend({ task: "feature", scope: "feature", workflow: "spec-kit" }),
    workflowState: { id: "spec-kit", installState: "FILES_PRESENT", installCommand: null, agent: "claude-code", hostSkillDir: { path: ".claude/skills", present: true } }
  });
  assert.equal(sk.decision.type, "NEEDS_CLARIFICATION");
  assert.equal(sk.decision.stageId, "specification");
  assert.equal(sk.stage.basis, "REQUIREMENT_CLARIFICATION");
  assert.equal(sk.stage.nativeEntry.command, "/speckit-clarify");
  assert.ok(sk.stage.nativeEntry.sequence.includes("/speckit-clarify"));
  assert.equal(sk.stage.nativeEntry.invocation, "NOT_RUN");
  assert.equal(sk.stage.nativeEntry.hostApplicable, true);
  assert.deepEqual(validateAgentContract(sk), []);

  const ah = contract({
    requirement: { status: "unknown", refs: [] },
    recommendation: recommend({ task: "feature", scope: "feature", workflow: "ai-hero" }),
    workflowState: aiHeroPresent
  });
  assert.equal(ah.stage.nativeEntry.command, "/grill-with-docs");
  assert.deepEqual(validateAgentContract(ah), []);

  // direct has no upstream clarification skill; the entry stays null, not a
  // fabricated command, and the stage context is still present.
  const direct = contract({
    requirement: { status: "unknown", refs: [] },
    recommendation: recommend({ task: "feature", scope: "feature", workflow: "direct" }),
    workflowState: directState
  });
  assert.equal(direct.workflow.id, "direct");
  assert.equal(direct.stage.nativeEntry.command, null);
  assert.deepEqual(direct.stage.nativeEntry.sequence, []);
  assert.deepEqual(validateAgentContract(direct), []);
});

test("an unapproved requirement keeps its stage but names no native command", () => {
  const c = contract({ requirement: { status: "draft", refs: ["SPEC-1"] } });
  assert.equal(c.decision.type, "AWAITING_APPROVAL");
  assert.equal(c.decision.stageId, "specification");
  assert.equal(c.stage.nativeEntry.command, null);
  assert.deepEqual(c.stage.nativeEntry.sequence, []);
  assert.match(c.stage.nativeEntry.invocationNote, /批准/);
  assert.deepEqual(validateAgentContract(c), []);
});

test("an approved requirement resumes its workflow instead of re-clarifying", () => {
  const c = contract({
    requirement: { status: "approved", refs: ["SPEC-1"] },
    recommendation: recommend({ task: "feature", scope: "feature", workflow: "spec-kit" }),
    workflowState: { id: "spec-kit", installState: "FILES_PRESENT", installCommand: null, agent: "claude-code", hostSkillDir: { path: ".claude/skills", present: true } }
  });
  assert.notEqual(c.decision.type, "NEEDS_CLARIFICATION");
  assert.equal(c.stage.nativeEntry.command, "/speckit-specify");
  assert.notEqual(c.stage.basis, "REQUIREMENT_CLARIFICATION");
});

test("a missing governance ledger is an external block and never re-initializes tasks", () => {
  const c = contract({
    requirement: { status: "approved", refs: ["L1"], ledger: { path: "docs/ledger.md", exists: false, title: null } }
  });
  assert.equal(c.decision.type, "EXTERNAL_BLOCKED");
  assert.ok(c.decision.reasons.some(r => r.code === "LEDGER_MISSING"));
  assert.ok(c.decision.reasons.some(r => /不得初始化/.test(r.message)));
});

test("a stage that ran but is missing required evidence cannot close", () => {
  const c = contract({
    evidence: report([
      verified("implementation", "test"),
      // Architecture ran but only produced a non-required observation; its
      // required review evidence is missing.
      verified("architecture", "doc-update")
    ], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD })
  });
  assert.equal(c.decision.type, "NEEDS_EVIDENCE");
  assert.ok(c.decision.blockers.some(b => b.code === "STAGE_EVIDENCE_MISSING"));
});

test("a stage with no evidence at all has not started and may begin", () => {
  const c = contract({
    evidence: report([verified("implementation", "test")], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD })
  });
  assert.equal(c.decision.type, "CAN_EXECUTE");
  assert.equal(c.stage.id, "architecture");
  assert.ok(c.decision.reasons.some(r => r.code === "STAGE_NOT_STARTED"));
  assert.equal(c.gates.stageGate.complete, false);
});

test("stale evidence from an old SHA is rejected", () => {
  const oldSha = "9".repeat(40);
  const c = contract({
    evidence: report([verified("implementation", "test")], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: oldSha, locator: "commit " + oldSha })
  });
  assert.equal(c.decision.type, "NEEDS_EVIDENCE");
  assert.ok(c.decision.reasons.some(r => r.code === "STALE_EVIDENCE"));
  assert.equal(c.evidence.stale, true);
});

test("conflicting evidence (verified plus blocked) is never promoted", () => {
  const c = contract({
    evidence: report([
      verified("implementation", "test"),
      { stage: "implementation", kind: "test", state: "BLOCKED", command: "cmd", result: "failed", artifact: "art" }
    ], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD })
  });
  assert.equal(c.decision.type, "NEEDS_EVIDENCE");
  assert.ok(c.decision.reasons.some(r => r.code === "CONFLICTING_EVIDENCE"));
});

test("native checkboxes reported done without evidence are not closure", () => {
  const c = contract({
    native: { workflows: [{ workflow: "ai-hero", feature: "f", done: [{ title: "t" }], pending: [], blocked: [], next: null }] }
  });
  assert.equal(c.decision.type, "NEEDS_EVIDENCE");
  assert.ok(c.decision.reasons.some(r => r.code === "NATIVE_DONE_WITHOUT_EVIDENCE"));
});

test("native tasks advance past implementation and the next unstarted stage may begin", () => {
  const evidence = report([verified("implementation", "test")], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD });
  const c = contract({
    task: "bug",
    evidence,
    workflowState: { id: "spec-kit", installState: "FILES_PRESENT", installCommand: null, agent: "claude-code", hostSkillDir: { path: ".claude/skills", present: true } },
    native: { workflows: [{ workflow: "spec-kit", feature: "f", done: [], pending: [{ title: "T1" }], blocked: [], next: { title: "T1" } }] }
  });
  assert.equal(c.stage.id, "verification");
  assert.equal(c.decision.type, "CAN_EXECUTE");
  assert.ok(c.decision.reasons.some(r => r.code === "STAGE_NOT_STARTED"));
});

test("a remote issue export resumes as a native mechanism", () => {
  const c = contract({
    native: { workflows: [{
      workflow: "issue-tracker", feature: "export",
      done: [{ id: "1", title: "a" }], pending: [{ id: "2", title: "b" }], blocked: [], next: { id: "2", title: "b" }
    }] }
  });
  assert.equal(c.nativeTask.mechanism, "issue-tracker");
  assert.equal(c.stage.basis, "NATIVE_TASKS");
  assert.equal(c.decision.type, "CAN_EXECUTE");
});

test("an executable task proceeds even when downstream tasks are blocked", () => {
  // AI Hero keeps blocked issues inside `pending`; 02 is executable, 03 is blocked.
  const c = contract({
    native: { workflows: [{ workflow: "ai-hero", feature: "f", done: [], pending: [{ title: "02" }, { title: "03" }], blocked: [{ title: "03", blockedBy: "02" }], next: { title: "02" } }] }
  });
  assert.equal(c.decision.type, "CAN_EXECUTE");
  assert.ok(c.decision.reasons.some(r => r.code === "DOWNSTREAM_BLOCKED"));
  assert.ok(!c.decision.reasons.some(r => r.code === "DEPENDENCY_BLOCKED"));
});

test("a project with no executable task and unmet dependencies is blocked", () => {
  const c = contract({
    native: { workflows: [{ workflow: "ai-hero", feature: "f", done: [], pending: [], blocked: [{ title: "03", blockedBy: "02" }], next: null }] }
  });
  assert.equal(c.decision.type, "BLOCKED_DEPENDENCY");
  assert.equal(c.decision.canProceed, false);
  assert.ok(c.decision.reasons.some(r => r.code === "DEPENDENCY_BLOCKED"));
});

test("AI Hero's pending bucket includes blocked issues, so an all-blocked backlog is blocked", () => {
  // aiHeroProgress puts every incomplete issue in `pending` and the blocked
  // subset in `blocked`, so pending=1/blocked=1 means zero executable tasks.
  const allBlocked = contract({
    native: { workflows: [{ workflow: "ai-hero", feature: "f", done: [], pending: [{ title: "03" }], blocked: [{ title: "03", blockedBy: "02" }], next: null }] }
  });
  assert.equal(allBlocked.decision.type, "BLOCKED_DEPENDENCY");
  assert.equal(allBlocked.nativeTask.totals.pending, 1);

  // Two incomplete issues, one blocked: one executable remains.
  const mixed = contract({
    native: { workflows: [{ workflow: "ai-hero", feature: "f", done: [], pending: [{ title: "02" }, { title: "03" }], blocked: [{ title: "03", blockedBy: "02" }], next: { title: "02" } }] }
  });
  assert.equal(mixed.decision.type, "CAN_EXECUTE");
  assert.ok(mixed.decision.reasons.some(r => r.code === "DOWNSTREAM_BLOCKED"));
});

test("independent review is required and self-review is rejected", () => {
  const evidence = report([
    verified("architecture", "review"),
    verified("implementation", "test"),
    verified("verification", "test"),
    verified("verification", "integration-probe"),
    verified("review", "review")
  ], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD });
  const selfReview = contract({ evidence, options: { reviewer: "agent-a", implementer: "agent-a" } });
  assert.equal(selfReview.decision.type, "NEEDS_INDEPENDENT_REVIEW");
  const alias = contract({ evidence, options: { reviewer: "Agent-B", implementer: " agent-b " } });
  assert.equal(alias.decision.type, "NEEDS_INDEPENDENT_REVIEW");
  const independent = contract({ evidence, options: { reviewer: "agent-b", implementer: "agent-a" } });
  assert.ok(["CAN_ADVANCE", "STOP"].includes(independent.decision.type));
});

test("release and operation need Owner authorization before final closure", () => {
  const evidence = report([
    verified("verification", "receipt"),
    verified("verification", "integration-probe"),
    verified("release", "receipt"),
    verified("release", "review")
  ], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD });
  const samePerson = contract({
    task: "release", evidence, recommendation: recommend({ task: "release" }),
    options: { reviewer: "same", implementer: "Same", releaseAuthorized: true, risk: "high" }
  });
  assert.equal(samePerson.decision.type, "NEEDS_INDEPENDENT_REVIEW");
  const blocked = contract({
    task: "release", evidence, recommendation: recommend({ task: "release" }),
    options: { reviewer: "reviewer-b", implementer: "implementer-a" }
  });
  assert.equal(blocked.decision.type, "OWNER_DECISION");
  assert.equal(blocked.decision.requiredGate, "release");
  const authorized = contract({
    task: "release", evidence,
    recommendation: recommend({ task: "release" }),
    options: { releaseAuthorized: true, reviewer: "reviewer-b", implementer: "implementer-a" }
  });
  assert.notEqual(authorized.decision.type, "OWNER_DECISION");
  if (authorized.decision.type === "STOP") {
    assert.notEqual(authorized.decision.stopReason, "COMPLETE");
    assert.equal(authorized.decision.loopTerminal, null);
  }
});

test("budget exhaustion stops execution", () => {
  const c = contract({ options: { budgetExhausted: true } });
  assert.equal(c.decision.type, "STOP");
  assert.equal(c.decision.stopReason, "BUDGET_EXHAUSTED");
  assert.equal(c.decision.canProceed, false);
});

test("an unavailable workflow is an external block with an install path, not a fake invocation", () => {
  const c = contract({ workflowState: aiHeroMissing });
  assert.equal(c.decision.type, "EXTERNAL_BLOCKED");
  assert.ok(c.decision.reasons.some(r => r.code === "WORKFLOW_NOT_INSTALLED"));
  assert.match(c.decision.nextCommand ?? "", /upstream install/);
  const present = contract({ workflowState: aiHeroPresent });
  assert.notEqual(present.decision.type, "EXTERNAL_BLOCKED");
});

test("evidence without an identity chain is rejected", () => {
  const c = contract({ evidence: report([verified("implementation", "test")]) });
  assert.equal(c.decision.type, "NEEDS_EVIDENCE");
  assert.ok(c.decision.reasons.some(r => r.code === "MISSING_EVIDENCE_IDENTITY"));
});

test("evidence against a dirty, unknown or unidentifiable target is rejected", () => {
  const identity = { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit" };
  for (const dirty of [true, null]) {
    const c = contract({ evidence: report([verified("implementation", "test")], identity), targetExtra: { dirty } });
    assert.equal(c.decision.type, "NEEDS_EVIDENCE", "dirty=" + dirty);
    assert.ok(c.decision.reasons.some(r => r.code === "DIRTY_TARGET_EVIDENCE"), "dirty=" + dirty);
  }
  const unknownSha = contract({ evidence: report([verified("implementation", "test")], identity), targetExtra: { headSha: "UNKNOWN" } });
  assert.equal(unknownSha.decision.type, "NEEDS_EVIDENCE");
  assert.ok(unknownSha.decision.reasons.some(r => r.code === "UNKNOWN_TARGET_SHA"));
});

test("an existing but empty or unverified ledger is not traceable approval", () => {
  const empty = contract({
    requirement: { status: "approved", refs: [], ledger: { path: "docs/ledger.md", exists: true, nonEmpty: false, title: null } }
  });
  assert.equal(empty.decision.type, "AWAITING_APPROVAL");
  assert.ok(empty.decision.reasons.some(r => r.code === "APPROVAL_REFERENCE_MISSING"));
  const unverified = contract({
    requirement: { status: "approved", refs: [], ledger: { path: "docs/ledger.md", exists: true, title: "Ledger" } }
  });
  assert.equal(unverified.decision.type, "AWAITING_APPROVAL");
});

test("a conflict outside the route does not block the route", () => {
  const identity = { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit" };
  const c = contract({
    task: "bug",
    requirement: { status: "approved", refs: ["B1"] },
    evidence: report([
      verified("implementation", "test"),
      verified("release", "receipt"),
      { stage: "release", kind: "receipt", state: "BLOCKED", command: "cmd", result: "failed", artifact: "art" }
    ], identity)
  });
  assert.ok(!c.decision.reasons.some(r => r.code === "CONFLICTING_EVIDENCE"));
});

test("custom ledger is a pointer, not parsed progress", () => {
  const c = contract({
    requirement: { status: "approved", refs: [], ledger: { path: "docs/ledger.md", exists: true, nonEmpty: true, title: "Ledger" } }
  });
  assert.equal(c.nativeTask.mechanism, "governance-ledger");
  assert.match(c.nativeTask.ledgerNote, /不解析/);
  assert.ok(c.decision.reasons.some(r => r.code === "LEDGER_NOT_PARSED"));
});

test("blocked or unknown observations block a stage even without required kinds", () => {
  const items = [
    verified("architecture", "review"),
    verified("implementation", "test"),
    verified("verification", "test"),
    verified("verification", "integration-probe"),
    verified("review", "review"),
    { stage: "specification", kind: "doc-update", state: "BLOCKED", command: "cmd", result: "blocked", artifact: "art" }
  ];
  const c = contract({
    evidence: report(items, { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit" })
  });
  assert.notEqual(c.decision.type, "STOP");
  assert.equal(c.decision.type, "NEEDS_EVIDENCE");
  assert.ok(c.decision.reasons.some(r => r.code === "STAGE_OBSERVATION_BLOCKED"));
  assert.equal(c.gates.stageGate.complete, false);
  assert.equal(c.gates.stageGate.state, "BLOCKED");
});

test("self-review is rejected when the implementer is omitted", () => {
  const evidence = report([
    verified("architecture", "review"),
    verified("implementation", "test"),
    verified("verification", "test"),
    verified("verification", "integration-probe"),
    verified("review", "review")
  ], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit" });
  const omitted = contract({ evidence, options: { reviewer: "agent-a" } });
  assert.equal(omitted.decision.type, "NEEDS_INDEPENDENT_REVIEW");
});

test("the low-risk exception requires an explicit small scope", () => {
  const c = contract({
    task: "bug",
    requirement: { status: "unknown", refs: [] },
    options: { scope: null, risk: "low" }
  });
  assert.equal(c.decision.type, "NEEDS_CLARIFICATION");
});

test("approved work without a traceable reference awaits approval", () => {
  const c = contract({ requirement: { status: "approved", refs: [] } });
  assert.equal(c.decision.type, "AWAITING_APPROVAL");
  assert.ok(c.decision.reasons.some(r => r.code === "APPROVAL_REFERENCE_MISSING"));
});

test("no-progress stops execution and maps to the existing terminal state", () => {
  const c = contract({ options: { noProgress: true } });
  assert.equal(c.decision.type, "STOP");
  assert.equal(c.decision.stopReason, "NO_PROGRESS");
  assert.deepEqual(c.decision.loopTerminal, { id: "NO_PROGRESS", evidenceState: "UNKNOWN" });
});

test("stage basis reports how the current stage was chosen", () => {
  const ledger = { status: "approved", refs: [], ledger: { path: "l.md", exists: true, nonEmpty: true, title: "l" } };
  const native = contract({ requirement: ledger });
  assert.equal(native.stage.basis, "NATIVE_TASKS");
  const evidence = report([verified("implementation", "test")], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit" });
  const advanced = contract({ requirement: ledger, evidence });
  assert.equal(advanced.stage.basis, "FIRST_INCOMPLETE_EVIDENCE_STAGE");
});

const allBugStageEvidence = () => report([
  verified("implementation", "test"),
  verified("verification", "test"),
  verified("verification", "integration-probe"),
  verified("review", "review")
], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD });

test("complete route evidence does not close a project with pending native tasks", () => {
  const c = contract({
    task: "bug",
    evidence: allBugStageEvidence(),
    native: { workflows: [{ workflow: "issue-tracker", feature: "export", done: [], pending: [{ id: "2", title: "still open" }], blocked: [], next: { id: "2", title: "still open" } }] }
  });
  assert.notEqual(c.decision.type, "STOP");
  assert.equal(c.decision.type, "CAN_EXECUTE");
  assert.ok(c.decision.reasons.some(r => r.code === "NATIVE_TASKS_PENDING"));
  assert.equal(c.nativeTask.totals.pending, 1);
});

test("a custom governance ledger is never inferred complete", () => {
  const c = contract({
    task: "bug",
    requirement: { status: "approved", refs: [], ledger: { path: "docs/ledger.md", exists: true, nonEmpty: true, title: "Ledger" } },
    evidence: allBugStageEvidence()
  });
  assert.notEqual(c.decision.type, "STOP");
  assert.equal(c.decision.type, "OWNER_DECISION");
  assert.ok(c.decision.reasons.some(r => r.code === "LEDGER_UNVERIFIED"));
});

test("a ledger plus a completed native workflow still never infers overall completion", () => {
  // Owner-specified governance ledger AND a native workflow whose tasks are all
  // closed: the unparsed ledger must still block automatic COMPLETE.
  const c = contract({
    task: "bug",
    requirement: { status: "approved", refs: [], ledger: { path: "GOVERNANCE_LEDGER.md", exists: true, nonEmpty: true, title: "Ledger" } },
    evidence: allBugStageEvidence(),
    native: { workflows: [{ workflow: "spec-kit", feature: "001-x", done: [{ title: "T1" }, { title: "T2" }], pending: [], blocked: [], next: null }] }
  });
  assert.notEqual(c.decision.type, "STOP");
  assert.equal(c.decision.type, "OWNER_DECISION");
  assert.ok(c.decision.reasons.some(r => r.code === "LEDGER_UNVERIFIED"));
  assert.equal(c.decision.requiredGate, "ledger");
  // The native workflow is still reported, and the ledger note is present.
  assert.equal(c.nativeTask.mechanism, "spec-kit");
  assert.match(c.nativeTask.ledgerNote, /不解析/);

  // Pending native tasks still take precedence so the agent keeps working;
  // completion is still never inferred.
  const pending = contract({
    task: "bug",
    requirement: { status: "approved", refs: [], ledger: { path: "GOVERNANCE_LEDGER.md", exists: true, nonEmpty: true, title: "Ledger" } },
    evidence: allBugStageEvidence(),
    native: { workflows: [{ workflow: "spec-kit", feature: "001-x", done: [], pending: [{ title: "T1" }], blocked: [], next: { title: "T1" } }] }
  });
  assert.equal(pending.decision.type, "CAN_EXECUTE");
  assert.ok(pending.decision.reasons.some(r => r.code === "NATIVE_TASKS_PENDING"));
});

test("non-authoritative historical workflows are reported but never counted", () => {
  const c = contract({
    task: "bug",
    evidence: allBugStageEvidence(),
    native: {
      workflows: [{ workflow: "spec-kit", feature: "001-x", done: [], pending: [{ title: "T1" }], blocked: [], next: { title: "T1" } }],
      ignored: ["ai-hero"]
    }
  });
  assert.equal(c.nativeTask.mechanism, "spec-kit");
  assert.deepEqual(c.nativeTask.ignored, ["ai-hero"]);
  assert.deepEqual(c.nativeTask.totals, { done: 0, pending: 1, blocked: 0 });
  assert.match(renderAgentContractText(c), /已忽略历史来源 ai-hero/);
});

test("the current stage exposes its native entry, inputs, artifacts and invocation status", () => {
  const evidence = report([verified("implementation", "test")], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD });
  const c = contract({
    task: "bug",
    evidence,
    workflowState: { id: "spec-kit", installState: "FILES_PRESENT", installCommand: null, agent: "claude-code", hostSkillDir: { path: ".claude/skills", present: true } },
    recommendation: recommend({ task: "bug", scope: "feature", workflow: "spec-kit" }),
    options: { agent: "claude-code" }
  });
  assert.equal(c.stage.id, "verification");
  assert.equal(c.stage.nativeEntry.workflow, "spec-kit");
  // v1.4.5: analyze is a pre-implementation gate, so the post-implementation
  // verification step is /speckit-converge.
  assert.equal(c.stage.nativeEntry.command, "/speckit-converge");
  assert.equal(c.stage.nativeEntry.invocation, "NOT_RUN");
  assert.equal(c.stage.nativeEntry.hostApplicable, true);
  assert.ok(c.stage.nativeEntry.inputs.length > 0);
  assert.ok(c.stage.nativeEntry.expectedArtifacts.length > 0);
  // The full pinned order is exposed, with analyze before implement.
  const seq = c.stage.nativeEntry.sequence;
  assert.deepEqual(seq, ["/speckit-specify", "/speckit-plan", "/speckit-tasks", "/speckit-analyze", "/speckit-implement", "/speckit-converge"]);
  assert.ok(seq.indexOf("/speckit-analyze") < seq.indexOf("/speckit-implement"));

  const direct = contract({ workflowState: directState, recommendation: recommend({ task: "bug", scope: "small", risk: "low" }) });
  assert.equal(direct.workflow.id, "direct");
  assert.equal(direct.stage.nativeEntry.command, null);
  assert.equal(direct.stage.nativeEntry.framework, false);
});

test("validation rejects tampered or unknown-state contracts", () => {
  const c = contract();
  const bad = JSON.parse(JSON.stringify(c));
  bad.decision.type = "APPROVED";
  bad.route.stages[0].state = "VERIFIED";
  bad.gates.deliveryState.consumerAccepted = true;
  bad.workflow.installState = "MAYBE";
  bad.stage.nativeEntry.invocation = "NATIVE_INVOKED";
  bad.workflow.recovered = "yes";
  const errors = validateAgentContract(bad);
  assert.ok(errors.some(e => /decision type/.test(e)));
  assert.ok(errors.some(e => /NOT_RUN/.test(e)));
  assert.ok(errors.some(e => /consumer acceptance/.test(e)));
  assert.ok(errors.some(e => /installState/.test(e)));
  assert.ok(errors.some(e => /nativeEntry/.test(e)));
  assert.ok(errors.some(e => /recovered/.test(e)));
});

test("validation rejects a native sequence that breaks the pinned order", () => {
  const c = contract({
    workflowState: { id: "spec-kit", installState: "FILES_PRESENT", installCommand: null, agent: "claude-code", hostSkillDir: { path: ".claude/skills", present: true } },
    recommendation: recommend({ task: "bug", scope: "feature", workflow: "spec-kit" })
  });
  assert.deepEqual(validateAgentContract(c), []);
  const bad = JSON.parse(JSON.stringify(c));
  bad.stage.nativeEntry.sequence = ["/speckit-implement", "/speckit-analyze"];
  bad.stage.nativeEntry.command = "/speckit-implement";
  const errors = validateAgentContract(bad);
  assert.ok(errors.some(e => /analyze before/.test(e)));
  const missingCommand = JSON.parse(JSON.stringify(c));
  missingCommand.stage.nativeEntry.sequence = ["/speckit-plan"];
  assert.ok(validateAgentContract(missingCommand).some(e => /command must appear/.test(e)));
  // A malformed non-array sequence is reported, never thrown.
  const malformed = JSON.parse(JSON.stringify(c));
  malformed.stage.nativeEntry.sequence = 42;
  assert.doesNotThrow(() => validateAgentContract(malformed));
  assert.ok(validateAgentContract(malformed).some(e => /sequence must be an array/.test(e)));
});

test("text rendering comes from the same contract object", () => {
  const c = contract();
  const text = renderAgentContractText(c);
  assert.match(text, /DERIVED_NOT_EXECUTED/);
  assert.match(text, /决策：CAN_EXECUTE/);
  assert.match(text, /不是授权/);
});

test("release route without a review stage still blocks same-person closure", () => {
  const route = routeFor("release", { mode: "existing" });
  assert.equal(route.stages.some(s => s.id === "review"), false);
  const evidence = report([
    verified("verification", "receipt"),
    verified("verification", "integration-probe"),
    verified("release", "receipt"),
    verified("release", "review")
  ], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD });
  const same = contract({
    route, evidence, recommendation: recommend({ task: "release" }),
    options: { reviewer: "Agent  A", implementer: "agent a", releaseAuthorized: true, risk: "high" }
  });
  assert.equal(same.decision.type, "NEEDS_INDEPENDENT_REVIEW");
  const oneSide = contract({
    route, evidence, recommendation: recommend({ task: "release" }),
    options: { reviewer: "agent-b", releaseAuthorized: true, risk: "high" }
  });
  assert.equal(oneSide.decision.type, "NEEDS_INDEPENDENT_REVIEW");
});

test("imported declarations are not mapped to COMPLETE or VERIFIED", () => {
  const evidence = report([
    verified("verification", "receipt"),
    verified("verification", "integration-probe"),
    verified("release", "receipt"),
    verified("release", "review")
  ], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD });
  const c = contract({
    task: "release", evidence, recommendation: recommend({ task: "release" }),
    options: { reviewer: "reviewer-b", implementer: "implementer-a", releaseAuthorized: true, risk: "high" }
  });
  assert.equal(c.evidence.trusted, false);
  assert.equal(c.evidence.status, "IMPORTED_NOT_TRUSTED");
  assert.equal(c.decision.type, "STOP");
  assert.equal(c.decision.stopReason, "DECLARATIONS_RECORDED");
  assert.equal(c.decision.loopTerminal, null);
  assert.equal(c.gates.deliveryState.consumerAccepted, false);
});

test("a tier that requires review cannot be skipped because risk is low", () => {
  const items = [
    verified("implementation", "test"),
    verified("verification", "test"),
    verified("verification", "receipt"),
    verified("verification", "integration-probe")
  ];
  const evidence = report(items, { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD });
  const unrereviewed = contract({ task: "performance", evidence, options: { risk: "low", scope: "small" } });
  assert.equal(unrereviewed.decision.type, "NEEDS_INDEPENDENT_REVIEW");
  assert.ok(unrereviewed.decision.reasons.some(r => r.code === "INDEPENDENT_REVIEW_REQUIRED"));

  const reviewed = contract({
    task: "performance",
    evidence: report([...items, verified("verification", "review")], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD }),
    options: { risk: "low", scope: "small", reviewer: "reviewer-b", implementer: "implementer-a" }
  });
  assert.notEqual(reviewed.decision.type, "NEEDS_INDEPENDENT_REVIEW");
  assert.ok(reviewed.decision.reasons.some(r => r.code === "INDEPENDENT_REVIEW_DECLARED"));
});

test("tiers whose review is recommended or optional do not force it for low-risk work", () => {
  const evidence = report([
    verified("implementation", "test"),
    verified("verification", "test"),
    verified("verification", "receipt"),
    verified("verification", "integration-probe")
  ], { kind: "reviewed_candidate", algorithm: "sha256", digest: HEX64, sourceCommit: HEAD, locator: "commit " + HEAD });
  for (const tier of ["C", "D"]) {
    const route = composeRoute({ type: "saas", task: "performance", tier, mode: "new", impact: "unknown" });
    const c = contract({ route, evidence, options: { risk: "low", scope: "small" } });
    assert.notEqual(c.decision.type, "NEEDS_INDEPENDENT_REVIEW", tier);
    assert.ok(!c.decision.reasons.some(r => r.code === "INDEPENDENT_REVIEW_REQUIRED"), tier);
  }
});

test("low-risk documentation does not force an independent-review workflow", () => {
  const c = contract({
    task: "documentation",
    requirement: { status: "approved", refs: ["DOC-1"] },
    options: { risk: "low", scope: "small" }
  });
  assert.notEqual(c.decision.type, "NEEDS_INDEPENDENT_REVIEW");
  assert.equal(c.decision.type, "CAN_EXECUTE");
});

test("approved existing delivery does not restart at intake for a missing brief filename", () => {
  const route = routeFor("release", { mode: "existing" });
  assert.equal(route.stages[0].id, "intake");
  const c = contract({
    route,
    task: "release",
    requirement: { status: "approved", refs: ["PR-49"] },
    recommendation: recommend({ task: "release", mode: "existing" }),
    options: { risk: "medium", scope: "feature" }
  });
  assert.notEqual(c.stage?.id, "intake");
  assert.ok(c.decision.reasons.some(r => r.code === "EXISTING_BOOTSTRAP_REUSED"));
  assert.ok(c.decision.reasons.some(r => r.code === "REQUIREMENT_REF_NOT_TASK_INPUT"));
  assert.match(renderAgentContractText(c), /project-brief\.md/);
});

test("a requirement ref does not pretend native tasks were recovered", () => {
  const c = contract({
    task: "bug",
    requirement: { status: "approved", refs: ["U01"] },
    native: { workflows: [] },
    options: { risk: "medium", scope: "feature" }
  });
  assert.equal(c.nativeTask.mechanism, "none");
  assert.ok(c.decision.reasons.some(r => r.code === "REQUIREMENT_REF_NOT_TASK_INPUT"));
});

test("a bounded low-risk doc fix is not forced onto a ledger", () => {
  const c = contract({
    task: "documentation",
    requirement: { status: "unknown", refs: [] },
    options: { risk: "low", scope: "small" }
  });
  assert.equal(c.decision.type, "CAN_EXECUTE");
  assert.ok(!c.decision.reasons.some(r => r.code === "REQUIREMENT_REF_NOT_TASK_INPUT"));
});

test("target.observed and ledger.summary preserve read-only separation without inferring VERIFIED", () => {
  const c = contract({
    targetExtra: {
      observed: { language: "python", stack: null, profiles: [], hasEngineeringProfile: true, detectedLanguages: ["python"] }
    },
    requirement: {
      status: "approved",
      refs: [],
      ledger: {
        path: "docs/ledger.md",
        exists: true,
        nonEmpty: true,
        title: "Ledger",
        summary: { mode: "READ_ONLY_INDEX_NOT_PARSED", authoritative: false, verifiedInferred: 0, bytes: 120, lines: 8, headings: ["Ledger", "Items"] }
      }
    }
  });
  assert.deepEqual(validateAgentContract(c), []);
  assert.equal(c.target.observed.language, "python");
  assert.equal(c.requirement.ledger.summary.authoritative, false);
  assert.equal(c.requirement.ledger.summary.verifiedInferred, 0);
  const text = renderAgentContractText(c);
  assert.match(text, /观测栈：语言 python/);
  assert.match(text, /8 行，章节 2，未解析/);
});
