import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(ROOT, "bin", "xander.mjs");
const CORE = join(ROOT, "tools", "xander.mjs");

const runBin = (args, cwd = ROOT) => spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: "utf8" });
const runCore = (args, cwd = ROOT) => spawnSync(process.execPath, [CORE, ...args], { cwd, encoding: "utf8" });

function withTemp(fn, prefix = "workbench-xander-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  try { return fn(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

test("bin/xander.mjs uses LF line endings, shebang, package.json stays private, and legacy xeng entrypoints are retired", () => {
  const raw = readFileSync(BIN, "utf8");
  assert.ok(raw.startsWith("#!/usr/bin/env node\n"), "must start with node shebang + LF");
  assert.equal(raw.includes("\r\n"), false, "bin/xander.mjs must not contain CRLF");

  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  assert.equal(pkg.private, true);
  assert.equal(pkg.bin.xander, "./bin/xander.mjs");
  assert.equal(Object.hasOwn(pkg.bin, "xeng"), false);
  assert.equal(pkg.scripts.xander, "node bin/xander.mjs");
  assert.equal(Object.hasOwn(pkg.scripts, "xeng"), false);
  assert.equal(existsSync(join(ROOT, "tools", "xeng.mjs")), false);
  assert.equal(existsSync(CORE), true);
});

test("bin/xander.mjs and tools/xander.mjs produce identical output and exit codes", () => {
  const cases = [
    ["--help"],
    ["version"],
    ["recommend", "--task", "feature", "--json"],
    ["recommend", "--task", "refactor", "--scope", "large", "--json"],
    ["recommend", "--task", "refactor", "--scope", "small", "--risk", "low", "--json"],
    ["upstream", "plan", "--task", "feature", "--target", "../demo", "--agent", "claude-code", "--json"],
    ["audit", ".", "--json"],
    ["maturity", ".", "--json"],
    ["unknown-command"],
    ["recommend", "--scope", "invalid"]
  ];
  for (const args of cases) {
    const a = runBin(args);
    const b = runCore(args);
    assert.equal(a.status, b.status, "exit status mismatch for " + args.join(" "));
    assert.equal(a.stdout, b.stdout, "stdout mismatch for " + args.join(" "));
    assert.equal(a.stderr, b.stderr, "stderr mismatch for " + args.join(" "));
  }
});

test("bin/xander.mjs works from an external directory with spaces and resolves relative/absolute targets", () => withTemp(dir => {
  const spacedDir = join(dir, "my space project");
  mkdirSync(join(spacedDir, ".scratch", "feat-1", "issues"), { recursive: true });
  writeFileSync(join(spacedDir, ".scratch", "feat-1", "spec.md"), "# Demo Feature\n\n**Status:** active\n");
  writeFileSync(join(spacedDir, ".scratch", "feat-1", "issues", "01-task.md"), "# 01: Init\n\n**Blocked by:** None\n\n- [ ] do work\n");

  const init = runBin(["init", ".", "--profile", "cli", "--tier", "B", "--dry-run"], spacedDir);
  assert.equal(init.status, 0, init.stderr);
  assert.match(init.stdout, /dry-run complete/);

  const auditRel = runBin(["audit", ".", "--json"], spacedDir);
  const auditAbs = runBin(["audit", spacedDir, "--json"], dir);
  assert.equal(auditRel.status, auditAbs.status);
  assert.deepEqual(JSON.parse(auditRel.stdout), JSON.parse(auditAbs.stdout));

  const doc = runBin(["doctor", "."], spacedDir);
  assert.equal(doc.status, 0, doc.stdout + doc.stderr);

  const mat = runBin(["maturity", ".", "--json"], spacedDir);
  assert.equal(mat.status, 0, mat.stderr);
  assert.equal(JSON.parse(mat.stdout).status, "MATURITY_ASSESSED_FROM_AUDIT");

  const plan = runBin(["upstream", "plan", "--task", "feature", "--target", spacedDir, "--agent", "codex", "--json"], dir);
  assert.equal(plan.status, 0, plan.stderr);
  const planObj = JSON.parse(plan.stdout);
  assert.equal(planObj.kind, "UPSTREAM_INSTALL_PLAN");
  assert.equal(planObj.target, spacedDir);

  const st = runBin(["status", "--target", ".", "--json"], spacedDir);
  assert.equal(st.status, 0, st.stderr);
  const statusObj = JSON.parse(st.stdout);
  assert.equal(statusObj.workflows[0].workflow, "ai-hero");
  assert.equal(statusObj.workflows[0].goal, "Demo Feature");

  const method = runBin(["method", "overview", "--json"], spacedDir);
  assert.equal(method.status, 0, method.stderr);
  assert.equal(JSON.parse(method.stdout).id, "overview");
}));

test("bin/xander.mjs and tools/xander.mjs execute cleanly through a symlink or junction", (t) => withTemp(dir => {
  const linkDir = join(dir, "linked-workbench");
  try {
    symlinkSync(ROOT, linkDir, process.platform === "win32" ? "junction" : "dir");
  } catch (e) {
    t.skip("symlink/junction unavailable: " + e.code);
    return;
  }
  const viaBin = spawnSync(process.execPath, [join(linkDir, "bin", "xander.mjs"), "version"], { cwd: dir, encoding: "utf8" });
  assert.equal(viaBin.status, 0, viaBin.stderr);
  assert.match(viaBin.stdout, /x-superplay-dev-workbench 0\.7\.1/);

  const viaCore = spawnSync(process.execPath, [join(linkDir, "tools", "xander.mjs"), "version"], { cwd: dir, encoding: "utf8" });
  assert.equal(viaCore.status, 0, viaCore.stderr);
  assert.equal(viaCore.stdout, viaBin.stdout);
}));

test("frontend, exports, and handoff consistently use xander CLI without legacy xeng references", async () => {
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  assert.match(html, /xander recommend/);
  assert.match(html, /npm link/);
  assert.match(html, /tools\/xander\.mjs/);
  assert.doesNotMatch(html, /tools\/xeng\.mjs|npm run xeng/);

  const appJs = readFileSync(join(ROOT, "src", "app.mjs"), "utf8");
  assert.match(appJs, /xander playbook /);
  assert.match(appJs, /xander status/);
  assert.match(appJs, /xander maturity/);
  assert.doesNotMatch(appJs, /tools\/xeng\.mjs|xengDryRun/);

  const engineMod = await import("../src/engine.mjs");
  assert.equal("xengDryRun" in engineMod, false);
  const { assemble, toManifest, toMarkdown } = engineMod;
  const { stageHandoff } = await import("../src/handoff.mjs");
  const plan = assemble({ type: "saas", name: "Demo", description: "check cli" });
  const manifest = toManifest(plan);
  assert.match(manifest.commands.init, /^xander init /);
  assert.match(manifest.commands.installWorkflow, /^xander upstream install /);
  const md = toMarkdown(plan);
  assert.match(md, /~~~bash\nxander init /);
  assert.doesNotMatch(md, /tools\/xeng\.mjs/);
  const handoff = stageHandoff(plan, "specification");
  assert.match(handoff, /xander status --target <dir>/);
  assert.doesNotMatch(handoff, /tools\/xeng\.mjs/);
});

