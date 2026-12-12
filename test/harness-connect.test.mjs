import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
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

function homeOf(dir) {
  return JSON.parse(readFileSync(join(dir, ".xander", "harness", "connect.json"), "utf8")).home;
}

function readHomeJson(dir, name) {
  return JSON.parse(readFileSync(join(homeOf(dir), name), "utf8"));
}

function writeHomeJson(dir, name, value) {
  writeFileSync(join(homeOf(dir), name), JSON.stringify(value, null, 2) + "\n");
}

function countFiles(dir) {
  if (!existsSync(dir)) return 0;
  let count = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    count += entry.isDirectory() ? countFiles(path) : 1;
  }
  return count;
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

test("flagless connect refresh preserves the recorded config and authorization, and doctor names the safe entry", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  assert.equal(cli([...AUTHORIZE_ARGS, "--target", dir], dir, home).status, 0);
  const guardPath = join(homeOf(dir), "guard-config.json");
  const authPath = join(homeOf(dir), "authorization.json");
  const configBefore = readFileSync(guardPath, "utf8");
  const authBefore = readFileSync(authPath, "utf8");
  const manifestBefore = readHomeJson(dir, "connect-manifest.json");

  // Simulate Workbench version drift so doctor reports connect-freshness=STALE.
  const drifted = { ...manifestBefore, workbench: { ...manifestBefore.workbench, sha: "0".repeat(40) } };
  writeHomeJson(dir, "connect-manifest.json", drifted);
  const stale = JSON.parse(cli(["doctor", dir, "--json"], dir, home).stdout).harness;
  const freshness = stale.checks.find(c => c.id === "connect-freshness");
  assert.equal(freshness.status, "STALE");
  assert.match(freshness.recommendation, /connect apply --target/);
  assert.match(freshness.recommendation, /no extra flags/);
  assert.match(stale.refresh.command, /connect apply --target/);
  assert.ok(stale.refresh.preserves.includes("authorization"));

  const refreshed = cli(["connect", "apply", "--target", dir, "--apply", "--json"], dir, home);
  assert.equal(refreshed.status, 0, refreshed.stderr);
  const out = JSON.parse(refreshed.stdout);
  assert.equal(out.guardConfig.changed, false, JSON.stringify(out.guardConfig));
  assert.deepEqual(out.guardConfig.changedFields, []);
  assert.equal(readFileSync(guardPath, "utf8"), configBefore, "refresh must not rewrite guard-config.json");
  assert.equal(readFileSync(authPath, "utf8"), authBefore, "refresh must not rewrite authorization.json");
  assert.equal(readHomeJson(dir, "connect-manifest.json").authorization.sha256, manifestBefore.authorization.sha256);

  const healthy = JSON.parse(cli(["doctor", dir, "--json"], dir, home).stdout).harness;
  for (const id of ["connect-freshness", "authorization", "spec-binding", "settings-digest", "guard-integrity"]) {
    assert.equal(healthy.checks.find(c => c.id === id).status, "READY", id);
  }

  const again = cli(["connect", "apply", "--target", dir, "--apply", "--json"], dir, home);
  assert.equal(JSON.parse(again.stdout).status, "UNCHANGED");
  assert.equal(readFileSync(guardPath, "utf8"), configBefore);
})));

test("flagless refresh restores identities erased by an earlier rebuild", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  assert.equal(cli([...AUTHORIZE_ARGS, "--target", dir], dir, home).status, 0);
  const authBefore = readFileSync(join(homeOf(dir), "authorization.json"), "utf8");

  // Reproduce the reported defect: work item, requirement refs and Spec became null.
  const erased = readHomeJson(dir, "guard-config.json");
  erased.workItemId = null;
  erased.requirement.refs = [];
  erased.spec = null;
  writeHomeJson(dir, "guard-config.json", erased);

  const out = JSON.parse(cli(["connect", "apply", "--target", dir, "--apply", "--json"], dir, home).stdout);
  assert.deepEqual(out.guardConfig.restoredFromAuthorization.sort(), ["requirement.refs", "spec", "workItemId"]);
  const restored = readHomeJson(dir, "guard-config.json");
  assert.equal(restored.workItemId, "WBH-TEST");
  assert.deepEqual(restored.requirement.refs, ["REQ-1"]);
  assert.deepEqual(restored.spec, { path: "SPEC.md" });
  assert.equal(readFileSync(join(homeOf(dir), "authorization.json"), "utf8"), authBefore);
  assert.equal(cli(["guard", "--target", dir, "--operation", "write", "--path", "src/app.mjs", "--json"], dir, home).status, 0);
})));

test("refresh never extends an expired authorization or revives it", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  const expiredArgs = AUTHORIZE_ARGS.map(a => a === "2099-12-31" ? "2020-01-01" : a);
  assert.equal(cli([...expiredArgs, "--target", dir], dir, home).status, 0);
  const authPath = join(homeOf(dir), "authorization.json");
  const authBefore = readFileSync(authPath, "utf8");

  assert.equal(cli(["connect", "apply", "--target", dir, "--apply", "--json"], dir, home).status, 0);
  assert.equal(readFileSync(authPath, "utf8"), authBefore);
  const d = cli(["guard", "--target", dir, "--operation", "write", "--path", "src/app.mjs", "--json"], dir, home);
  assert.equal(d.status, 10, d.stdout + d.stderr);
  assert.ok(JSON.parse(d.stdout).reasonCodes.includes("AUTHORIZATION_EXPIRED"));
  const doctor = JSON.parse(cli(["doctor", dir, "--json"], dir, home).stdout).harness;
  const auth = doctor.checks.find(c => c.id === "authorization");
  assert.equal(auth.status, "STALE");
  assert.match(auth.recommendation, /never extends an expiry/);
})));

