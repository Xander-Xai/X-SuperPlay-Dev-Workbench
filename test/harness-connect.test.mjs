import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(ROOT, "bin", "xander.mjs");

function withTemp(fn, prefix = "workbench-harness-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  try { return fn(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

function gitIn(dir, ...args) {
  return spawnSync("git", ["-C", dir, ...args], { encoding: "utf8", windowsHide: true });
}

function initRepo(dir) {
  mkdirSync(join(dir, "src"), { recursive: true });
  mkdirSync(join(dir, "test"), { recursive: true });
  writeFileSync(join(dir, "SPEC.md"), "# Fixture spec\n\nApproved work item.\n");
  writeFileSync(join(dir, "src", "app.mjs"), "export const value = 1;\n");
  writeFileSync(join(dir, "test", "app.test.mjs"), "test('value', () => { assert.equal(1, 1); });\n");
  writeFileSync(join(dir, "README.md"), "# Fixture\n");
  assert.equal(gitIn(dir, "init", "-q").status, 0);
  gitIn(dir, "config", "user.email", "test@example.invalid");
  gitIn(dir, "config", "user.name", "Test");
  gitIn(dir, "add", ".");
  assert.equal(gitIn(dir, "commit", "-qm", "init").status, 0);
}

function hostShim(home) {
  const bin = join(home, "host-bin");
  mkdirSync(bin, { recursive: true });
  if (process.platform === "win32") {
    const cmd = join(bin, "claude.cmd");
    if (!existsSync(cmd)) writeFileSync(cmd, "@echo off\r\necho 2.1.296\r\n");
  } else {
    const cmd = join(bin, "claude");
    if (!existsSync(cmd)) { writeFileSync(cmd, "#!/bin/sh\necho 2.1.296\n"); chmodSync(cmd, 0o755); }
  }
  return bin;
}

function cli(args, cwd, home) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd, encoding: "utf8", windowsHide: true,
    env: { ...process.env, XANDER_HOME: home, PATH: hostShim(home) + delimiter + (process.env.PATH ?? "") }
  });
}

const CONNECT_ARGS = [
  "connect", "apply", "--host", "claude-code", "--type", "saas", "--task", "feature",
  "--tier", "B", "--mode", "existing", "--workflow", "direct", "--scope", "small", "--risk", "low",
  "--requirement", "approved", "--requirement-ref", "REQ-1", "--work-item", "WBH-TEST",
  "--spec", "SPEC.md", "--apply", "--json"
];

const AUTHORIZE_ARGS = [
  "connect", "authorize", "--host", "claude-code", "--work-item", "WBH-TEST",
  "--requirement-ref", "REQ-1", "--spec", "SPEC.md", "--allow-path", "src/**",
  "--expires", "2099-12-31", "--approval-ref", "ISSUE-65", "--apply", "--json"
];

test("connect plan writes nothing and reports the exact plan", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  const before = gitIn(dir, "status", "--porcelain").stdout;
  const plan = cli(["connect", "plan", "--target", dir, "--host", "claude-code", "--json"], dir, home);
  assert.equal(plan.status, 0, plan.stderr);
  const report = JSON.parse(plan.stdout).report;
  assert.equal(report.status, "READY");
  assert.ok(report.willWrite.includes(".claude/settings.json"));
  assert.equal(existsSync(join(dir, ".claude")), false, "plan must not create .claude");
  assert.equal(gitIn(dir, "status", "--porcelain").stdout, before, "plan must not write");
})));

test("connect apply creates project hooks, is idempotent, and preserves user settings", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  mkdirSync(join(dir, ".claude"), { recursive: true });
  writeFileSync(join(dir, ".claude", "settings.json"),
    JSON.stringify({ permissions: { allow: ["Read"] } }, null, 2) + "\n");
  gitIn(dir, "add", ".claude/settings.json");
  gitIn(dir, "commit", "-qm", "settings");

  const first = cli([...CONNECT_ARGS, "--target", dir], dir, home);
  assert.equal(first.status, 0, first.stderr);
  const settings = JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8"));
  assert.deepEqual(settings.permissions, { allow: ["Read"] }, "user settings preserved");
  for (const event of ["PreToolUse", "PostToolUse", "SessionStart", "ConfigChange"]) {
    assert.ok(Array.isArray(settings.hooks[event]), event + " hook present");
    assert.ok(settings.hooks[event].some(g => (g.hooks ?? []).some(h => h.onFailure === "block")), event + " fail-closed");
  }
  const bytesAfterFirst = readFileSync(join(dir, ".claude", "settings.json"), "utf8");
  assert.equal(existsSync(join(dir, ".xander", "harness", "connect.json")), true);
  const manifest = JSON.parse(readFileSync(join(JSON.parse(readFileSync(join(dir, ".xander", "harness", "connect.json"), "utf8")).home, "connect-manifest.json"), "utf8"));
  assert.ok(manifest.backups.length >= 1, "an existing settings file is backed up before the first write");
  assert.equal(readFileSync(manifest.backups[0].path, "utf8"), JSON.stringify({ permissions: { allow: ["Read"] } }, null, 2) + "\n");

  const second = cli([...CONNECT_ARGS, "--target", dir], dir, home);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(readFileSync(join(dir, ".claude", "settings.json"), "utf8"), bytesAfterFirst,
    "repeated apply must not change project settings");
  assert.equal(JSON.parse(second.stdout).status, "UNCHANGED");
})));

