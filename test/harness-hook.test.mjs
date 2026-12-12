import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(ROOT, "bin", "xander.mjs");
const HOOK = join(ROOT, "tools", "harness-hook.mjs");

function withTemp(fn, prefix = "workbench-hook-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  try { return fn(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

function gitIn(dir, ...args) {
  return spawnSync("git", ["-C", dir, ...args], { encoding: "utf8", windowsHide: true });
}

function initRepo(dir) {
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "SPEC.md"), "# Fixture spec\n");
  writeFileSync(join(dir, "src", "app.mjs"), "export const value = 1;\n");
  writeFileSync(join(dir, "README.md"), "# Fixture\n");
  gitIn(dir, "init", "-q");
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

function connect(dir, home, authorize = true) {
  const apply = cli(["connect", "apply", "--target", dir, "--host", "claude-code", "--type", "saas",
    "--task", "feature", "--tier", "B", "--mode", "existing", "--workflow", "direct",
    "--requirement", "approved", "--requirement-ref", "REQ-1", "--work-item", "WBH-TEST",
    "--spec", "SPEC.md", "--apply", "--json"], dir, home);
  assert.equal(apply.status, 0, apply.stderr);
  if (!authorize) return;
  const auth = cli(["connect", "authorize", "--target", dir, "--host", "claude-code",
    "--work-item", "WBH-TEST", "--requirement-ref", "REQ-1", "--spec", "SPEC.md",
    "--allow-path", "src/**", "--expires", "2099-12-31", "--approval-ref", "ISSUE-65", "--apply", "--json"], dir, home);
  assert.equal(auth.status, 0, auth.stderr);
}

function hookPayload(dir, payload) {
  const file = join(dir, ".hook-payload.json");
  writeFileSync(file, JSON.stringify(payload));
  return file;
}

function runHook(dir, home, payload, { explain = true, event = "PreToolUse" } = {}) {
  const input = hookPayload(dir, payload);
  return spawnSync(process.execPath, [HOOK, "--target", dir, "--event", event, "--input", input,
    ...(explain ? ["--explain"] : [])], {
    encoding: "utf8", windowsHide: true, env: { ...process.env, XANDER_HOME: home }
  });
}

test("hook allows an in-scope write and blocks an out-of-scope write", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  connect(dir, home);
  const allowed = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s1", transcript_path: join(dir, "transcript.jsonl"),
    cwd: dir, tool_name: "Write", tool_input: { file_path: join(dir, "src", "new.mjs") }
  });
  assert.equal(allowed.status, 0, allowed.stdout + allowed.stderr);
  assert.equal(JSON.parse(allowed.stdout).decision, "ALLOW");

  const blocked = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s1", cwd: dir,
    tool_name: "Write", tool_input: { file_path: join(dir, "README.md") }
  }, { explain: false });
  assert.equal(blocked.status, 2, blocked.stdout + blocked.stderr);
  assert.match(blocked.stderr, /XANDER GUARD DENY/);

  const auditDir = join(JSON.parse(readFileSync(join(dir, ".xander", "harness", "connect.json"), "utf8")).home, "audit");
  assert.ok(existsSync(join(auditDir, "audit.jsonl")));
  const lines = readFileSync(join(auditDir, "audit.jsonl"), "utf8").trim().split("\n").map(JSON.parse);
  assert.ok(lines.some(l => l.decision === "ALLOW") && lines.some(l => l.decision === "DENY"));
})));

test("hook blocks an out-of-scope write before any Owner authorization exists", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  connect(dir, home, false);
  const r = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s2", cwd: dir,
    tool_name: "Edit", tool_input: { file_path: join(dir, "src", "app.mjs") }
  });
  assert.equal(r.status, 10, r.stdout + r.stderr);
  assert.ok(JSON.parse(r.stdout).reasonCodes.includes("AUTHORIZATION_MISSING"));
})));

test("hook escalates remote shell commands and allows a local test command", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  connect(dir, home);
  const push = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s3", cwd: dir,
    tool_name: "Bash", tool_input: { command: "git push origin main" }
  });
  assert.equal(push.status, 20, push.stdout + push.stderr);
  assert.equal(JSON.parse(push.stdout).decision, "REQUIRE_OWNER_DECISION");

  const testCmd = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s3", cwd: dir,
    tool_name: "Bash", tool_input: { command: "npm test" }
  });
  assert.equal(testCmd.status, 0, testCmd.stdout + testCmd.stderr);
})));

test("SessionStart emits the restored task context", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  connect(dir, home);
  const r = runHook(dir, home, {
    hook_event_name: "SessionStart", session_id: "s4", cwd: dir, transcript_path: null
  }, { event: "SessionStart", explain: false });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const out = JSON.parse(r.stdout);
  const context = out.hookSpecificOutput.additionalContext;
  assert.match(context, /Xander harness connected/);
  assert.match(context, /restored/);
  assert.match(context, /WBH-TEST/);
  const sessionsDir = join(JSON.parse(readFileSync(join(dir, ".xander", "harness", "connect.json"), "utf8")).home, "sessions");
  assert.ok(readdirSync(sessionsDir).some(f => f.endsWith(".jsonl")));
})));

