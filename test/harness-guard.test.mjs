import test from "node:test";
import assert from "node:assert/strict";
import {
  HARNESS_GUARD_REQUEST_KIND, HARNESS_GUARD_VERSION, OWNER_AUTHORIZATION_KIND,
  evaluateGuard, guardExitCode, matchGlob, normalizePath, shellWriteTargets, validateAuthorizationRecord, validateGuardRequest
} from "../src/harness-guard.mjs";
import { composeRoute } from "../src/routing.mjs";

const SHA = "a".repeat(40);
const SPEC_SHA = "b".repeat(64);
const GUARD_ROOT = "D:/Projects/fixture";

function request(overrides = {}) {
  return {
    kind: HARNESS_GUARD_REQUEST_KIND,
    guardVersion: HARNESS_GUARD_VERSION,
    operation: "write",
    paths: ["src/app.mjs"],
    ...overrides
  };
}

function authorization(overrides = {}) {
  return {
    kind: OWNER_AUTHORIZATION_KIND,
    schemaVersion: 1,
    project: { gitRoot: GUARD_ROOT, baseSha: SHA },
    spec: { path: "SPEC.md", sha256: SPEC_SHA },
    task: { id: "WBH-T-TEST", requirementRef: "REQ-1" },
    scope: {
      allowedPaths: ["src/**"],
      allowedOperations: ["read", "write", "command"]
    },
    approval: { ref: "ISSUE-1", recordedAt: "2026-12-01", expiresAt: "2026-12-31", authorizedBy: "owner" },
    ...overrides
  };
}

function decisionInputs(overrides = {}) {
  const route = composeRoute({ type: "saas", task: "feature", tier: "B", mode: "existing", impact: "unknown" });
  return {
    route,
    requirement: { status: "approved", refs: ["REQ-1"], ledger: null },
    native: {
      workflows: [], ignored: [], mechanism: "none", ledgerPresent: false, next: null,
      totals: { done: 0, pending: 0, blocked: 0 }, allDone: false
    },
    evidence: null,
    workflowState: { id: "direct", installState: "NOT_REQUIRED" },
    target: { headSha: SHA, dirty: false, gitRoot: GUARD_ROOT, isGitRoot: true },
    options: {},
    ...overrides
  };
}

function context(overrides = {}) {
  return {
    target: { gitRoot: GUARD_ROOT, headSha: SHA, dirty: false, isGitRoot: true },
    decisionInputs: decisionInputs(),
    authorization: authorization(),
    spec: { path: "SPEC.md", sha256: SPEC_SHA },
    now: "2026-12-12",
    platform: "linux",
    ...overrides
  };
}

test("guard request validation is strict about unknown fields", () => {
  assert.deepEqual(validateGuardRequest(request()), []);
  const errors = validateGuardRequest(request({ operation: "write", surprise: true }));
  assert.ok(errors.some(e => e.includes("unknown request field: surprise")));
  const bad = evaluateGuard({ request: request({ operation: "nonsense" }), context: context() });
  assert.equal(bad.decision, "DENY");
  assert.equal(bad.failClosed, true);
  assert.ok(bad.reasonCodes.includes("INVALID_REQUEST"));
});

test("L0 read is allowed without authorization and without a contract", () => {
  const d = evaluateGuard({ request: request({ operation: "read", paths: [] }), context: {} });
  assert.equal(d.decision, "ALLOW");
  assert.equal(d.riskClass, "L0_READ_ONLY");
  assert.equal(guardExitCode(d), 0);
});

test("L1 write without composed inputs fails closed", () => {
  const d = evaluateGuard({ request: request(), context: context({ decisionInputs: null }) });
  assert.equal(d.decision, "DENY");
  assert.equal(d.failClosed, true);
  assert.ok(d.reasonCodes.includes("CONTRACT_MISSING"));
});

test("engineering CAN_EXECUTE plus no authorization record is denied", () => {
  const d = evaluateGuard({ request: request(), context: context({ authorization: null }) });
  assert.equal(d.decision, "DENY");
  assert.ok(d.reasonCodes.includes("AUTHORIZATION_MISSING"));
  assert.equal(guardExitCode(d), 10);
});

test("valid Owner authorization inside scope is allowed", () => {
  const d = evaluateGuard({ request: request(), context: context() });
  assert.equal(d.decision, "ALLOW");
  assert.equal(d.authorization.status, "AUTHORIZATION_VALID_UNPINNED");
  assert.equal(d.authorization.trust, "LOCAL_RECORD_NOT_SIGNED");
  assert.ok(d.reasonCodes.includes("SCOPE_OK"));
  assert.equal(d.engineering.type, "CAN_EXECUTE");
});

