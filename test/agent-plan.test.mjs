import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname, win32 } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveInputPath } from "../tools/agent-cli.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function runPlan(args, cwd = ROOT) {
  return spawnSync(process.execPath, ["tools/xander.mjs", "plan", ...args], { cwd, encoding: "utf8" });
}

function initRepo(dir) {
  const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  assert.equal(git("init", "-q").status, 0);
  git("config", "user.email", "test@example.invalid");
  git("config", "user.name", "Test");
  writeFileSync(join(dir, "README.md"), "# target\n");
  git("add", "README.md");
  assert.equal(git("commit", "-qm", "init").status, 0);
  return spawnSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).stdout.trim();
}

test("plan emits a valid contract for an approved, direct-workflow task", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-"));
  try {
    initRepo(dir);
    const r = runPlan(["--target", dir, "--type", "saas", "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.kind, "AGENT_EXECUTION_CONTRACT");
    assert.equal(c.status, "DERIVED_NOT_EXECUTED");
    assert.equal(c.requirement.status, "approved");
    assert.deepEqual(c.requirement.refs, ["REQ-1"]);
    assert.equal(c.workflow.id, "direct");
    assert.equal(c.workflow.override, true);
    assert.equal(c.workflow.installState, "NOT_REQUIRED");
    assert.equal(c.decision.type, "CAN_EXECUTE");
    assert.equal(c.decision.canProceed, true);
    assert.equal(c.target.isGitRoot, true);
    assert.match(c.target.baseSha, /^[0-9a-f]{40}$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan blocks an unknown requirement with clarification (exit 0, blocking decision)", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-unknown-"));
  try {
    const r = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.requirement.status, "unknown");
    assert.equal(c.decision.type, "NEEDS_CLARIFICATION");
    assert.equal(c.decision.canProceed, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan treats a missing governance ledger as a block, not a new task list", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-ledger-"));
  try {
    initRepo(dir);
    const r = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--ledger", "docs/governance-ledger.md", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.requirement.ledger.exists, false);
    assert.equal(c.decision.type, "EXTERNAL_BLOCKED");
    assert.ok(c.decision.reasons.some(x => x.code === "LEDGER_MISSING"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan resumes native AI Hero tasks without a task database", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-aihero-"));
  try {
    initRepo(dir);
    mkdirSync(join(dir, ".scratch", "demo", "issues"), { recursive: true });
    writeFileSync(join(dir, ".scratch", "demo", "spec.md"), "# Order approval\n\n**Status:** approved\n");
    writeFileSync(join(dir, ".scratch", "demo", "issues", "01-a.md"), "# 01: A\n\n**Blocked by:** None\n\n- [x] one\n");
    writeFileSync(join(dir, ".scratch", "demo", "issues", "02-b.md"), "# 02: B\n\n**Blocked by:** 01: A\n\n- [ ] two\n");
    const r = runPlan(["--target", dir, "--task", "bug", "--scope", "small", "--risk", "low",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.nativeTask.mechanism, "ai-hero");
    assert.equal(c.nativeTask.totals.done, 1);
    assert.equal(c.nativeTask.totals.pending, 1);
    assert.equal(c.decision.type, "CAN_EXECUTE");
    assert.equal(c.stage.id, "implementation");
    // The existing AI Hero footprint is recovered instead of switching to the
    // low-risk "direct" heuristic for this bug.
    assert.equal(c.workflow.id, "ai-hero");
    assert.equal(c.workflow.recovered, true);
    assert.equal(c.capabilities.status.FILES_INSTALLED, "FILES_PRESENT");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan treats an all-blocked AI Hero backlog as a dependency block", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-aihero-blocked-"));
  try {
    initRepo(dir);
    mkdirSync(join(dir, ".scratch", "demo", "issues"), { recursive: true });
    writeFileSync(join(dir, ".scratch", "demo", "spec.md"), "# Blocked\n\n**Status:** approved\n");
    writeFileSync(join(dir, ".scratch", "demo", "issues", "01-a.md"), "# 01: A\n\n**Blocked by:** 9: missing\n\n- [ ] one\n");
    const r = runPlan(["--target", dir, "--task", "feature", "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.workflow.id, "ai-hero");
    assert.equal(c.nativeTask.totals.pending, 1);
    assert.equal(c.nativeTask.totals.blocked, 1);
    assert.equal(c.decision.type, "BLOCKED_DEPENDENCY");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan reads Spec Kit native tasks and honors an explicit workflow pin", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-speckit-"));
  try {
    initRepo(dir);
    mkdirSync(join(dir, ".specify"), { recursive: true });
    mkdirSync(join(dir, "specs", "001-orders"), { recursive: true });
    writeFileSync(join(dir, ".specify", "feature.json"), JSON.stringify({ feature_directory: "specs/001-orders" }));
    writeFileSync(join(dir, "specs", "001-orders", "spec.md"), "# Orders\n\n**Status**: Approved\n");
    writeFileSync(join(dir, "specs", "001-orders", "tasks.md"), "# Tasks: Orders\n\n- [ ] T001 open\n");
    const r = runPlan(["--target", dir, "--type", "saas", "--task", "feature", "--workflow", "spec-kit",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.workflow.id, "spec-kit");
    assert.equal(c.workflow.existingWorkflow, "spec-kit");
    assert.equal(c.workflow.conflictWithExisting, false);
    assert.ok(["FILES_PRESENT", "INTEGRATION_PRESENT"].includes(c.workflow.installState));
    assert.equal(c.nativeTask.mechanism, "spec-kit");
    assert.equal(c.decision.type, "CAN_EXECUTE");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan recovers an existing Spec Kit project instead of silently switching workflows", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-recover-"));
  try {
    initRepo(dir);
    mkdirSync(join(dir, ".specify"), { recursive: true });
    mkdirSync(join(dir, "specs", "001-orders"), { recursive: true });
    writeFileSync(join(dir, ".specify", "feature.json"), JSON.stringify({ feature_directory: "specs/001-orders" }));
    writeFileSync(join(dir, "specs", "001-orders", "spec.md"), "# Orders\n\n**Status**: Approved\n");
    writeFileSync(join(dir, "specs", "001-orders", "tasks.md"), "# Tasks: Orders\n\n- [ ] T001 open\n");

    // No --workflow: the existing Spec Kit footprint wins over the feature
    // heuristic (which would otherwise select AI Hero).
    const r = runPlan(["--target", dir, "--type", "saas", "--task", "feature",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.workflow.id, "spec-kit");
    assert.equal(c.workflow.recovered, true);
    assert.equal(c.workflow.existingWorkflow, "spec-kit");
    assert.equal(c.workflow.override, false);
    assert.match(c.workflow.reason, /recovered/);

    // An explicit different pin is recorded as a conflict, never silent.
    const pinned = runPlan(["--target", dir, "--type", "saas", "--task", "feature", "--workflow", "ai-hero",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(pinned.status, 0, pinned.stderr);
    const pc = JSON.parse(pinned.stdout);
    assert.equal(pc.workflow.id, "ai-hero");
    assert.equal(pc.workflow.conflictWithExisting, true);
    assert.equal(pc.workflow.existingWorkflow, "spec-kit");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan fails closed when two existing workflows conflict", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-conflict-"));
  try {
    initRepo(dir);
    mkdirSync(join(dir, ".specify"), { recursive: true });
    writeFileSync(join(dir, ".specify", "feature.json"), JSON.stringify({ feature_directory: "specs/001-x" }));
    mkdirSync(join(dir, ".scratch", "demo"), { recursive: true });
    writeFileSync(join(dir, ".scratch", "demo", "spec.md"), "# Demo\n");
    const r = runPlan(["--target", dir, "--task", "feature", "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /Multiple existing workflows/);

    // An explicit --workflow resolves the ambiguity instead of failing closed.
    const chosen = runPlan(["--target", dir, "--task", "feature", "--workflow", "spec-kit",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(chosen.status, 0, chosen.stderr);
    const cc = JSON.parse(chosen.stdout);
    assert.equal(cc.workflow.id, "spec-kit");
    assert.equal(cc.workflow.conflictWithExisting, true);

    // The reviewer's exact escape hatch: explicit ai-hero over a dual footprint.
    const hero = runPlan(["--target", dir, "--task", "feature", "--workflow", "ai-hero",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(hero.status, 0, hero.stderr);
    const hc = JSON.parse(hero.stdout);
    assert.equal(hc.workflow.id, "ai-hero");
    assert.equal(hc.workflow.conflictWithExisting, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan ignores non-authoritative workflow footprints when one is pinned", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-source-"));
  try {
    initRepo(dir);
    // Spec Kit footprint: one pending native task.
    mkdirSync(join(dir, ".specify"), { recursive: true });
    mkdirSync(join(dir, "specs", "001-x"), { recursive: true });
    writeFileSync(join(dir, ".specify", "feature.json"), JSON.stringify({ feature_directory: "specs/001-x" }));
    writeFileSync(join(dir, "specs", "001-x", "spec.md"), "# X\n\n**Status**: Approved\n");
    writeFileSync(join(dir, "specs", "001-x", "tasks.md"), "# Tasks: X\n\n- [ ] T001 spec-kit pending\n");
    // Historical AI Hero footprint: one executable and one blocked issue.
    mkdirSync(join(dir, ".scratch", "demo", "issues"), { recursive: true });
    writeFileSync(join(dir, ".scratch", "demo", "spec.md"), "# Demo\n\n**Status:** approved\n");
    writeFileSync(join(dir, ".scratch", "demo", "issues", "01-a.md"), "# 01: hero open\n\n**Blocked by:** None\n\n- [ ] one\n");
    writeFileSync(join(dir, ".scratch", "demo", "issues", "02-b.md"), "# 02: hero blocked\n\n**Blocked by:** 9: missing\n\n- [ ] two\n");

    const r = runPlan(["--target", dir, "--task", "feature", "--workflow", "spec-kit",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.workflow.id, "spec-kit");
    assert.equal(c.workflow.conflictWithExisting, true);
    // Only the pinned source is authoritative: no AI Hero tasks, no blocked
    // deadlock, and the next step points at the Spec Kit task.
    assert.equal(c.nativeTask.mechanism, "spec-kit");
    assert.deepEqual(c.nativeTask.totals, { done: 0, pending: 1, blocked: 0 });
    assert.deepEqual(c.nativeTask.next, { title: "T001 spec-kit pending" });
    assert.deepEqual(c.nativeTask.ignored, ["ai-hero"]);
    assert.ok(!c.decision.reasons.some(x => x.code === "DOWNSTREAM_BLOCKED"));
    assert.ok(!c.decision.reasons.some(x => x.code === "DEPENDENCY_BLOCKED"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan never infers completion when a ledger and a native workflow coexist", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-ledger-native-"));
  const outside = mkdtempSync(join(tmpdir(), "workbench-plan-ledger-evidence-"));
  try {
    initRepo(dir);
    mkdirSync(join(dir, ".specify"), { recursive: true });
    mkdirSync(join(dir, "specs", "001-x"), { recursive: true });
    writeFileSync(join(dir, ".specify", "feature.json"), JSON.stringify({ feature_directory: "specs/001-x" }));
    writeFileSync(join(dir, "specs", "001-x", "spec.md"), "# X\n\n**Status**: Approved\n");
    writeFileSync(join(dir, "specs", "001-x", "tasks.md"), "# Tasks: X\n\n- [x] T001 done one\n- [x] T002 done two\n");
    writeFileSync(join(dir, "GOVERNANCE_LEDGER.md"), "# Governance Ledger\n\n- [ ] LEDGER-1 still open\n");
    const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    git("add", "-A");
    assert.equal(git("commit", "-qm", "native").status, 0);
    const head = git("rev-parse", "HEAD").stdout.trim();
    const evidencePath = join(outside, "evidence.json");
    writeFileSync(evidencePath, JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [
        { stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" },
        { stage: "verification", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" },
        { stage: "verification", kind: "integration-probe", layer: "LOCAL_TESTED", state: "VERIFIED", command: "probe", result: "pass", artifact: "log" },
        { stage: "verification", kind: "manual-probe", layer: "LOCAL_TESTED", state: "VERIFIED", command: "manual", result: "pass", artifact: "log" },
        { stage: "review", kind: "review", layer: "LOCAL_TESTED", state: "VERIFIED", command: "review", result: "approved", artifact: "log" }
      ],
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: head, locator: "commit " + head }]
    }));
    const r = runPlan(["--target", dir, "--task", "bug", "--workflow", "spec-kit",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--ledger", "GOVERNANCE_LEDGER.md",
      "--evidence", evidencePath, "--reviewer", "alice", "--implementer", "bob", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.notEqual(c.decision.type, "STOP");
    assert.equal(c.decision.type, "OWNER_DECISION");
    assert.equal(c.decision.requiredGate, "ledger");
    assert.ok(c.decision.reasons.some(x => x.code === "LEDGER_UNVERIFIED"));
    assert.equal(c.nativeTask.mechanism, "spec-kit");
    assert.deepEqual(c.nativeTask.totals, { done: 2, pending: 0, blocked: 0 });
    assert.match(c.nativeTask.ledgerNote, /不解析/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("plan reports an all-blocked AI Hero backlog as blocked, not complete", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-aihero-wording-"));
  try {
    initRepo(dir);
    mkdirSync(join(dir, ".scratch", "demo", "issues"), { recursive: true });
    writeFileSync(join(dir, ".scratch", "demo", "spec.md"), "# Demo\n\n**Status:** approved\n");
    writeFileSync(join(dir, ".scratch", "demo", "issues", "01-a.md"), "# 01: only blocked\n\n**Blocked by:** 9: missing\n\n- [ ] one\n");

    const r = runPlan(["--target", dir, "--task", "feature", "--requirement", "approved", "--requirement-ref", "REQ-1", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.decision.type, "BLOCKED_DEPENDENCY");
    assert.equal(c.nativeTask.next.file, null);
    assert.match(c.nativeTask.next.title, /blocked/);
    assert.doesNotMatch(c.nativeTask.next.title, /complete/);

    // The human view renders the same derived native progress as the decision.
    const text = runPlan(["--target", dir, "--task", "feature", "--requirement", "approved", "--requirement-ref", "REQ-1"]);
    assert.equal(text.status, 0, text.stderr);
    assert.match(text.stdout, /决策：BLOCKED_DEPENDENCY/);
    assert.match(text.stdout, /原生任务：ai-hero/);
    assert.match(text.stdout, /其中阻塞 1/);
    assert.match(text.stdout, /all remaining tickets are blocked/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan lets a not-yet-started stage begin without lowering its gate", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-start-"));
  const outside = mkdtempSync(join(tmpdir(), "workbench-plan-evidence-"));
  try {
    const head = initRepo(dir);
    const evidencePath = join(outside, "evidence.json");
    writeFileSync(evidencePath, JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [{ stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" }],
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: head, locator: "commit " + head }]
    }));
    const r = runPlan(["--target", dir, "--task", "bug", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--evidence", evidencePath, "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.stage.id, "verification");
    assert.equal(c.decision.type, "CAN_EXECUTE");
    assert.ok(c.decision.reasons.some(x => x.code === "STAGE_NOT_STARTED"));
    assert.equal(c.gates.stageGate.complete, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("plan rejects stale evidence from an older SHA", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-stale-"));
  const outside = mkdtempSync(join(tmpdir(), "workbench-plan-evidence-"));
  try {
    initRepo(dir);
    const oldSha = "b".repeat(40);
    const evidencePath = join(outside, "evidence.json");
    writeFileSync(evidencePath, JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [{ stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" }],
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: oldSha, locator: "commit " + oldSha }]
    }));
    const r = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--evidence", evidencePath, "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.evidence.stale, true);
    assert.equal(c.decision.type, "NEEDS_EVIDENCE");
    assert.ok(c.decision.reasons.some(x => x.code === "STALE_EVIDENCE"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("plan rejects evidence from a dirty worktree or without an identity chain", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-dirty-"));
  const outside = mkdtempSync(join(tmpdir(), "workbench-plan-evidence-"));
  try {
    const head = initRepo(dir);
    const identity = { kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: head, locator: "commit " + head };
    const item = { stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" };
    const withIdentity = join(outside, "with-identity.json");
    writeFileSync(withIdentity, JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [item], identities: [identity]
    }));
    writeFileSync(join(dir, "README.md"), "# target\n\nuncommitted\n");
    const dirty = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--evidence", withIdentity, "--json"]);
    assert.equal(dirty.status, 0, dirty.stderr);
    const dirtyContract = JSON.parse(dirty.stdout);
    assert.equal(dirtyContract.decision.type, "NEEDS_EVIDENCE");
    assert.ok(dirtyContract.decision.reasons.some(x => x.code === "DIRTY_TARGET_EVIDENCE"));

    spawnSync("git", ["-C", dir, "checkout", "--", "README.md"], { encoding: "utf8" });
    const anonymous = join(outside, "anonymous.json");
    writeFileSync(anonymous, JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [item], identities: []
    }));
    const missing = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--evidence", anonymous, "--json"]);
    assert.equal(missing.status, 0, missing.stderr);
    const missingContract = JSON.parse(missing.stdout);
    assert.equal(missingContract.decision.type, "NEEDS_EVIDENCE");
    assert.ok(missingContract.decision.reasons.some(x => x.code === "MISSING_EVIDENCE_IDENTITY"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("plan rejects uncommitted evidence inside the target", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-inrepo-"));
  try {
    const head = initRepo(dir);
    writeFileSync(join(dir, "evidence.json"), JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [{ stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" }],
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: head, locator: "commit " + head }]
    }));
    const base = ["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--evidence", "evidence.json", "--json"];

    const only = runPlan(base);
    assert.equal(only.status, 0, only.stderr);
    const blocked = JSON.parse(only.stdout);
    assert.equal(blocked.target.dirty, true);
    assert.ok(blocked.decision.reasons.some(x => x.code === "DIRTY_TARGET_EVIDENCE"));

    writeFileSync(join(dir, "extra.mjs"), "export const x = 1;\n");
    const extra = runPlan(base);
    assert.equal(extra.status, 0, extra.stderr);
    const stillBlocked = JSON.parse(extra.stdout);
    assert.equal(stillBlocked.target.dirty, true);
    assert.ok(stillBlocked.decision.reasons.some(x => x.code === "DIRTY_TARGET_EVIDENCE"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan accepts in-target evidence in a Git-ignored path", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-ignored-"));
  try {
    initRepo(dir);
    const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    writeFileSync(join(dir, ".gitignore"), "evidence/\n");
    git("add", ".gitignore");
    assert.equal(git("commit", "-qm", "ignore evidence").status, 0);
    const head = git("rev-parse", "HEAD").stdout.trim();
    mkdirSync(join(dir, "evidence"), { recursive: true });
    writeFileSync(join(dir, "evidence", "evidence-report.json"), JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [{ stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" }],
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: head, locator: "commit " + head }]
    }));
    const r = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--evidence", "evidence/evidence-report.json", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.target.dirty, false);
    assert.ok(!c.decision.reasons.some(x => x.code === "DIRTY_TARGET_EVIDENCE"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan still sees untracked files when the target hides them in Git config", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-hidden-"));
  const outside = mkdtempSync(join(tmpdir(), "workbench-plan-evidence-"));
  try {
    const head = initRepo(dir);
    spawnSync("git", ["-C", dir, "config", "status.showUntrackedFiles", "no"], { encoding: "utf8" });
    writeFileSync(join(dir, "hidden.mjs"), "export const hidden = 1;\n");
    const evidencePath = join(outside, "evidence.json");
    writeFileSync(evidencePath, JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [{ stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" }],
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: head, locator: "commit " + head }]
    }));
    const r = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--evidence", evidencePath, "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.target.dirty, true);
    assert.ok(c.decision.reasons.some(x => x.code === "DIRTY_TARGET_EVIDENCE"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("plan rejects a staged rename even when its target path is the evidence file", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-rename-"));
  try {
    const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    initRepo(dir);
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "module.mjs"), "export const value = 1;\n");
    git("add", "src/module.mjs");
    assert.equal(git("commit", "-qm", "module").status, 0);
    const head = git("rev-parse", "HEAD").stdout.trim();
    assert.equal(git("mv", "src/module.mjs", "evidence.json").status, 0);
    writeFileSync(join(dir, "evidence.json"), JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [{ stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" }],
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: head, locator: "commit " + head }]
    }));
    const r = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--evidence", "evidence.json", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.target.dirty, true);
    assert.ok(c.decision.reasons.some(x => x.code === "DIRTY_TARGET_EVIDENCE"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan rejects a nested untracked evidence file like any other uncommitted path", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-nested-"));
  try {
    const head = initRepo(dir);
    mkdirSync(join(dir, "evidence"), { recursive: true });
    writeFileSync(join(dir, "evidence", "evidence-report.json"), JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      items: [{ stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED", command: "node --test", result: "pass", artifact: "log" }],
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: head, locator: "commit " + head }]
    }));
    const r = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--evidence", "evidence/evidence-report.json", "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.target.dirty, true);
    assert.ok(c.decision.reasons.some(x => x.code === "DIRTY_TARGET_EVIDENCE"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan stops on no-progress or an untraceable approval", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-stop-"));
  try {
    initRepo(dir);
    const noProgress = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--no-progress", "--json"]);
    assert.equal(noProgress.status, 0, noProgress.stderr);
    const stopped = JSON.parse(noProgress.stdout);
    assert.equal(stopped.decision.type, "STOP");
    assert.equal(stopped.decision.stopReason, "NO_PROGRESS");

    const bare = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--json"]);
    assert.equal(bare.status, 0, bare.stderr);
    const blocked = JSON.parse(bare.stdout);
    assert.equal(blocked.decision.type, "AWAITING_APPROVAL");
    assert.ok(blocked.decision.reasons.some(x => x.code === "APPROVAL_REFERENCE_MISSING"));

    writeFileSync(join(dir, "ledger.md"), " \n");
    const whitespace = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct",
      "--requirement", "approved", "--ledger", "ledger.md", "--json"]);
    assert.equal(whitespace.status, 0, whitespace.stderr);
    const untraceable = JSON.parse(whitespace.stdout);
    assert.equal(untraceable.decision.type, "AWAITING_APPROVAL");
    assert.ok(untraceable.decision.reasons.some(x => x.code === "APPROVAL_REFERENCE_MISSING"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("routing matrix matches the authoritative selection across seven scenarios", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-matrix-"));
  try {
    initRepo(dir);
    const cases = [
      { name: "low-risk bounded fix", args: ["--task", "bug", "--scope", "small", "--risk", "low"], workflow: "direct" },
      { name: "ambiguous regular feature", args: ["--task", "feature", "--scope", "feature", "--risk", "medium"], workflow: "ai-hero", decision: "NEEDS_CLARIFICATION" },
      { name: "large traceable new product", args: ["--task", "feature", "--scope", "large", "--new-product"], workflow: "spec-kit" },
      { name: "existing large refactor", args: ["--task", "refactor", "--scope", "large", "--risk", "medium", "--mode", "existing"], workflow: "spec-kit" },
      { name: "security specialist", args: ["--task", "security"], workflow: "specialist" },
      { name: "enterprise traceable", args: ["--task", "feature", "--type", "enterprise", "--scope", "large", "--traceability"], workflow: "spec-kit" },
      { name: "AI overlay", args: ["--task", "feature", "--type", "saas", "--addons", "ai-application", "--requirement", "approved", "--requirement-ref", "REQ-AI"], workflow: "ai-hero", ai: true }
    ];
    for (const c of cases) {
      const r = runPlan(["--target", dir, "--json", ...c.args]);
      assert.equal(r.status, 0, c.name + ": " + r.stderr);
      const contract = JSON.parse(r.stdout);
      assert.equal(contract.workflow.id, c.workflow, c.name);
      if (c.decision) assert.equal(contract.decision.type, c.decision, c.name);
      if (c.ai) {
        assert.ok(contract.route.profiles.includes("ai-application"), c.name);
        const verification = contract.route.stages.find(s => s.id === "verification");
        assert.ok(verification.requiredEvidence.includes("eval"), c.name);
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan reads a local export of a remote issue tracker without network", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-issues-"));
  const outside = mkdtempSync(join(tmpdir(), "workbench-plan-issues-export-"));
  try {
    initRepo(dir);
    const exportPath = join(outside, "issues.json");
    writeFileSync(exportPath, JSON.stringify({ tracker: "github", issues: [
      { id: "1", title: "done item", state: "closed" },
      { id: "2", title: "open item", state: "open" },
      { id: "3", title: "blocked item", state: "open", blockedBy: ["9"] }
    ] }));
    const r = runPlan(["--target", dir, "--task", "bug", "--scope", "small", "--risk", "low",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--issues", exportPath, "--json"]);
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(r.stdout);
    assert.equal(c.nativeTask.mechanism, "issue-tracker");
    assert.deepEqual(c.nativeTask.totals, { done: 1, pending: 1, blocked: 1 });
    // T2 is executable; the blocked T3 must not deadlock the whole project.
    assert.equal(c.decision.type, "CAN_EXECUTE");
    assert.ok(c.decision.reasons.some(x => x.code === "DOWNSTREAM_BLOCKED"));
    assert.equal(c.nativeTask.next.id, "2");

    const allBlocked = join(outside, "all-blocked.json");
    writeFileSync(allBlocked, JSON.stringify({ tracker: "github", issues: [
      { id: "1", title: "blocked item", state: "open", blockedBy: ["9"] }
    ] }));
    const r2 = runPlan(["--target", dir, "--task", "bug", "--scope", "small", "--risk", "low",
      "--requirement", "approved", "--requirement-ref", "REQ-1", "--issues", allBlocked, "--json"]);
    assert.equal(r2.status, 0, r2.stderr);
    const c2 = JSON.parse(r2.stdout);
    assert.equal(c2.decision.type, "BLOCKED_DEPENDENCY");
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("plan rejects invalid inputs with exit code 2", () => {
  const unknownTask = runPlan(["--task", "nope"]);
  assert.equal(unknownTask.status, 2);
  assert.match(unknownTask.stderr, /Unknown task/);

  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-badevidence-"));
  try {
    writeFileSync(join(dir, "evidence.json"), "{not json");
    const badEvidence = runPlan(["--target", dir, "--evidence", "evidence.json"]);
    assert.equal(badEvidence.status, 2);
    assert.match(badEvidence.stderr, /evidence/);

    writeFileSync(join(dir, "issues.json"), JSON.stringify({ issues: "nope" }));
    const badIssues = runPlan(["--target", dir, "--issues", "issues.json"]);
    assert.equal(badIssues.status, 2);
    assert.match(badIssues.stderr, /issue export/);

    const missingIssues = runPlan(["--target", dir, "--issues", "missing.json"]);
    assert.equal(missingIssues.status, 2);
    assert.match(missingIssues.stderr, /not found/);

    mkdirSync(join(dir, "issuesdir"), { recursive: true });
    const dirIssues = runPlan(["--target", dir, "--issues", "issuesdir"]);
    assert.equal(dirIssues.status, 2);
    assert.match(dirIssues.stderr, /not a file/);

    writeFileSync(join(dir, "duplicates.json"), JSON.stringify([
      { id: "1", title: "first" }, { id: "1", title: "second" }
    ]));
    const duplicateIssues = runPlan(["--target", dir, "--issues", "duplicates.json"]);
    assert.equal(duplicateIssues.status, 2);
    assert.match(duplicateIssues.stderr, /duplicate/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan prints the human view from the same derived contract", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-text-"));
  try {
    const r = runPlan(["--target", dir, "--task", "feature", "--workflow", "direct", "--requirement", "draft"]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /DERIVED_NOT_EXECUTED/);
    assert.match(r.stdout, /决策：AWAITING_APPROVAL/);
    assert.match(r.stdout, /需求：DRAFT/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("WB02: Python brownfield with --type app never infers flutter/mobile while Flutter projects preserve flutter", () => {
  const py = mkdtempSync(join(tmpdir(), "workbench-plan-py-"));
  const fl = mkdtempSync(join(tmpdir(), "workbench-plan-fl-"));
  try {
    initRepo(py);
    writeFileSync(join(py, "pyproject.toml"), "[project]\nname='py'\n");
    writeFileSync(join(py, "ENGINEERING_PROFILE.yaml"), "project:\n  name: py\n  language: python\n  tier: B\n  profiles: []\n");
    const rPy = runPlan(["--target", py, "--type", "app", "--task", "bug", "--scope", "small", "--risk", "low",
      "--requirement", "approved", "--requirement-ref", "R1", "--json"]);
    assert.equal(rPy.status, 0, rPy.stderr);
    const cPy = JSON.parse(rPy.stdout);
    assert.equal(cPy.target.observed.language, "python");
    assert.equal(cPy.target.observed.stack, null);
    assert.equal(cPy.route.stack, null);
    assert.equal(cPy.route.profiles.includes("flutter"), false);
    assert.equal(cPy.route.profiles.includes("mobile"), false);
    assert.ok(cPy.route.warnings.some(w => /skipped default flutter/i.test(w)));

    initRepo(fl);
    writeFileSync(join(fl, "pubspec.yaml"), "name: demo_flutter\n");
    const rFl = runPlan(["--target", fl, "--type", "app", "--task", "bug", "--scope", "small", "--risk", "low",
      "--requirement", "approved", "--requirement-ref", "R1", "--json"]);
    assert.equal(rFl.status, 0, rFl.stderr);
    const cFl = JSON.parse(rFl.stdout);
    assert.equal(cFl.target.observed.stack, "flutter");
    assert.equal(cFl.route.stack, "flutter");
    assert.ok(cFl.route.profiles.includes("flutter"));
    assert.ok(cFl.route.profiles.includes("mobile"));
  } finally {
    rmSync(py, { recursive: true, force: true });
    rmSync(fl, { recursive: true, force: true });
  }
});

test("WB03: documented minimal valid, stale, and invalid LOCAL_EVIDENCE_REPORT examples match CLI validation", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-wb03-"));
  const outside = mkdtempSync(join(tmpdir(), "workbench-plan-wb03-ev-"));
  try {
    const head = initRepo(dir);
    const validPath = join(outside, "valid.json");
    writeFileSync(validPath, JSON.stringify({
      schemaVersion: 1,
      kind: "LOCAL_EVIDENCE_REPORT",
      status: "IMPORTED_NOT_TRUSTED",
      identities: [{
        kind: "reviewed_candidate",
        algorithm: "sha256",
        digest: "a".repeat(64),
        sourceCommit: head,
        locator: "artifacts/local-verify.log"
      }],
      items: [{
        stage: "intake",
        kind: "doc-update",
        layer: "LOCAL_TESTED",
        state: "VERIFIED",
        command: "node --test",
        result: "all tests passed",
        artifact: "artifacts/local-verify.log"
      }]
    }));
    const validRes = runPlan(["--target", dir, "--task", "investigation", "--requirement", "approved",
      "--requirement-ref", "R1", "--evidence", validPath, "--json"]);
    assert.equal(validRes.status, 0, validRes.stderr);
    const validContract = JSON.parse(validRes.stdout);
    assert.equal(validContract.evidence.trusted, false);
    assert.equal(validContract.evidence.stale, false);

    const stalePath = join(outside, "stale.json");
    writeFileSync(stalePath, JSON.stringify({
      schemaVersion: 1,
      kind: "LOCAL_EVIDENCE_REPORT",
      status: "IMPORTED_NOT_TRUSTED",
      identities: [{
        kind: "reviewed_candidate",
        algorithm: "sha256",
        digest: "a".repeat(64),
        sourceCommit: "0".repeat(40),
        locator: "artifacts/local-verify.log"
      }],
      items: [{
        stage: "intake",
        kind: "doc-update",
        layer: "LOCAL_TESTED",
        state: "VERIFIED",
        command: "node --test",
        result: "all tests passed",
        artifact: "artifacts/local-verify.log"
      }]
    }));
    const staleRes = runPlan(["--target", dir, "--task", "investigation", "--requirement", "approved",
      "--requirement-ref", "R1", "--evidence", stalePath, "--json"]);
    assert.equal(staleRes.status, 0, staleRes.stderr);
    const staleContract = JSON.parse(staleRes.stdout);
    assert.equal(staleContract.evidence.stale, true);
    assert.equal(staleContract.decision.type, "NEEDS_EVIDENCE");
    assert.ok(staleContract.decision.reasons.some(r => r.code === "STALE_EVIDENCE"));

    const invalidPath = join(outside, "invalid.json");
    writeFileSync(invalidPath, JSON.stringify({
      schemaVersion: 1,
      kind: "LOCAL_EVIDENCE_REPORT",
      status: "IMPORTED_NOT_TRUSTED",
      identities: [],
      items: [{
        stage: "verification",
        kind: "test",
        layer: "NOT_RUN",
        state: "VERIFIED",
        command: "",
        result: "ok",
        artifact: ""
      }]
    }));
    const invalidRes = runPlan(["--target", dir, "--task", "investigation", "--requirement", "approved",
      "--requirement-ref", "R1", "--evidence", invalidPath, "--json"]);
    assert.equal(invalidRes.status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("WB05: investigation defaults to direct without blocking on ai-hero while preserving high-risk & AI eval gates", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-wb05-"));
  try {
    initRepo(dir);
    const defaultInv = runPlan(["--target", dir, "--task", "investigation", "--requirement", "approved", "--requirement-ref", "R1", "--json"]);
    assert.equal(defaultInv.status, 0, defaultInv.stderr);
    const cDefault = JSON.parse(defaultInv.stdout);
    assert.equal(cDefault.workflow.id, "direct");
    assert.equal(cDefault.decision.type, "CAN_EXECUTE");

    const highInv = runPlan(["--target", dir, "--task", "investigation", "--risk", "high", "--requirement", "approved", "--requirement-ref", "R1", "--json"]);
    assert.equal(highInv.status, 0, highInv.stderr);
    const cHigh = JSON.parse(highInv.stdout);
    assert.equal(cHigh.workflow.id, "ai-hero");
    assert.equal(cHigh.decision.type, "EXTERNAL_BLOCKED");

    // Bounded offline eval harness prep can use deterministic impact without relaxing AI feature eval gate.
    const offlinePrep = runPlan(["--target", dir, "--task", "bug", "--scope", "small", "--risk", "low",
      "--addons", "ai-application", "--impact", "deterministic", "--requirement", "approved", "--requirement-ref", "R1", "--json"]);
    assert.equal(offlinePrep.status, 0, offlinePrep.stderr);
    const cPrep = JSON.parse(offlinePrep.stdout);
    assert.equal(cPrep.workflow.id, "direct");
    assert.equal(cPrep.decision.type, "CAN_EXECUTE");
    assert.equal(cPrep.route.stages.find(s => s.id === "verification").requiredEvidence.includes("eval"), false);

    const aiFeature = runPlan(["--target", dir, "--task", "feature", "--addons", "ai-application",
      "--requirement", "approved", "--requirement-ref", "R1", "--json"]);
    assert.equal(aiFeature.status, 0, aiFeature.stderr);
    const cFeature = JSON.parse(aiFeature.stdout);
    assert.equal(cFeature.workflow.id, "ai-hero");
    assert.ok(cFeature.route.stages.find(s => s.id === "verification").requiredEvidence.includes("eval"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("WB06: --issues and --evidence share consistent relative, absolute, and invalid-path handling", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-wb06-"));
  const outside = mkdtempSync(join(tmpdir(), "workbench-plan-wb06-ext-"));
  try {
    const head = initRepo(dir);
    writeFileSync(join(dir, ".gitignore"), "rel-issues.json\nrel-evidence.json\n");
    spawnSync("git", ["-C", dir, "add", ".gitignore"], { encoding: "utf8" });
    assert.equal(spawnSync("git", ["-C", dir, "commit", "-qm", "ignore inputs"], { encoding: "utf8" }).status, 0);
    const cleanHead = spawnSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim();

    const issuesPayload = JSON.stringify([{ id: "I-1", title: "Task one", state: "open" }]);
    const evPayload = JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "b".repeat(64), sourceCommit: cleanHead, locator: "log" }],
      items: [{ stage: "intake", kind: "doc-update", layer: "LOCAL_TESTED", state: "VERIFIED", command: "test", result: "ok", artifact: "log" }]
    });
    writeFileSync(join(dir, "rel-issues.json"), issuesPayload);
    writeFileSync(join(dir, "rel-evidence.json"), evPayload);
    writeFileSync(join(outside, "abs-issues.json"), issuesPayload);
    writeFileSync(join(outside, "abs-evidence.json"), evPayload);

    const relRes = runPlan(["--target", dir, "--task", "investigation", "--requirement", "approved", "--requirement-ref", "R1",
      "--issues", "rel-issues.json", "--evidence", "rel-evidence.json", "--json"]);
    assert.equal(relRes.status, 0, relRes.stderr);
    const cRel = JSON.parse(relRes.stdout);
    assert.equal(cRel.nativeTask.mechanism, "issue-tracker");
    assert.equal(cRel.nativeTask.totals.pending, 1);

    const absRes = runPlan(["--target", dir, "--task", "investigation", "--requirement", "approved", "--requirement-ref", "R1",
      "--issues", join(outside, "abs-issues.json"), "--evidence", join(outside, "abs-evidence.json"), "--json"]);
    assert.equal(absRes.status, 0, absRes.stderr);
    const cAbs = JSON.parse(absRes.stdout);
    assert.equal(cAbs.nativeTask.mechanism, "issue-tracker");
    assert.equal(cAbs.nativeTask.totals.pending, 1);

    // Synthetic Windows cross-drive paths must resolve to the alternate drive without prefixing target.
    assert.equal(win32.resolve("C:\\synthetic-target", "Z:\\synthetic-cross-drive\\ext-issues.json"), "Z:\\synthetic-cross-drive\\ext-issues.json");
    if (process.platform === "win32") {
      assert.equal(resolveInputPath("C:\\synthetic-target", "Z:\\synthetic-cross-drive\\ext-issues.json", "issues"), "Z:\\synthetic-cross-drive\\ext-issues.json");
      assert.equal(resolveInputPath("C:\\synthetic-target", "Z:\\synthetic-cross-drive\\ext-evidence.json", "evidence"), "Z:\\synthetic-cross-drive\\ext-evidence.json");
      const missingDrive = runPlan(["--target", dir, "--task", "investigation", "--issues", "Z:\\synthetic-missing-drive\\ext-issues.json", "--json"]);
      assert.equal(missingDrive.status, 2);
    }

    // Invalid/missing/directory evidence and issues must both fail closed with exit 2.
    mkdirSync(join(outside, "adir"), { recursive: true });
    writeFileSync(join(outside, "bad.json"), "{bad");
    for (const flag of ["--issues", "--evidence"]) {
      for (const bad of [join(outside, "missing.json"), join(outside, "adir"), join(outside, "bad.json")]) {
        const fail = runPlan(["--target", dir, "--task", "investigation", flag, bad, "--json"]);
        assert.equal(fail.status, 2, flag + " with " + bad + " must exit 2");
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("WB07: ledger assistant summary never treats checked Markdown boxes as VERIFIED and preserves LEDGER_UNVERIFIED", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-plan-wb07-"));
  const outside = mkdtempSync(join(tmpdir(), "workbench-plan-wb07-ext-"));
  try {
    initRepo(dir);
    writeFileSync(join(dir, "LEDGER.md"), "# Governance Ledger\n\n## Section A\n- [x] T1\n- [x] T2\n\n## Section B\n- [x] T3\n");
    spawnSync("git", ["-C", dir, "add", "LEDGER.md"], { encoding: "utf8" });
    assert.equal(spawnSync("git", ["-C", dir, "commit", "-qm", "ledger"], { encoding: "utf8" }).status, 0);
    const head = spawnSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim();

    const evPath = join(outside, "ev.json");
    writeFileSync(evPath, JSON.stringify({
      schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
      identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "d".repeat(64), sourceCommit: head, locator: "log" }],
      items: [
        { stage: "intake", kind: "doc-update", layer: "LOCAL_TESTED", state: "VERIFIED", command: "check", result: "ok", artifact: "log" },
        { stage: "discovery", kind: "doc-update", layer: "LOCAL_TESTED", state: "VERIFIED", command: "check", result: "ok", artifact: "log" }
      ]
    }));
    const issuesPath = join(outside, "issues.json");
    writeFileSync(issuesPath, JSON.stringify([{ id: "T1", title: "Done", state: "closed" }]));

    const res = runPlan(["--target", dir, "--task", "investigation", "--requirement", "approved",
      "--ledger", "LEDGER.md", "--issues", issuesPath, "--evidence", evPath, "--json"]);
    assert.equal(res.status, 0, res.stderr);
    const c = JSON.parse(res.stdout);
    assert.equal(c.decision.type, "OWNER_DECISION");
    assert.ok(c.decision.reasons.some(r => r.code === "LEDGER_UNVERIFIED"));
    assert.equal(c.requirement.ledger.summary.authoritative, false);
    assert.equal(c.requirement.ledger.summary.verifiedInferred, 0);
    assert.deepEqual(c.requirement.ledger.summary.headings, ["Governance Ledger", "Section A", "Section B"]);
    assert.equal(c.nativeTask.totals.done, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});