test("refresh never auto-approves a changed Spec", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  assert.equal(cli([...AUTHORIZE_ARGS, "--target", dir], dir, home).status, 0);
  const authPath = join(homeOf(dir), "authorization.json");
  const authBefore = readFileSync(authPath, "utf8");
  writeFileSync(join(dir, "SPEC.md"), "# Fixture spec\n\nChanged after approval.\n");

  const refreshed = cli(["connect", "apply", "--target", dir, "--apply", "--json"], dir, home);
  assert.equal(refreshed.status, 0, refreshed.stderr);
  assert.equal(readFileSync(authPath, "utf8"), authBefore);
  const d = cli(["guard", "--target", dir, "--operation", "write", "--path", "src/app.mjs", "--json"], dir, home);
  assert.equal(d.status, 20, d.stdout + d.stderr);
  assert.ok(JSON.parse(d.stdout).reasonCodes.includes("AUTHORIZATION_SPEC_CHANGED"));
  const doctor = JSON.parse(cli(["doctor", dir, "--json"], dir, home).stdout).harness;
  const binding = doctor.checks.find(c => c.id === "spec-binding");
  assert.equal(binding.status, "STALE");
  assert.match(binding.recommendation, /never auto-approves/);
})));

test("explicit work item or Spec changes conflicting with the Owner authorization are refused", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  assert.equal(cli([...AUTHORIZE_ARGS, "--target", dir], dir, home).status, 0);
  const guardPath = join(homeOf(dir), "guard-config.json");
  const authPath = join(homeOf(dir), "authorization.json");
  const configBefore = readFileSync(guardPath, "utf8");
  const authBefore = readFileSync(authPath, "utf8");

  // A removed hook would be re-added by a successful apply, so this proves a
  // refusal happens before any write rather than after settings were merged.
  const settingsPath = join(dir, ".claude", "settings.json");
  const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  delete settings.hooks.PreToolUse;
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
  const settingsBefore = readFileSync(settingsPath, "utf8");
  const backupsBefore = countFiles(join(homeOf(dir), "backups"));
  const assertUnchanged = label => {
    assert.equal(readFileSync(settingsPath, "utf8"), settingsBefore, label + " must not rewrite settings");
    assert.equal(countFiles(join(homeOf(dir), "backups")), backupsBefore, label + " must not create a backup");
  };

  const workItem = cli(["connect", "apply", "--target", dir, "--work-item", "OTHER", "--apply", "--json"], dir, home);
  assert.equal(workItem.status, 1);
  assert.match(workItem.stderr, /does not match authorized task/);
  assert.equal(readFileSync(guardPath, "utf8"), configBefore);
  assert.equal(readFileSync(authPath, "utf8"), authBefore);
  assertUnchanged("refused work item");

  const spec = cli(["connect", "apply", "--target", dir, "--spec", "README.md", "--apply", "--json"], dir, home);
  assert.equal(spec.status, 1);
  assert.match(spec.stderr, /does not match authorized Spec/);
  assertUnchanged("refused Spec");

  const flags = cli(["connect", "apply", "--target", dir, "--expires", "2099-12-31", "--apply", "--json"], dir, home);
  assert.equal(flags.status, 1);
  assert.match(flags.stderr, /only valid with `connect authorize`/);
  assert.equal(readFileSync(authPath, "utf8"), authBefore);
  assertUnchanged("rejected authorization flags");
})));

test("a configured protected-path list survives a flagless refresh", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir, "--protect-path", "custom/**"], dir, home).status, 0);
  assert.equal(cli([...AUTHORIZE_ARGS, "--target", dir], dir, home).status, 0);
  assert.deepEqual(readHomeJson(dir, "guard-config.json").protectedPaths, ["custom/**"]);
  assert.equal(cli(["connect", "apply", "--target", dir, "--apply", "--json"], dir, home).status, 0);
  assert.deepEqual(readHomeJson(dir, "guard-config.json").protectedPaths, ["custom/**"]);
})));

test("a corrupt guard config is never silently overwritten", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  const guardPath = join(homeOf(dir), "guard-config.json");
  writeFileSync(guardPath, "{ not json\n");
  const apply = cli(["connect", "apply", "--target", dir, "--apply", "--json"], dir, home);
  assert.equal(apply.status, 1);
  assert.match(apply.stderr, /unreadable/);
  assert.equal(readFileSync(guardPath, "utf8"), "{ not json\n");
  const doctor = JSON.parse(cli(["doctor", dir, "--json"], dir, home).stdout).harness;
  assert.equal(doctor.checks.find(c => c.id === "guard-config").status, "BLOCKED");
})));

test("connect update uses the same preserving path as apply", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  assert.equal(cli([...CONNECT_ARGS, "--target", dir], dir, home).status, 0);
  assert.equal(cli([...AUTHORIZE_ARGS, "--target", dir], dir, home).status, 0);
  const configBefore = readFileSync(join(homeOf(dir), "guard-config.json"), "utf8");
  const authBefore = readFileSync(join(homeOf(dir), "authorization.json"), "utf8");
  const update = cli(["connect", "update", "--target", dir, "--apply", "--json"], dir, home);
  assert.equal(update.status, 0, update.stderr);
  assert.equal(JSON.parse(update.stdout).status, "UNCHANGED");
  assert.equal(readFileSync(join(homeOf(dir), "guard-config.json"), "utf8"), configBefore);
  assert.equal(readFileSync(join(homeOf(dir), "authorization.json"), "utf8"), authBefore);
})));
