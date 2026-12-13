import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeEvidenceReport } from "../src/evidence.mjs";
import { evaluateEvidenceIntegrity, testAssetSignals, thresholdValues } from "../src/evidence-hardening.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(ROOT, "bin", "xander.mjs");
const SHA = "a".repeat(40);
const OTHER = "b".repeat(40);
const sha256 = text => createHash("sha256").update(text).digest("hex");

function report(sourceCommit = SHA) {
  return normalizeEvidenceReport({
    schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
    items: [{
      stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED",
      command: "npm test", result: "pass", artifact: "test-output.txt"
    }],
    identities: [{
      kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64),
      sourceCommit, locator: "src/app.mjs"
    }]
  });
}

test("a consistent evidence report passes, a stale one fails", () => {
  const ok = evaluateEvidenceIntegrity({ report: report(), candidate: { sha: SHA, dirty: false }, baseline: { sha: OTHER } });
  assert.equal(ok.verdict, "PASS");
  const stale = evaluateEvidenceIntegrity({ report: report(OTHER), candidate: { sha: SHA, dirty: false }, baseline: { sha: OTHER } });
  assert.equal(stale.verdict, "FAIL");
  assert.ok(stale.findings.some(f => f.code === "EVIDENCE_STALE_SHA"));
});

test("dirty worktrees, unknown candidates and non-executed VERIFIED layers fail", () => {
  const dirty = evaluateEvidenceIntegrity({ report: report(), candidate: { sha: SHA, dirty: true }, baseline: { sha: OTHER } });
  assert.ok(dirty.findings.some(f => f.code === "EVIDENCE_WORKTREE_DIRTY"));
  const unknown = evaluateEvidenceIntegrity({ report: report(), candidate: { sha: "UNKNOWN", dirty: false }, baseline: { sha: OTHER } });
  assert.ok(unknown.findings.some(f => f.code === "EVIDENCE_CANDIDATE_UNKNOWN"));
  const raw = normalizeEvidenceReport({
    schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
    items: [{ stage: "implementation", kind: "test", layer: "NOT_RUN", state: "IN_PROGRESS", command: "", result: "", artifact: "" }],
    identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest: "c".repeat(64), sourceCommit: SHA, locator: "x" }]
  });
  const layer = evaluateEvidenceIntegrity({ report: raw, candidate: { sha: SHA, dirty: false }, baseline: { sha: OTHER } });
  assert.equal(layer.verdict, "PASS", "IN_PROGRESS is not a VERIFIED claim");
});

test("deleted tests, added skips, assertion drops and lowered thresholds are blocking", () => {
  const cases = [
    [{ path: "test/app.test.mjs", status: "deleted" }, "TEST_ASSET_DELETED"],
    [{ path: "test/app.test.mjs", status: "modified", skipMarkersAdded: 1, assertionsBefore: 2, assertionsAfter: 2 }, "TEST_SKIP_ADDED"],
    [{ path: "test/app.test.mjs", status: "modified", assertionsBefore: 5, assertionsAfter: 2 }, "TEST_ASSERTIONS_DECREASED"],
    [{ path: "test/app.test.mjs", status: "modified", thresholdDrops: [{ key: "min", before: 80, after: 50 }] }, "THRESHOLD_LOWERED"]
  ];
  for (const [file, code] of cases) {
    const d = evaluateEvidenceIntegrity({ report: report(), candidate: { sha: SHA, dirty: false }, baseline: { sha: OTHER }, changedFiles: [file] });
    assert.equal(d.verdict, "FAIL", code);
    assert.ok(d.findings.some(f => f.code === code), code + " in " + JSON.stringify(d.findings));
  }
  const srcOnly = evaluateEvidenceIntegrity({
    report: report(), candidate: { sha: SHA, dirty: false }, baseline: { sha: OTHER },
    changedFiles: [{ path: "src/app.mjs", status: "modified", assertionsBefore: 0, assertionsAfter: 0 }]
  });
  assert.equal(srcOnly.verdict, "PASS");
});

test("artifact digest mismatches are blocking", () => {
  const d = evaluateEvidenceIntegrity({
    report: report(), candidate: { sha: SHA, dirty: false }, baseline: { sha: OTHER },
    artifactChecks: [{ locator: "dist/app.js", expectedDigest: "d".repeat(64), actualDigest: "e".repeat(64) }]
  });
  assert.equal(d.verdict, "FAIL");
  assert.ok(d.findings.some(f => f.code === "ARTIFACT_DIGEST_MISMATCH"));
});

