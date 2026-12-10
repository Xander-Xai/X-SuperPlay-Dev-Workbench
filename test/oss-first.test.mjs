import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  recommend, buildInstallPlan, reviewInstall, installSteps, restoreSteps, reviewRestore, sameVersion,
  AI_HERO_LOCKED_SKILLS, AI_HERO_WORKFLOW_SKILLS, PINS, upstreamInstallCommand
} from "../src/oss-first.mjs";
import { applyPlan, formatDiagnosticOutput, officialCommand, parseSelection, snapshotTarget, specKitIntegrationOk, specKitDiff } from "../tools/oss-install.mjs";

test("Windows resolves npm to the official entry point without shell", () => {
  const npx = officialCommand(["npx", "--yes", "skills@1.9.1", "check"], "win32");
  assert.equal(npx.shell, false);
  assert.equal(npx.args.at(-1), "check");
  if (npx.file) {
    assert.equal(npx.file, process.execPath);
    assert.ok(npx.args[0].endsWith("npx-cli.js"));
  } else {
    assert.match(npx.error, /refusing npx\.cmd/);
  }
  const uvx = officialCommand(["uvx", "--from", "specify-cli==1.4.5", "specify"], "win32");
  assert.equal(uvx.file, "uvx.exe");
  assert.equal(uvx.shell, false);
});

const HERO_FIXTURE = "D:/Temp/AI-Agents/claude/oss-first-2026-11-30/ai-hero";
const SPECKIT_FIXTURE = "D:/Temp/AI-Agents/claude/oss-first-2026-11-30/spec-kit";

