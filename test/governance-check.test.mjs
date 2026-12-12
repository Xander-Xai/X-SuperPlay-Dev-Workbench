import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(ROOT, "bin", "xander.mjs");
const sha256 = buf => createHash("sha256").update(buf).digest("hex");

function withTemp(fn, prefix = "workbench-governance-") {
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
  mkdirSync(join(dir, "tools"), { recursive: true });
  writeFileSync(join(dir, "tools", "check.mjs"), "export const check = 1;\n");
  writeFileSync(join(dir, "README.md"), "# Fixture\n");
  gitIn(dir, "init", "-q");
  gitIn(dir, "config", "user.email", "test@example.invalid");
  gitIn(dir, "config", "user.name", "Test");
  return commit(dir, "init");
}

function manifest(home, dir) {
  const path = join(home, "protected-files.json");
  writeFileSync(path, JSON.stringify({
    kind: "WB_PROTECTED_FILES",
    schemaVersion: 1,
    patterns: ["tools/**", "test/**", ".github/workflows/**", "package.json"],
    files: { "tools/check.mjs": sha256(readFileSync(join(dir, "tools", "check.mjs"))) }
  }, null, 2));
  return path;
}

function govern(args) {
  return spawnSync(process.execPath, [BIN, "governance", ...args, "--json"], { encoding: "utf8", windowsHide: true });
}

test("governance passes an unprotected change and fails a modified protected file", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  const manifestPath = manifest(home, dir);

  writeFileSync(join(dir, "README.md"), "# Fixture changed\n");
  const clean = commit(dir, "docs only");
  const pass = govern(["--target", dir, "--base", base, "--head", clean, "--manifest", manifestPath]);
  assert.equal(pass.status, 0, pass.stdout + pass.stderr);
  assert.equal(JSON.parse(pass.stdout).verdict, "PASS");

  writeFileSync(join(dir, "tools", "check.mjs"), "export const check = 2;\n");
  const tampered = commit(dir, "weaken check");
  const fail = govern(["--target", dir, "--base", base, "--head", tampered, "--manifest", manifestPath]);
  assert.equal(fail.status, 1, fail.stdout + fail.stderr);
  const findings = JSON.parse(fail.stdout).findings;
  assert.ok(findings.some(f => f.code === "PROTECTED_FILE_MODIFIED"), JSON.stringify(findings));

  rmSync(join(dir, "tools", "check.mjs"));
  const deleted = commit(dir, "delete check");
  const failDelete = govern(["--target", dir, "--base", base, "--head", deleted, "--manifest", manifestPath]);
  assert.equal(failDelete.status, 1);
  assert.ok(JSON.parse(failDelete.stdout).findings.some(f => f.code === "PROTECTED_FILE_DELETED"));
})));

test("governance rejects an added file inside a protected pattern", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  const manifestPath = manifest(home, dir);
  writeFileSync(join(dir, "tools", "extra.mjs"), "export const extra = 1;\n");
  const head = commit(dir, "add protected tool");
  const r = govern(["--target", dir, "--base", base, "--head", head, "--manifest", manifestPath]);
  assert.equal(r.status, 1);
  assert.ok(JSON.parse(r.stdout).findings.some(f => f.code === "PROTECTED_FILE_ADDED_UNREVIEWED"));
})));

test("governance never lets the manifest approve its own replacement", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  const manifestPath = join(dir, "governance", "protected-files.json");
  mkdirSync(dirname(manifestPath), { recursive: true });
  const body = {
    kind: "WB_PROTECTED_FILES",
    schemaVersion: 1,
    patterns: ["governance/**", "tools/**"],
    files: { "tools/check.mjs": sha256(readFileSync(join(dir, "tools", "check.mjs"))) }
  };
  writeFileSync(manifestPath, JSON.stringify(body, null, 2));
  const head = commit(dir, "add manifest");
  const r = govern(["--target", dir, "--base", base, "--head", head, "--manifest", "governance/protected-files.json"]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.ok(JSON.parse(r.stdout).findings.some(f => f.code === "PROTECTED_MANIFEST_MODIFIED"), r.stdout);
})));

test("governance enforces an optional approved scope", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  const manifestPath = manifest(home, dir);
  writeFileSync(join(dir, "README.md"), "# Fixture changed\n");
  writeFileSync(join(dir, "extra.txt"), "outside scope\n");
  const head = commit(dir, "two files");
  const r = govern(["--target", dir, "--base", base, "--head", head, "--manifest", manifestPath, "--allowed", "README.md"]);
  assert.equal(r.status, 1);
  assert.ok(JSON.parse(r.stdout).findings.some(f => f.code === "CHANGE_OUTSIDE_APPROVED_SCOPE"));
})));

test("governance API mode compares fetched content without executing it", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  const manifestPath = manifest(home, dir);
  const headDir = join(home, "head");
  mkdirSync(join(headDir, "tools"), { recursive: true });
  const changed = join(home, "changed.json");

  // Matching protected content passes.
  writeFileSync(join(headDir, "tools", "check.mjs"), readFileSync(join(dir, "tools", "check.mjs")));
  writeFileSync(changed, JSON.stringify([{ filename: "tools/check.mjs", status: "modified" }]));
  const pass = govern(["--target", dir, "--base-sha", base, "--head-sha", base, "--changed", changed, "--head-dir", headDir, "--manifest", manifestPath]);
  assert.equal(pass.status, 0, pass.stdout + pass.stderr);

  // Different content fails.
  writeFileSync(join(headDir, "tools", "check.mjs"), "malicious();\n");
  const fail = govern(["--target", dir, "--base-sha", base, "--head-sha", base, "--changed", changed, "--head-dir", headDir, "--manifest", manifestPath]);
  assert.equal(fail.status, 1);
  assert.ok(JSON.parse(fail.stdout).findings.some(f => f.code === "PROTECTED_FILE_MODIFIED"));
})));

test("governance rejects renaming a protected file away from its approved path", () => withTemp(home => withTemp(dir => {
  const base = initRepo(dir);
  const manifestPath = manifest(home, dir);
  assert.equal(gitIn(dir, "mv", "tools/check.mjs", "check-renamed.mjs").status, 0);
  const head = commit(dir, "rename protected file");
  const local = govern(["--target", dir, "--base", base, "--head", head, "--manifest", manifestPath]);
  assert.equal(local.status, 1, local.stdout + local.stderr);
  assert.ok(JSON.parse(local.stdout).findings.some(f => f.code === "PROTECTED_FILE_RENAMED_AWAY"),
    local.stdout);

  const headDir = join(home, "head");
  mkdirSync(headDir, { recursive: true });
  writeFileSync(join(headDir, "check-renamed.mjs"), readFileSync(join(dir, "check-renamed.mjs")));
  const changed = join(home, "changed.json");
  writeFileSync(changed, JSON.stringify([{ filename: "check-renamed.mjs", status: "renamed", previous_filename: "tools/check.mjs" }]));
  const api = govern(["--target", dir, "--base-sha", base, "--head-sha", base, "--changed", changed, "--head-dir", headDir, "--manifest", manifestPath]);
  assert.equal(api.status, 1, api.stdout + api.stderr);
  assert.ok(JSON.parse(api.stdout).findings.some(f => f.code === "PROTECTED_FILE_RENAMED_AWAY"), api.stdout);
})));