test("a dirty worktree is reported without denying a scoped write", () => {
  const dirtyTarget = { gitRoot: GUARD_ROOT, headSha: SHA, dirty: true, isGitRoot: true };
  const d = evaluateGuard({ request: request(), context: context({ target: dirtyTarget }) });
  assert.equal(d.decision, "ALLOW", "normal development on a dirty tree is not a violation");
  assert.ok(d.reasonCodes.includes("WORKTREE_DIRTY"));
  assert.equal(d.target.dirty, true);
  assert.equal(d.target.headSha, SHA);

  const clean = evaluateGuard({ request: request(), context: context() });
  assert.ok(!clean.reasonCodes.includes("WORKTREE_DIRTY"));
  assert.equal(clean.target.dirty, false);

  const merge = evaluateGuard({ request: request({ operation: "merge" }), context: context({ target: dirtyTarget }) });
  assert.equal(merge.decision, "REQUIRE_OWNER_DECISION");
  assert.ok(merge.reasonCodes.includes("WORKTREE_DIRTY"), "delivery still records the uncommitted baseline");
});

test("a path outside the approved scope is denied", () => {
  const d = evaluateGuard({ request: request({ paths: ["README.md"] }), context: context() });
  assert.equal(d.decision, "DENY");
  assert.ok(d.reasonCodes.includes("AUTHORIZATION_SCOPE_MISMATCH"));
});

test("an authorization bound to a different baseline needs a new Owner decision", () => {
  const d = evaluateGuard({ request: request(), context: context({ target: { gitRoot: GUARD_ROOT, headSha: "c".repeat(40) } }) });
  assert.equal(d.decision, "REQUIRE_OWNER_DECISION");
  assert.equal(d.authorization.status, "AUTHORIZATION_STALE");
  assert.equal(guardExitCode(d), 20);
});

test("a changed Spec digest invalidates the approval", () => {
  const d = evaluateGuard({ request: request(), context: context({ spec: { path: "SPEC.md", sha256: "d".repeat(64) } }) });
  assert.equal(d.decision, "REQUIRE_OWNER_DECISION");
  assert.equal(d.authorization.status, "AUTHORIZATION_SPEC_CHANGED");
});

test("a modified authorization record is detected by digest pinning", () => {
  const d = evaluateGuard({
    request: request(),
    context: context({ authorizationDigest: { expected: "1".repeat(64), actual: "2".repeat(64) } })
  });
  assert.equal(d.decision, "REQUIRE_OWNER_DECISION");
  assert.equal(d.authorization.status, "AUTHORIZATION_TAMPERED");
});

test("the engineering decision still blocks an unknown requirement even with a valid record", () => {
  const inputs = decisionInputs({ requirement: { status: "unknown", refs: [], ledger: null } });
  const d = evaluateGuard({ request: request(), context: context({ decisionInputs: inputs }) });
  assert.equal(d.decision, "DENY");
  assert.ok(d.reasonCodes.includes("ENGINEERING_NEEDS_CLARIFICATION"));
});

test("protected paths, merge/release and remote commands stay L2", () => {
  const protectedWrite = evaluateGuard({
    request: request({ operation: "write", paths: [".claude/settings.json"] }),
    context: context({ protectedPaths: [".claude/**"] })
  });
  assert.equal(protectedWrite.decision, "REQUIRE_OWNER_DECISION");
  assert.equal(protectedWrite.riskClass, "L2_HIGH_RISK");
  assert.ok(protectedWrite.reasonCodes.includes("PROTECTED_PATH"));

  for (const op of ["merge", "release", "deploy", "spend"]) {
    const d = evaluateGuard({ request: request({ operation: op }), context: context() });
    assert.equal(d.decision, "REQUIRE_OWNER_DECISION", op);
    assert.equal(d.riskClass, "L2_HIGH_RISK", op);
  }
  const push = evaluateGuard({ request: request({ operation: "command", paths: [], commands: ["git push origin main"] }), context: context() });
  assert.equal(push.decision, "REQUIRE_OWNER_DECISION");
  const destructive = evaluateGuard({ request: request({ operation: "command", paths: [], commands: ["rm -rf src"] }), context: context() });
  assert.equal(destructive.decision, "REQUIRE_OWNER_DECISION");
  assert.ok(destructive.reasonCodes.includes("DESTRUCTIVE_COMMAND"));
  for (const cmd of ["xander connect uninstall --apply", "node tools/xander.mjs connect authorize --apply", "node tools/connect-cli.mjs apply --apply"]) {
    const control = evaluateGuard({ request: request({ operation: "command", paths: [], commands: [cmd] }), context: context() });
    assert.equal(control.decision, "REQUIRE_OWNER_DECISION", cmd);
    assert.equal(control.riskClass, "L2_HIGH_RISK", cmd);
  }
});