test("connect refuses an ambiguous dual workflow footprint", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  mkdirSync(join(dir, ".scratch", "feat"), { recursive: true });
  mkdirSync(join(dir, ".specify"), { recursive: true });
  const plan = cli(["connect", "plan", "--target", dir, "--json"], dir, home);
  assert.equal(plan.status, 1);
  const report = JSON.parse(plan.stdout).report;
  assert.equal(report.status, "BLOCKED");
  assert.ok(report.reasons.some(r => r.code === "WORKFLOW_CONFLICT"));
  assert.equal(existsSync(join(dir, ".claude")), false);
})));

test("guard denies an unapproved write, allows the authorized scope, and denies out of scope", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);

  const denied = cli(["guard", "--target", dir, "--operation", "write", "--path", "src/app.mjs", "--json"], dir, home);
  assert.equal(denied.status, 10, denied.stdout + denied.stderr);
  const deniedDecision = JSON.parse(denied.stdout);
  assert.equal(deniedDecision.decision, "DENY");
  assert.ok(deniedDecision.reasonCodes.includes("AUTHORIZATION_MISSING"));

  const authorize = cli([...AUTHORIZE_ARGS, "--target", dir], dir, home);
  assert.equal(authorize.status, 0, authorize.stderr);

  const allowed = cli(["guard", "--target", dir, "--operation", "write", "--path", "src/app.mjs", "--json"], dir, home);
  assert.equal(allowed.status, 0, allowed.stdout + allowed.stderr);
  const allowedDecision = JSON.parse(allowed.stdout);
  assert.equal(allowedDecision.decision, "ALLOW");
  assert.equal(allowedDecision.engineering.type, "CAN_EXECUTE");

  const outside = cli(["guard", "--target", dir, "--operation", "write", "--path", "README.md", "--json"], dir, home);
  assert.equal(outside.status, 10);
  assert.ok(JSON.parse(outside.stdout).reasonCodes.includes("AUTHORIZATION_SCOPE_MISMATCH"));

  const highRisk = cli(["guard", "--target", dir, "--operation", "merge", "--json"], dir, home);
  assert.equal(highRisk.status, 20);
  assert.equal(JSON.parse(highRisk.stdout).decision, "REQUIRE_OWNER_DECISION");
})));

test("guard treats a modified authorization record as tampering", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  assert.equal(cli([...AUTHORIZE_ARGS, "--target", dir], dir, home).status, 0);
  const homeDir = JSON.parse(readFileSync(join(dir, ".xander", "harness", "connect.json"), "utf8")).home;
  const authPath = join(homeDir, "authorization.json");
  const record = JSON.parse(readFileSync(authPath, "utf8"));
  record.scope.allowedPaths = ["**"];
  writeFileSync(authPath, JSON.stringify(record, null, 2) + "\n");
  const d = cli(["guard", "--target", dir, "--operation", "write", "--path", "src/app.mjs", "--json"], dir, home);
  assert.equal(d.status, 20);
  assert.equal(JSON.parse(d.stdout).authorization.status, "AUTHORIZATION_TAMPERED");
})));

test("guard fails closed when the guard config is missing", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  const d = cli(["guard", "--target", dir, "--operation", "write", "--path", "src/app.mjs", "--json"], dir, home);
  assert.equal(d.status, 30, d.stdout + d.stderr);
  assert.equal(JSON.parse(d.stdout).decision, "DENY");
})));

test("a second worktree cannot reuse the first worktree's authorization (N14)", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  assert.equal(cli([...AUTHORIZE_ARGS, "--target", dir], dir, home).status, 0);
  const worktree = join(dir, "wt-check");
  const added = gitIn(dir, "worktree", "add", "-q", "-b", "wt-check", worktree);
  assert.equal(added.status, 0, added.stderr);
  const d = cli(["guard", "--target", worktree, "--operation", "write", "--path", "src/app.mjs", "--json"], dir, home);
  assert.equal(d.status, 30, d.stdout + d.stderr);
  const decision = JSON.parse(d.stdout);
  assert.equal(decision.decision, "DENY");
  assert.ok(decision.reasonCodes.includes("CONTRACT_MISSING") || decision.reasonCodes.includes("AUTHORIZATION_PROJECT_MISMATCH"),
    JSON.stringify(decision.reasonCodes));
})));

test("uninstall removes only harness entries and restores the settings file", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  const uninstall = cli(["connect", "uninstall", "--target", dir, "--apply", "--json"], dir, home);
  assert.equal(uninstall.status, 0, uninstall.stderr);
  assert.equal(existsSync(join(dir, ".claude", "settings.json")), false,
    "a settings file created only by connect is removed when it becomes empty");
  assert.equal(existsSync(join(dir, ".xander", "harness", "connect.json")), false);
  const guard = cli(["guard", "--target", dir, "--operation", "write", "--path", "src/app.mjs", "--json"], dir, home);
  assert.equal(guard.status, 30, "after uninstall the guard has no contract");
})));

test("doctor reports harness READY when connected and BLOCKED when hooks are removed", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  assert.equal(cli([...AUTHORIZE_ARGS, "--target", dir], dir, home).status, 0);
  const healthy = cli(["doctor", dir, "--json"], dir, home);
  const healthyReport = JSON.parse(healthy.stdout);
  assert.equal(healthyReport.harness.connected, true);
  assert.equal(healthyReport.harness.status, "READY", JSON.stringify(healthyReport.harness.checks));
  assert.equal(healthy.status, 0);

  const settingsPath = join(dir, ".claude", "settings.json");
  const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  delete settings.hooks.PreToolUse;
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
  const broken = cli(["doctor", dir, "--json"], dir, home);
  assert.equal(broken.status, 1);
  const brokenReport = JSON.parse(broken.stdout);
  assert.equal(brokenReport.harness.status, "BLOCKED");
  assert.ok(brokenReport.findings.some(f => f.kind === "harness-hooks"));
})));