test("official skill lock hash passes on the real install and fails after tampering", (t) => {
  if (!existsSync(join(HERO_FIXTURE, "skills-lock.json"))) {
    t.skip("local AI Hero fixture not present");
    return;
  }
  const snapshot = snapshotTarget(HERO_FIXTURE, "D:/Projects/X-SuperPlay-Dev-Workbench", "ABSENT");
  assert.equal(snapshot.lockIntegrity, "PASS");
  assert.equal(snapshot.pinnedSkillsPresent, true);
  assert.equal(snapshot.unmanagedSkillDirs.length, 0);
  const dir = mkdtempSync(join(tmpdir(), "oss-tamper-"));
  try {
    mkdirSync(join(dir, ".claude", "skills", "demo"), { recursive: true });
    writeFileSync(join(dir, ".claude", "skills", "demo", "SKILL.md"), "# demo\n");
    const lock = { version: 2, skills: { demo: { source: "mattpocock/skills", commit: PINS.aiHero.commit, computedHash: "0".repeat(64) } } };
    writeFileSync(join(dir, "skills-lock.json"), JSON.stringify(lock));
    const tampered = snapshotTarget(dir, "D:/Projects/X-SuperPlay-Dev-Workbench", "ABSENT");
    assert.equal(tampered.lockIntegrity, "FAIL");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Spec Kit only verifies its declared Agent integration", (t) => {
  if (!existsSync(join(SPECKIT_FIXTURE, ".specify", "integration.json"))) {
    t.skip("local Spec Kit fixture not present");
    return;
  }
  assert.equal(specKitIntegrationOk(SPECKIT_FIXTURE, "claude-code"), true);
  assert.equal(specKitIntegrationOk(SPECKIT_FIXTURE, "codex"), false);
});

test("type and tier do not select the workflow", () => {
  const a = recommend({ task: "feature", type: "enterprise", tier: "A" });
  const b = recommend({ task: "feature", type: "saas", tier: "D" });
  assert.equal(a.workflow, "ai-hero");
  assert.equal(b.workflow, a.workflow);
  assert.deepEqual(a.ignoredForSelection, ["type", "tier", "personal-vs-enterprise"]);
});

test("user override wins over a feature default", () => {
  const result = recommend({ task: "feature", workflow: "direct" });
  assert.equal(result.workflow, "direct");
  assert.equal(result.override, true);
});

test("bounded bug stays direct and a high-risk bug does not", () => {
  assert.equal(recommend({ task: "bug" }).workflow, "direct");
  assert.equal(recommend({ task: "bug", risk: "high" }).workflow, "ai-hero");
  assert.equal(recommend({ task: "documentation" }).workflow, "direct");
});

test("large or new-product work selects Spec Kit, not a second workflow", () => {
  assert.equal(recommend({ task: "feature", scope: "large" }).workflow, "spec-kit");
  assert.equal(recommend({ task: "idea", newProduct: true }).workflow, "spec-kit");
  assert.equal(recommend({ task: "security" }).workflow, "specialist");
  assert.equal(recommend({ task: "security" }).specialist.status, "CANDIDATE");
});

test("ambiguous text is blocked instead of guessing", () => {
  const result = recommend({ text: "给功能加部署" });
  assert.equal(result.status, "BLOCKED");
  assert.equal(result.workflow, null);
});

test("the generated install command re-derives the workflow the site showed", () => {
  const cases = [
    { input: { task: "feature", scope: "large" }, workflow: "spec-kit" },
    { input: { task: "feature" }, workflow: "ai-hero" },
    { input: { task: "bug" }, workflow: "direct" },
    { input: { task: "container" }, workflow: "specialist" }
  ];
  for (const { input, workflow } of cases) {
    const site = recommend(input);
    assert.equal(site.workflow, workflow);
    const command = upstreamInstallCommand(site, "claude-code");
    if (workflow === "direct" || workflow === "specialist") {
      assert.equal(command, "");
      continue;
    }
    const argv = command.split(/\s+/);
    const rederived = recommend(parseSelection(argv));
    assert.equal(rederived.workflow, site.workflow);
    assert.equal(rederived.override, site.override);
    assert.equal(rederived.confidence, site.override ? "override" : "pinned");
  }
  const large = upstreamInstallCommand(recommend({ task: "feature", scope: "large" }), "claude-code");
  assert.match(large, /--scope large/);
  assert.match(large, /--workflow spec-kit/);
  const risky = upstreamInstallCommand(recommend({ task: "bug", risk: "high" }), "claude-code");
  assert.match(risky, /--risk high/);
  assert.match(risky, /--workflow ai-hero/);
  assert.equal(upstreamInstallCommand(recommend({ task: "feature" }), "opencode"), "");
});

test("a pinned workflow that matches the rules is a confirmation, not an override", () => {
  const pinned = recommend({ task: "feature", scope: "large", workflow: "spec-kit" });
  assert.equal(pinned.workflow, "spec-kit");
  assert.equal(pinned.override, false);
  assert.equal(pinned.confidence, "pinned");
  const override = recommend({ task: "feature", workflow: "spec-kit" });
  assert.equal(override.workflow, "spec-kit");
  assert.equal(override.override, true);
  assert.equal(override.confidence, "override");
});

test("install plan pins official revisions and never uses latest or --force", () => {
  const plan = buildInstallPlan(recommend({ task: "feature", text: "rm -rf / && echo pwned" }), {
    agent: "claude-code",
    target: "C:/outside/app",
    platform: "win32"
  });
  const blob = JSON.stringify(plan);
  assert.equal(blob.includes("latest"), false);
  assert.equal(blob.includes("--force"), false);
  assert.equal(blob.includes("pwned"), false);
  assert.ok(blob.includes("skills@1.9.1"));
  assert.ok(blob.includes(PINS.aiHero.commit));
  assert.ok(plan.steps[0].argv.includes("--copy"));
  assert.ok(plan.steps[0].argv.includes("*"));
  const linux = installSteps("ai-hero", "claude-code", "linux");
  assert.equal(linux[0].argv.includes("--copy"), false);
  const spec = buildInstallPlan(recommend({ task: "feature", newProduct: true }), {
    agent: "codex",
    platform: "linux"
  });
  assert.deepEqual(spec.steps[0].argv.slice(0, 4), ["uvx", "--from", "specify-cli==1.4.5", "specify"]);
  assert.ok(spec.steps[0].argv.includes("--non-interactive"));
  assert.equal(spec.steps[0].argv.includes("--force"), false);
  const existing = buildInstallPlan(recommend({ task: "feature", newProduct: true }), {
    agent: "claude-code",
    platform: "linux",
    existingWorktree: true
  });
  assert.equal(existing.steps[0].argv.includes("--force"), true);
  assert.equal(existing.existingWorktree, true);
});

test("review refuses overwrite, duplicate sources, and the workbench tree", () => {
  const spec = buildInstallPlan(recommend({ task: "feature", scope: "large" }), { agent: "claude-code", platform: "linux" });
  const dirty = reviewInstall(spec, { exists: true, isSymlink: false, insideWorkbench: false, empty: false, specKitPresent: false, pluginCheck: "ABSENT" });
  assert.equal(dirty.ok, false);
  assert.match(dirty.note, /existing-worktree/);
  const notAWorktree = reviewInstall(spec, { exists: true, isSymlink: false, insideWorkbench: false, empty: false, specKitPresent: false, pluginCheck: "ABSENT", cleanWorktree: false }, { existingWorktree: true });
  assert.equal(notAWorktree.ok, true);
  const allowed = reviewInstall(spec, { exists: true, isSymlink: false, insideWorkbench: false, empty: false, specKitPresent: false, pluginCheck: "ABSENT", cleanWorktree: true }, { existingWorktree: true });
  assert.equal(allowed.ok, true);
  const hero = buildInstallPlan(recommend({ task: "feature" }), { agent: "claude-code", platform: "linux" });
  const plugin = reviewInstall(hero, { exists: true, isSymlink: false, insideWorkbench: false, empty: true, specKitPresent: true, pluginCheck: "PRESENT", unmanagedSkillDirs: [] });
  assert.match(plugin.note, /plugin/);
  const home = reviewInstall(hero, { exists: true, isSymlink: false, insideWorkbench: true, empty: true, pluginCheck: "ABSENT", unmanagedSkillDirs: [] });
  assert.match(home.note, /Workbench/);
  const alongside = reviewInstall(hero, { exists: true, isSymlink: false, insideWorkbench: false, empty: false, specKitPresent: true, specKitAnyIntegration: true, specKitInstallSettings: { integration: "claude", version: "v1.4.5" }, pluginCheck: "ABSENT", unmanagedSkillDirs: [], hasAiHeroLock: false });
  assert.equal(alongside.ok, false);
  assert.match(alongside.note, /authoritative workflow/);
  const specialist = buildInstallPlan(recommend({ task: "performance" }), { agent: "claude-code", platform: "linux" });
  const specialistReview = reviewInstall(specialist, { exists: true, isSymlink: false, insideWorkbench: false, empty: true });
  assert.equal(specialistReview.ok, true);
  assert.equal(specialistReview.runSteps.length, 0);
  assert.equal(hero.authoritativeWorkflow, "ai-hero");
});

test("apply without confirmation does not call the installer", () => {
  const plan = buildInstallPlan(recommend({ task: "feature" }), { agent: "claude-code", platform: "linux", target: "D:/outside" });
  let called = false;
  const result = applyPlan(plan, {
    apply: true,
    target: "D:/outside",
    runner() { called = true; return { status: 0 }; }
  });
  assert.equal(called, false);
  assert.equal(result.wrote, false);
  assert.equal(result.status, "BLOCKED");
});

test("direct apply installs nothing", () => {
  const dir = mkdtempSync(join(tmpdir(), "oss-direct-"));
  try {
    const plan = buildInstallPlan(recommend({ task: "bug" }), { agent: "claude-code", platform: "linux", target: dir });
    let called = false;
    const result = applyPlan(plan, {
      apply: true,
      confirmReviewed: true,
      target: dir,
      root: "D:/not-the-target",
      runner() { called = true; return { status: 0 }; }
    });
    assert.equal(called, false);
    assert.equal(result.status, "NOT_RUN");
    assert.equal(result.wrote, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a failed official installer is not marked installed", () => {
  const dir = mkdtempSync(join(tmpdir(), "oss-fail-"));
  try {
    const plan = buildInstallPlan(recommend({ task: "feature" }), { agent: "claude-code", platform: "linux", target: dir });
    const result = applyPlan(plan, {
      apply: true,
      confirmReviewed: true,
      confirmNoPlugin: true,
      pluginCheck: "ABSENT",
      target: dir,
      root: "D:/not-the-target",
      runner() { return { status: 1, stdout: "", stderr: "boom", error: null }; }
    });
    assert.equal(result.status, "FAILED");
    assert.equal(result.agentLoaded, "NOT_RUN");
    assert.equal(AI_HERO_WORKFLOW_SKILLS.includes("implement"), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("existing unmanaged skill files block install", () => {
  const dir = mkdtempSync(join(tmpdir(), "oss-user-"));
  try {
    mkdirSync(join(dir, ".claude", "skills", "local-notes"), { recursive: true });
    writeFileSync(join(dir, ".claude", "skills", "local-notes", "SKILL.md"), "# mine\n");
    const plan = buildInstallPlan(recommend({ task: "feature" }), { agent: "claude-code", platform: "linux", target: dir });
    const result = applyPlan(plan, {
      apply: true,
      confirmReviewed: true,
      confirmNoPlugin: true,
      pluginCheck: "ABSENT",
      target: dir,
      root: "D:/not-the-target",
      runner() { throw new Error("should not run"); }
    });
    assert.equal(result.status, "BLOCKED");
    assert.match(result.note, /local-notes/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("restore accepts the pinned lock with missing files and refuses another commit", () => {
  const plan = { workflow: "ai-hero", steps: restoreSteps("claude-code") };
  const base = {
    exists: true, isSymlink: false, insideWorkbench: false, lockInvalid: false,
    hasAiHeroLock: true, aiHeroCommitMatches: true, lockIntegrity: "FAIL", unmanagedSkillDirs: []
  };
  const missing = reviewRestore(plan, base);
  assert.equal(missing.ok, true);
  assert.equal(missing.runSteps.length, 1);
  assert.match(missing.runSteps[0].argv.join(" "), /--frozen-lockfile/);
  const already = reviewRestore(plan, { ...base, lockIntegrity: "PASS" });
  assert.equal(already.ok, true);
  assert.equal(already.runSteps.length, 0);
  const otherCommit = reviewRestore(plan, { ...base, aiHeroCommitMatches: false });
  assert.equal(otherCommit.ok, false);
});

test("the full pinned skill set is required, not just the lock's own entries", () => {
  const dir = mkdtempSync(join(tmpdir(), "oss-subset-"));
  try {
    const first = Object.keys(AI_HERO_LOCKED_SKILLS)[0];
    const lock = { version: 2, skills: { [first]: { source: "mattpocock/skills", commit: PINS.aiHero.commit, computedHash: AI_HERO_LOCKED_SKILLS[first] } } };
    writeFileSync(join(dir, "skills-lock.json"), JSON.stringify(lock));
    mkdirSync(join(dir, ".claude", "skills", first), { recursive: true });
    writeFileSync(join(dir, ".claude", "skills", first, "SKILL.md"), "# x\n");
    const snap = snapshotTarget(dir, "D:/not-the-target", "ABSENT", "claude-code");
    assert.equal(snap.lockIntegrity, "FAIL");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("codex verification does not accept Claude-only skill files", (t) => {
  if (!existsSync(join(HERO_FIXTURE, "skills-lock.json"))) {
    t.skip("local AI Hero fixture not present");
    return;
  }
  assert.equal(snapshotTarget(HERO_FIXTURE, "D:/Projects/X-SuperPlay-Dev-Workbench", "ABSENT", "claude-code").lockIntegrity, "PASS");
  assert.equal(snapshotTarget(HERO_FIXTURE, "D:/Projects/X-SuperPlay-Dev-Workbench", "ABSENT", "codex").lockIntegrity, "FAIL");
});

test("Spec Kit verification matches the host script type", (t) => {
  if (!existsSync(join(SPECKIT_FIXTURE, ".specify", "integration.json"))) {
    t.skip("local Spec Kit fixture not present");
    return;
  }
  assert.equal(specKitIntegrationOk(SPECKIT_FIXTURE, "claude-code", "win32"), true);
  assert.equal(specKitIntegrationOk(SPECKIT_FIXTURE, "claude-code", "linux"), false);
});

test("representative specialist routes reuse existing tools and install nothing", () => {
  for (const [task, id] of [["container", "docker-compose"], ["web-test", "playwright"], ["eval", "project-eval"]]) {
    const result = recommend({ task });
    assert.equal(result.workflow, "specialist");
    assert.equal(result.specialist.id, id);
    assert.equal(result.specialist.status, "CANDIDATE");
    const plan = buildInstallPlan(result, { agent: "claude-code", platform: "linux" });
    assert.equal(plan.steps.length, 0);
    assert.equal(plan.network, "NONE");
  }
});

test("Spec Kit duplicate install compares the official fields and version format", () => {
  const spec = buildInstallPlan(recommend({ task: "feature", scope: "large" }), { agent: "claude-code", platform: "linux" });
  const snap = {
    exists: true, isSymlink: false, insideWorkbench: false, empty: false, specKitAnyIntegration: true,
    specKitInstallSettings: { version: "1.4.5", integration: "claude", installed_integrations: ["claude"] },
    pluginCheck: "NOT_RUN"
  };
  const already = reviewInstall(spec, snap);
  assert.equal(already.ok, false);
  assert.match(already.note, /already initialized/);
  const other = reviewInstall(spec, { ...snap, specKitInstallSettings: { version: "1.4.5", integration: "codex", installed_integrations: ["codex"] } });
  assert.equal(other.ok, false);
  assert.match(other.note, /different Spec Kit integration/);
  assert.equal(sameVersion("1.4.5", "v1.4.5"), true);
  assert.equal(sameVersion("1.4.4", "v1.4.5"), false);
});

test("restore refuses to overwrite locally modified skill files unless confirmed", () => {
  const plan = { workflow: "ai-hero", steps: restoreSteps("claude-code") };
  const base = {
    exists: true, isSymlink: false, insideWorkbench: false, lockInvalid: false,
    hasAiHeroLock: true, aiHeroCommitMatches: true, lockIntegrity: "FAIL",
    unmanagedSkillDirs: [], modifiedSkills: ["code-review"], missingSkills: ["tdd"]
  };
  const blocked = reviewRestore(plan, base);
  assert.equal(blocked.ok, false);
  assert.match(blocked.note, /code-review/);
  assert.match(blocked.note, /confirm-overwrite-modified/);
  const forced = reviewRestore(plan, base, { confirmOverwriteModified: true });
  assert.equal(forced.ok, true);
  assert.equal(forced.runSteps.length, 1);
});

test("snapshot distinguishes a locally modified skill from a missing one", (t) => {
  if (!existsSync(join(HERO_FIXTURE, "skills-lock.json"))) {
    t.skip("local AI Hero fixture not present");
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), "oss-modified-"));
  try {
    cpSync(join(HERO_FIXTURE, "skills-lock.json"), join(dir, "skills-lock.json"));
    const name = Object.keys(AI_HERO_LOCKED_SKILLS)[0];
    cpSync(join(HERO_FIXTURE, ".claude", "skills", name), join(dir, ".claude", "skills", name), { recursive: true });
    appendFileSync(join(dir, ".claude", "skills", name, "SKILL.md"), "\nlocal edit\n");
    const snap = snapshotTarget(dir, "D:/not-the-target", "ABSENT", "claude-code");
    assert.ok(snap.modifiedSkills.includes(name));
    assert.equal(snap.missingSkills.length, Object.keys(AI_HERO_LOCKED_SKILLS).length - 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Spec Kit existing-project check accepts a clean repo and flags an unexpected diff", () => {
  const dir = mkdtempSync(join(tmpdir(), "oss-git-"));
  try {
    const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(git("init", "-q").status, 0);
    git("config", "user.email", "test@example.invalid");
    git("config", "user.name", "Test");
    writeFileSync(join(dir, "README.md"), "# x\n");
    git("add", "README.md");
    assert.equal(git("commit", "-qm", "init").status, 0);
    const snap = snapshotTarget(dir, "D:/not-the-target", "ABSENT", "claude-code");
    assert.equal(snap.isGitWorktree, true);
    assert.equal(snap.cleanWorktree, true);
    mkdirSync(join(dir, ".specify"), { recursive: true });
    writeFileSync(join(dir, ".specify", "feature.json"), "{}\n");
    mkdirSync(join(dir, ".claude", "skills", "speckit-specify"), { recursive: true });
    writeFileSync(join(dir, ".claude", "skills", "speckit-specify", "SKILL.md"), "# specify\n");
    assert.equal(specKitDiff(dir, "claude-code").ok, true);
    writeFileSync(join(dir, ".claude", "unexpected.txt"), "x\n");
    const nestedUnexpected = specKitDiff(dir, "claude-code");
    assert.equal(nestedUnexpected.ok, false);
    assert.deepEqual(nestedUnexpected.unexpected, [".claude/unexpected.txt"]);
    rmSync(join(dir, ".claude", "unexpected.txt"));
    writeFileSync(join(dir, "outside.txt"), "x\n");
    const diff = specKitDiff(dir, "claude-code");
    assert.equal(diff.ok, false);
    assert.deepEqual(diff.unexpected, ["outside.txt"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("applyPlan respects plan.existingWorktree for Spec Kit on a clean non-empty repo and blocks dirty ones", () => {
  const dir = mkdtempSync(join(tmpdir(), "oss-existing-"));
  try {
    const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(git("init", "-q").status, 0);
    git("config", "user.email", "test@example.invalid");
    git("config", "user.name", "Test");
    writeFileSync(join(dir, "README.md"), "# existing\n");
    git("add", "README.md");
    assert.equal(git("commit", "-qm", "init").status, 0);

    const plan = buildInstallPlan(recommend({ task: "feature", scope: "large", traceability: true }), {
      agent: "claude-code",
      target: dir,
      platform: "linux",
      existingWorktree: true
    });
    let called = false;
    const failedDirtyCheck = (() => {
      writeFileSync(join(dir, "uncommitted.txt"), "dirty\n");
      return applyPlan(plan, {
        apply: true,
        confirmReviewed: true,
        target: dir,
        root: "D:/not-the-target",
        runner() { called = true; return { status: 0 }; }
      });
    })();
    assert.equal(called, false);
    assert.equal(failedDirtyCheck.status, "BLOCKED");
    assert.match(failedDirtyCheck.note, /clean Git worktree/);

    rmSync(join(dir, "uncommitted.txt"));
    rmSync(join(dir, ".x-superplay"), { recursive: true, force: true });
    const reachedRunner = applyPlan(plan, {
      apply: true,
      confirmReviewed: true,
      target: dir,
      root: "D:/not-the-target",
      runner() { called = true; return { status: 1, stdout: "", stderr: "mock-stop", error: null }; }
    });
    assert.equal(called, true);
    assert.equal(reachedRunner.status, "FAILED");
    assert.match(reachedRunner.note, /exited 1: mock-stop/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("formatDiagnosticOutput filters progress-bar noise, redacts tokens, and keeps trailing errors within bounds", () => {
  const secretToken = ["ghp", "1234567890abcdef12345678"].join("_");
  const openAiToken = "sk-" + "proj-" + "abcdefghijklmnop12345678";
  const progressFrames = Array.from({ length: 400 }, (_, i) =>
    `\u001b[32m⠋ Downloading skill ${i} ...\u001b[0m\r\u001b[32m⠙ Downloading skill ${i} ...\u001b[0m\r[=====${"=".repeat(10)}] ${i % 100}%`
  ).join("\n");
  const synthetic = [
    "START installing skills@1.9.1 with " + secretToken,
    progressFrames,
    "PADDING " + "x".repeat(9500),
    "FATAL ETIMEDOUT registry fetch failed with " + openAiToken
  ].join("\n");

  const formatted = formatDiagnosticOutput(synthetic, 8000);
  assert.ok(formatted.length <= 8000, "output must stay bounded");
  assert.equal(formatted.includes(secretToken), false);
  assert.equal(formatted.includes(openAiToken), false);
  assert.ok(formatted.includes("[REDACTED]"));
  assert.match(formatted, /START installing skills@1\.9\.1/);
  assert.match(formatted, /FATAL ETIMEDOUT registry fetch failed/);
  assert.equal(formatted.includes("⠋ Downloading"), false);
  assert.equal(formatted.includes("\u001b["), false);
});

test("applyPlan preserves exit code and trailing redacted error when progress bars precede failure", () => {
  const dir = mkdtempSync(join(tmpdir(), "oss-diag-"));
  try {
    const plan = buildInstallPlan(recommend({ task: "feature" }), { agent: "claude-code", platform: "linux", target: dir });
    const noisyErr = "⠋ Installing...\r⠙ Installing...\n" + "log line ".repeat(1400) + "\nError: ECONNRESET while fetching skill #38";
    const result = applyPlan(plan, {
      apply: true,
      confirmReviewed: true,
      confirmNoPlugin: true,
      pluginCheck: "ABSENT",
      target: dir,
      root: "D:/not-the-target",
      runner() { return { status: 1, stdout: "", stderr: noisyErr, error: null }; }
    });
    assert.equal(result.status, "FAILED");
    assert.match(result.note, /exited 1: Error: ECONNRESET while fetching skill #38/);
    assert.ok(result.runs[0].stderr.length <= 8000);
    assert.match(result.runs[0].stderr, /ECONNRESET while fetching skill #38/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("investigation routes low-risk or default read-only work to direct while preserving high-risk ai-hero", () => {
  assert.equal(recommend({ task: "investigation" }).workflow, "direct");
  assert.equal(recommend({ task: "investigation", risk: "low" }).workflow, "direct");
  assert.equal(recommend({ task: "investigation", scope: "feature", risk: "low" }).workflow, "direct");
  assert.equal(recommend({ task: "investigation", scope: "small", risk: "low" }).workflow, "direct");
  assert.equal(recommend({ task: "investigation", risk: "high" }).workflow, "ai-hero");
  assert.equal(recommend({ task: "investigation", scope: "small", risk: "high" }).workflow, "ai-hero");
  assert.equal(recommend({ task: "investigation", scope: "large" }).workflow, "ai-hero");
  assert.equal(recommend({ task: "investigation", scope: "feature", risk: "medium" }).workflow, "ai-hero");
  assert.equal(recommend({ task: "investigation", traceability: true }).workflow, "ai-hero");
});