test("ConfigChange blocks a reload that removed the harness hooks", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  connect(dir, home);
  const settingsPath = join(dir, ".claude", "settings.json");
  const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  delete settings.hooks.PreToolUse;
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
  const r = runHook(dir, home, { hook_event_name: "ConfigChange", source: "project_settings", cwd: dir }, { event: "ConfigChange", explain: false });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /HOOK_CONFIG_TAMPERED/);
})));

test("ConfigChange blocks an altered command or a disabled fail-closed hook", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  connect(dir, home);
  const settingsPath = join(dir, ".claude", "settings.json");
  const original = readFileSync(settingsPath, "utf8");

  const retargeted = JSON.parse(original);
  for (const group of retargeted.hooks.PreToolUse) {
    for (const hook of group.hooks) hook.command = hook.command.replace(/--target "[^"]+"/, "--target \"" + join(dir, "elsewhere") + "\"");
  }
  writeFileSync(settingsPath, JSON.stringify(retargeted, null, 2) + "\n");
  const altered = runHook(dir, home, { hook_event_name: "ConfigChange", source: "local_settings", cwd: dir }, { event: "ConfigChange", explain: false });
  assert.equal(altered.status, 2, altered.stdout + altered.stderr);
  assert.match(altered.stderr, /no longer matches the installed guard/);

  const notFailClosed = JSON.parse(original);
  for (const group of notFailClosed.hooks.PreToolUse) {
    for (const hook of group.hooks) delete hook.onFailure;
  }
  writeFileSync(settingsPath, JSON.stringify(notFailClosed, null, 2) + "\n");
  const failOpen = runHook(dir, home, { hook_event_name: "ConfigChange", source: "project_settings", cwd: dir }, { event: "ConfigChange", explain: false });
  assert.equal(failOpen.status, 2, failOpen.stdout + failOpen.stderr);
  assert.match(failOpen.stderr, /no longer fails closed/);

  writeFileSync(settingsPath, original);
  const restored = runHook(dir, home, { hook_event_name: "ConfigChange", source: "project_settings", cwd: dir }, { event: "ConfigChange", explain: false });
  assert.equal(restored.status, 0, restored.stdout + restored.stderr);
})));

test("hook maps shell redirection to the write scope", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  connect(dir, home);
  const outside = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s6", cwd: dir,
    tool_name: "Bash", tool_input: { command: "echo blocked > OUT-OF-SCOPE.md" }
  });
  assert.equal(outside.status, 10, outside.stdout + outside.stderr);
  assert.ok(JSON.parse(outside.stdout).reasonCodes.includes("AUTHORIZATION_SCOPE_MISMATCH"));

  const inside = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s6", cwd: dir,
    tool_name: "Bash", tool_input: { command: "echo ok > src/from-shell.txt" }
  });
  assert.equal(inside.status, 0, inside.stdout + inside.stderr);

  const nodeWrite = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s6", cwd: dir,
    tool_name: "Bash", tool_input: { command: "node -e \"require('fs').writeFileSync('OUT-OF-SCOPE.md','x')\"" }
  });
  assert.equal(nodeWrite.status, 10, nodeWrite.stdout + nodeWrite.stderr);
})));

test("an absolute shell target outside the project is denied, not treated as a plain command", () => withTemp(home => withTemp(dir => withTemp(outsideDir => {
  initRepo(dir);
  connect(dir, home);
  const target = join(outsideDir, "escape.txt").replace(/\\/g, "/");
  const r = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s6b", cwd: dir,
    tool_name: "Bash", tool_input: { command: "echo x > \"" + target + "\"" }
  });
  assert.equal(r.status, 10, r.stdout + r.stderr);
  assert.ok(JSON.parse(r.stdout).reasonCodes.includes("AUTHORIZATION_SCOPE_MISMATCH"), r.stdout);
}))));

test("a junction inside the scope that points outside is denied", () => withTemp(home => withTemp(dir => withTemp(outsideDir => {
  initRepo(dir);
  connect(dir, home);
  const link = join(dir, "src", "linked-out");
  try {
    symlinkSync(outsideDir, link, process.platform === "win32" ? "junction" : "dir");
  } catch {
    return; // environment cannot create links; capability stays NOT_RUN here
  }
  const r = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s6c", cwd: dir,
    tool_name: "Write", tool_input: { file_path: join(link, "escape.txt") }
  });
  assert.equal(r.status, 10, r.stdout + r.stderr);
  assert.ok(JSON.parse(r.stdout).reasonCodes.includes("AUTHORIZATION_SCOPE_MISMATCH"), r.stdout);
}))));

test("unparseable hook input and malformed write input fail closed", () => withTemp(home => withTemp(dir => {
  initRepo(dir);
  connect(dir, home);
  const bad = join(dir, ".bad.json");
  writeFileSync(bad, "not json");
  const r = spawnSync(process.execPath, [HOOK, "--target", dir, "--event", "PreToolUse", "--input", bad], {
    encoding: "utf8", windowsHide: true, env: { ...process.env, XANDER_HOME: home }
  });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /failing closed/);

  const noPath = runHook(dir, home, {
    hook_event_name: "PreToolUse", session_id: "s5", cwd: dir, tool_name: "Write", tool_input: {}
  }, { explain: false });
  assert.equal(noPath.status, 2);
  assert.match(noPath.stderr, /INVALID_HOOK_INPUT/);
})));