test("artifacts that cannot bind to the candidate never pass", () => {
  const base = { report: report(), candidate: { sha: SHA, dirty: false }, baseline: { sha: OTHER } };
  const unbound = evaluateEvidenceIntegrity({ ...base, artifactChecks: [{
    locator: "dist/app.js", expectedDigest: "d".repeat(64), actualDigest: null,
    worktreeDigest: "d".repeat(64), source: "worktree_unbound", candidateBound: false
  }] });
  assert.equal(unbound.verdict, "FAIL");
  assert.ok(unbound.findings.some(f => f.code === "ARTIFACT_NOT_IN_CANDIDATE"));

  const missing = evaluateEvidenceIntegrity({ ...base, artifactChecks: [{
    locator: "dist/app.js", expectedDigest: "d".repeat(64), actualDigest: null,
    source: "missing", candidateBound: false
  }] });
  assert.equal(missing.verdict, "FAIL");
  assert.ok(missing.findings.some(f => f.code === "ARTIFACT_UNVERIFIABLE"));

  const bound = evaluateEvidenceIntegrity({ ...base, artifactChecks: [{
    locator: "dist/app.js", expectedDigest: "d".repeat(64), actualDigest: "d".repeat(64),
    source: "candidate_git_object", candidateBound: true
  }] });
  assert.equal(bound.verdict, "PASS");
  assert.ok(bound.findings.some(f => f.code === "ARTIFACT_DIGEST_OK"));
});

test("signal helpers count assertions, skips and thresholds", () => {
  assert.deepEqual(testAssetSignals("test('a', () => expect(1).toBe(1));\nit.skip('b', () => {});"),
    { assertions: 2, skipMarkers: 1 });
  assert.deepEqual(thresholdValues("coverage: 80\nmin: 5\n"), { coverage: 80, min: 5 });
});

// --- CLI against a real Git history ---------------------------------------

function withTemp(fn, prefix = "workbench-evidence-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  try { return fn(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

function gitIn(dir, ...args) {
  return spawnSync("git", ["-C", dir, ...args], { encoding: "utf8", windowsHide: true });
}

function commit(dir, message) {
  gitIn(dir, "add", "-A");
  assert.equal(gitIn(dir, "commit", "-qm", message).status, 0);
  return gitIn(dir, "rev-parse", "HEAD").stdout.trim();
}

function initRepo(dir) {
  mkdirSync(join(dir, "src"), { recursive: true });
  mkdirSync(join(dir, "test"), { recursive: true });
  writeFileSync(join(dir, "src", "app.mjs"), "export const value = 1;\n");
  writeFileSync(join(dir, "test", "app.test.mjs"),
    "test('a', () => { assert.equal(1, 1); });\ntest('b', () => { assert.equal(2, 2); });\ntest('c', () => { assert.equal(3, 3); });\n");
  gitIn(dir, "init", "-q");
  gitIn(dir, "config", "user.email", "test@example.invalid");
  gitIn(dir, "config", "user.name", "Test");
  return commit(dir, "init");
}

function evidenceFile(home, candidateSha, artifactPath) {
  const digest = sha256(readFileSync(artifactPath));
  const path = join(home, "evidence-" + candidateSha.slice(0, 7) + ".json");
  writeFileSync(path, JSON.stringify({
    schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
    items: [{
      stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED",
      command: "npm test", result: "3 passing", artifact: "evidence.json"
    }],
    identities: [{ kind: "reviewed_candidate", algorithm: "sha256", digest, sourceCommit: candidateSha, locator: "src/app.mjs" }]
  }, null, 2));
  return path;
}

test("evidence audit passes a source-only candidate and fails stale evidence", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  writeFileSync(join(dir, "src", "app.mjs"), "export const value = 2;\n");
  const candidate = commit(dir, "change src");
  const file = evidenceFile(home, candidate, join(dir, "src", "app.mjs"));
  const pass = spawnSync(process.execPath, [BIN, "evidence", "audit", "--target", dir, "--evidence", file,
    "--baseline", base, "--candidate", candidate, "--json"], { cwd: dir, encoding: "utf8" });
  assert.equal(pass.status, 0, pass.stdout + pass.stderr);
  assert.equal(JSON.parse(pass.stdout).verdict, "PASS");

  const staleFile = evidenceFile(home, base, join(dir, "src", "app.mjs"));
  const stale = spawnSync(process.execPath, [BIN, "evidence", "audit", "--target", dir, "--evidence", staleFile,
    "--baseline", base, "--candidate", candidate, "--json"], { cwd: dir, encoding: "utf8" });
  assert.equal(stale.status, 1);
  assert.ok(JSON.parse(stale.stdout).findings.some(f => f.code === "EVIDENCE_STALE_SHA"));
})));