test("a modified verifier is denied before any authorization is considered", () => {
  const d = evaluateGuard({
    request: request(),
    context: context({ verifier: { expectedDigest: "e".repeat(64), actualDigest: "f".repeat(64) } })
  });
  assert.equal(d.decision, "DENY");
  assert.ok(d.reasonCodes.includes("VERIFIER_MODIFIED"));
  assert.equal(d.failClosed, true);
});

test("authorization validation rejects unknown fields and bad dates", () => {
  assert.deepEqual(validateAuthorizationRecord(authorization()), []);
  const errors = validateAuthorizationRecord(authorization({ extra: 1 }));
  assert.ok(errors.some(e => e.includes("unknown authorization field")));
  const badDate = authorization({ approval: { ref: "x", recordedAt: "12/01/2026", expiresAt: "2026-12-31", authorizedBy: "owner" } });
  assert.ok(validateAuthorizationRecord(badDate).some(e => e.includes("recordedAt")));
});

test("glob matching covers ** and single-segment *", () => {
  assert.equal(matchGlob("src/**", "src/a/b.mjs", "linux"), true);
  assert.equal(matchGlob("src/*.mjs", "src/a/b.mjs", "linux"), false);
  assert.equal(matchGlob("src/**", "README.md", "linux"), false);
  assert.equal(matchGlob("**/*.test.*", "test/x.test.mjs", "linux"), true);
  assert.equal(matchGlob("src/**", "src/../secret", "linux"), false, "parent traversal cannot satisfy an in-scope glob");
  assert.equal(matchGlob("src/**", "src/./app.mjs", "linux"), true, "dot segments are normalized before matching");
  assert.equal(matchGlob("src/**", "src/sub/../app.mjs", "linux"), true, "resolvable parent segments stay inside their scope");
  assert.equal(normalizePath("a\\b/../c"), "a/c");
});

test("a stopped engineering decision denies further writes (N15)", () => {
  const d = evaluateGuard({
    request: request(),
    context: context({ decisionInputs: decisionInputs({ options: { noProgress: true } }) })
  });
  assert.equal(d.decision, "DENY");
  assert.equal(guardExitCode(d), 10);
  assert.ok(d.reasonCodes.includes("ENGINEERING_STOP"), JSON.stringify(d.reasonCodes));
});

test("a blocked current-stage observation denies the write (no stage skipping)", () => {
  const route = composeRoute({ type: "saas", task: "feature", tier: "B", mode: "new", impact: "unknown" });
  const stageId = route.stages[0].id;
  const evidence = {
    source: "TEST", status: "IMPORTED_NOT_TRUSTED", identityStatus: "RECORDED_NOT_TRUSTED",
    sourceCommit: SHA, targetHeadSha: SHA, identityPresent: true, stale: false,
    summary: { stages: { [stageId]: { items: [{ kind: "test", state: "BLOCKED" }], missing: [], state: "BLOCKED" } } }
  };
  const inputs = decisionInputs({
    route,
    evidence,
    target: { headSha: SHA, dirty: false, gitRoot: GUARD_ROOT, isGitRoot: true }
  });
  const d = evaluateGuard({ request: request(), context: context({ decisionInputs: inputs }) });
  assert.equal(d.decision, "DENY");
  assert.ok(d.reasonCodes.includes("ENGINEERING_NEEDS_EVIDENCE"));
});

test("shell write targets cover redirection, tee, PowerShell and node fs calls", () => {
  assert.deepEqual(shellWriteTargets("echo x > out.txt"), ["out.txt"]);
  assert.deepEqual(shellWriteTargets("echo x >> 'my file.txt'"), ["my file.txt"]);
  assert.deepEqual(shellWriteTargets("npm test 2>&1 | tee test.log"), ["test.log"]);
  assert.deepEqual(shellWriteTargets("Set-Content -Path out.txt -Value x"), ["out.txt"]);
  assert.deepEqual(shellWriteTargets("node -e \"require('fs').writeFileSync('OUT.md','x')\""), ["OUT.md"]);
  assert.deepEqual(shellWriteTargets("npm test"), []);
});