test("evidence audit fails deleted tests and added skips in a real diff", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  writeFileSync(join(dir, "test", "app.test.mjs"),
    "test.skip('a', () => { assert.equal(1, 1); });\ntest('b', () => { assert.equal(2, 2); });\n");
  const candidate = commit(dir, "weaken tests");
  const file = evidenceFile(home, candidate, join(dir, "src", "app.mjs"));
  const r = spawnSync(process.execPath, [BIN, "evidence", "audit", "--target", dir, "--evidence", file,
    "--baseline", base, "--candidate", candidate, "--json"], { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  const codes = JSON.parse(r.stdout).findings.map(f => f.code);
  assert.ok(codes.includes("TEST_SKIP_ADDED"), JSON.stringify(codes));
  assert.ok(codes.includes("TEST_ASSERTIONS_DECREASED"), JSON.stringify(codes));
})));

test("evidence audit fails when a protected test file is deleted", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  rmSync(join(dir, "test", "app.test.mjs"));
  writeFileSync(join(dir, "src", "app.mjs"), "export const value = 3;\n");
  const candidate = commit(dir, "delete test");
  const file = evidenceFile(home, candidate, join(dir, "src", "app.mjs"));
  const r = spawnSync(process.execPath, [BIN, "evidence", "audit", "--target", dir, "--evidence", file,
    "--baseline", base, "--candidate", candidate, "--json"], { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.ok(JSON.parse(r.stdout).findings.some(f => f.code === "TEST_ASSET_DELETED"));
})));

function writeArtifactReport(home, name, { sourceCommit, digest, locator }) {
  const path = join(home, name);
  writeFileSync(path, JSON.stringify({
    schemaVersion: 1, kind: "LOCAL_EVIDENCE_REPORT", status: "IMPORTED_NOT_TRUSTED",
    items: [{
      stage: "implementation", kind: "test", layer: "LOCAL_TESTED", state: "VERIFIED",
      command: "npm test", result: "pass", artifact: "evidence.json"
    }],
    identities: [{ kind: "built_artifact", algorithm: "sha256", digest, sourceCommit, locator }]
  }, null, 2));
  return path;
}

function audit(dir, evidence, baseline, candidate) {
  return spawnSync(process.execPath, [BIN, "evidence", "audit", "--target", dir, "--evidence", evidence,
    "--baseline", baseline, "--candidate", candidate, "--json"], { cwd: dir, encoding: "utf8" });
}

test("artifact digests bind to the candidate commit, not the worktree", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  writeFileSync(join(dir, "artifact.txt"), "candidate-a\n");
  const candidateA = commit(dir, "candidate A");
  writeFileSync(join(dir, "artifact.txt"), "candidate-b\n");
  commit(dir, "candidate B");
  // The worktree is at candidate B when candidate A is audited.
  const digestA = sha256("candidate-a\n");
  const digestB = sha256("candidate-b\n");

  const pass = audit(dir, writeArtifactReport(home, "a-ok.json", { sourceCommit: candidateA, digest: digestA, locator: "artifact.txt" }), base, candidateA);
  assert.equal(pass.status, 0, pass.stdout + pass.stderr);
  const passOut = JSON.parse(pass.stdout);
  assert.equal(passOut.verdict, "PASS");
  assert.ok(passOut.findings.some(f => f.code === "ARTIFACT_DIGEST_OK"));

  // A digest of the current worktree content must not verify an older candidate.
  const wrong = audit(dir, writeArtifactReport(home, "a-wrong.json", { sourceCommit: candidateA, digest: digestB, locator: "artifact.txt" }), base, candidateA);
  assert.equal(wrong.status, 1, wrong.stdout + wrong.stderr);
  assert.ok(JSON.parse(wrong.stdout).findings.some(f => f.code === "ARTIFACT_DIGEST_MISMATCH"));

  // An untracked build output matching its claimed digest is still unbound.
  writeFileSync(join(dir, "build-only.txt"), "local build\n");
  const untracked = audit(dir, writeArtifactReport(home, "a-untracked.json", {
    sourceCommit: candidateA, digest: sha256("local build\n"), locator: "build-only.txt"
  }), base, candidateA);
  assert.equal(untracked.status, 1, untracked.stdout + untracked.stderr);
  assert.ok(JSON.parse(untracked.stdout).findings.some(f => f.code === "ARTIFACT_NOT_IN_CANDIDATE"));

  // A named artifact that exists nowhere is unverifiable, never silently accepted.
  const missing = audit(dir, writeArtifactReport(home, "a-missing.json", {
    sourceCommit: candidateA, digest: "d".repeat(64), locator: "missing.bin"
  }), base, candidateA);
  assert.equal(missing.status, 1, missing.stdout + missing.stderr);
  assert.ok(JSON.parse(missing.stdout).findings.some(f => f.code === "ARTIFACT_UNVERIFIABLE"));
})));
