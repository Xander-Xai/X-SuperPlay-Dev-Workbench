#!/usr/bin/env node
// Local official-installer adapter. The public site never imports this file.
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { AI_HERO_LOCKED_SKILLS, AGENTS, PINS, buildInstallPlan, checkSteps, lockEntries, recommend, restoreSteps, reviewInstall, reviewRestore, sameVersion, specifyScript } from "../src/oss-first.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function redactSecrets(text) {
  return String(text ?? "")
    .replace(/github_pat_[A-Za-z0-9_]+/g, "[REDACTED]")
    .replace(/\bgh[pousr]_[A-Za-z0-9_]{16,}/g, "[REDACTED]")
    .replace(/(^|[^A-Za-z0-9])sk-(?:proj-)?[A-Za-z0-9_-]{20,}/g, "$1[REDACTED]")
    .replace(/(\bBearer\s+)[A-Za-z0-9._~+/-]{16,}=*/gi, "$1[REDACTED]")
    .replace(/(\b[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:)[^/\s@]+@/gi, "$1[REDACTED]@");
}

function stripProgressNoise(text) {
  const noAnsi = String(text ?? "")
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, "")
    .replace(/[\u001b\u009b]\[[0-9;?]*[ -/]*[@-~]/g, "");
  const lines = [];
  for (const rawLine of noAnsi.replace(/\r\n/g, "\n").split("\n")) {
    const line = rawLine.includes("\r")
      ? rawLine.split("\r").filter(part => part.trim()).at(-1) ?? ""
      : rawLine;
    if (/^\s*(?:[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏⣾⣽⣻⢿⡿⣟⣯⣷|\\/*•●○◐◓◑◒]+\s*|\[?[=#▓▒░█.\-]{4,}\]?\s*\d{1,3}%?\s*)$/.test(line)) {
      continue;
    }
    lines.push(line);
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function formatDiagnosticOutput(text, maxChars = 8000) {
  const cleaned = stripProgressNoise(redactSecrets(text));
  if (cleaned.length <= maxChars) return cleaned;
  const headChars = Math.max(0, Math.floor(maxChars * 0.25));
  const markerTemplate = `\n... [truncated ${cleaned.length} chars total] ...\n`;
  const tailChars = Math.max(0, maxChars - headChars - markerTemplate.length);
  const head = headChars > 0 ? cleaned.slice(0, headChars).trimEnd() : "";
  const tail = tailChars > 0 ? cleaned.slice(-tailChars).trimStart() : "";
  const omitted = Math.max(0, cleaned.length - head.length - tail.length);
  const marker = `\n... [truncated ${omitted} chars] ...\n`;
  return (head + marker + tail).slice(0, maxChars);
}

function redact(text) {
  return formatDiagnosticOutput(text, 8000);
}

function normalizeRun(rawRun) {
  return {
    status: rawRun?.status ?? 1,
    error: rawRun?.error ?? null,
    stdout: redact(rawRun?.stdout),
    stderr: redact(rawRun?.stderr)
  };
}

function diagnosticTailLine(run) {
  const combined = [run?.stderr, run?.stdout].filter(Boolean).join("\n");
  const last = combined.split(/\r?\n/).map(s => s.trim()).filter(Boolean).at(-1) || "";
  if (!last) return "";
  return last.length > 220 ? "..." + last.slice(-217) : last;
}

function readJson(file) {
  try {
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink()) return null;
    const value = JSON.parse(readFileSync(file, "utf8"));
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

export function readLock(target) {
  const file = join(target, PINS.skillsCli.lockfile);
  if (!existsSync(file)) return null;
  try {
    const stat = lstatSync(file);
    if (stat.isSymbolicLink() || !stat.isFile()) return { invalid: true };
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return { invalid: true };
  }
}

function hashFiles(dir) {
  if (!existsSync(dir)) return null;
  const files = [];
  const visit = (current, prefix = "") => {
    for (const name of readdirSync(current).sort()) {
      if ([".git", "__pycache__", "__pypackages__"].includes(name)) continue;
      if (name === "metadata.json") continue;
      const full = join(current, name);
      const stat = lstatSync(full);
      if (stat.isSymbolicLink()) return null;
      const path = prefix + name;
      if (stat.isDirectory()) {
        if (visit(full, path + "/") === null) return null;
      } else if (stat.isFile()) {
        let content = readFileSync(full);
        if (!content.includes(0) && content.includes(Buffer.from("\r\n"))) {
          content = Buffer.from(content.toString("latin1").replaceAll("\r\n", "\n"), "latin1");
        }
        files.push({ path, content });
      }
    }
    return true;
  };
  if (visit(dir) === null || files.length === 0) return null;
  files.sort((a, b) => Buffer.compare(Buffer.from(a.path, "utf8"), Buffer.from(b.path, "utf8")));
  const hash = createHash("sha256");
  for (const { path, content } of files) {
    hash.update(path);
    hash.update("\0");
    hash.update(String(content.length));
    hash.update("\0");
    hash.update(content);
  }
  return hash.digest("hex");
}

function checkLockedSkills(target, lock, agent = "claude-code") {
  const mapped = AGENTS[agent];
  if (!mapped) return false;
  const hero = lockEntries(lock).filter(e => e.source === PINS.aiHero.repo || String(e.source).endsWith("mattpocock/skills"));
  const expected = Object.entries(AI_HERO_LOCKED_SKILLS);
  if (hero.length !== expected.length) return false;
  const byName = new Map(hero.map(e => [e.name, e]));
  for (const [name, hash] of expected) {
    const entry = byName.get(name);
    if (!entry || entry.commit !== PINS.aiHero.commit || entry.computedHash !== hash) return false;
    const dir = join(target, mapped.skillDir, name);
    if (!existsSync(join(dir, "SKILL.md"))) return false;
    const actual = hashFiles(dir);
    if (!actual || actual !== hash) return false;
  }
  return true;
}

// Distinguish "not installed yet" from "present but locally changed". Restore
// may rehydrate missing files, but must not silently overwrite edits.
function inspectLockedSkills(target, lock, agent = "claude-code") {
  const mapped = AGENTS[agent];
  if (!mapped) return { states: null, modified: [], missing: [] };
  const hero = lockEntries(lock).filter(e => e.source === PINS.aiHero.repo || String(e.source).endsWith("mattpocock/skills"));
  const byName = new Map(hero.map(e => [e.name, e]));
  const states = [];
  for (const [name, hash] of Object.entries(AI_HERO_LOCKED_SKILLS)) {
    const entry = byName.get(name);
    const dir = join(target, mapped.skillDir, name);
    if (!existsSync(dir)) {
      states.push({ name, state: "missing" });
      continue;
    }
    const actual = hashFiles(dir);
    const ok = entry && entry.commit === PINS.aiHero.commit && entry.computedHash === hash && actual === hash;
    states.push({ name, state: ok ? "verified" : "modified" });
  }
  return {
    states,
    modified: states.filter(s => s.state === "modified").map(s => s.name),
    missing: states.filter(s => s.state === "missing").map(s => s.name)
  };
}

export function snapshotTarget(target, root = ROOT, pluginCheck = "NOT_RUN", agent = "claude-code", platform = process.platform) {
  const resolved = resolve(target);
  let isSymlink = false;
  let exists = false;
  try {
    const stat = lstatSync(resolved);
    isSymlink = stat.isSymbolicLink();
    exists = stat.isDirectory();
  } catch { /* missing */ }
  const rootReal = resolve(root);
  const insideWorkbench = exists && !isSymlink && (resolved === rootReal || resolved.startsWith(rootReal + sep));
  let names = [];
  if (exists && !isSymlink) {
    try { names = readdirSync(resolved); } catch { names = []; }
  }
  const empty = exists && names.length === 0;
  const lock = exists && !isSymlink ? readLock(resolved) : null;
  const entries = lock && !lock.invalid ? lockEntries(lock) : [];
  const hero = entries.filter(e => e.source === PINS.aiHero.repo || e.source.endsWith("mattpocock/skills"));
  const agentDir = exists && !isSymlink && AGENTS[agent] ? join(resolved, AGENTS[agent].skillDir) : "";
  let onDisk = [];
  if (agentDir && existsSync(agentDir)) {
    try { onDisk = readdirSync(agentDir); } catch { onDisk = []; }
  }
  const lockedNames = new Set(entries.map(e => e.name));
  const unmanagedSkillDirs = onDisk.filter(name => !lockedNames.has(name));
  const worktree = exists && !isSymlink ? detectGitWorktree(resolved) : { isWorktree: false, clean: false, statusCode: null };
  const specKitSettings = exists && !isSymlink ? readJson(join(resolved, ".specify", "integration.json")) : null;
  const specKitPresent = !!(specKitSettings && Array.isArray(specKitSettings.installed_integrations) && specKitSettings.installed_integrations.length);
  const lockIntegrityStatus = lock && !lock.invalid && checkLockedSkills(resolved, lock, agent) ? "PASS" : (lock ? "FAIL" : "MISSING");
  const skillInspection = lock && !lock.invalid ? inspectLockedSkills(resolved, lock, agent) : { states: null, modified: [], missing: [] };
  return {
    exists: exists && !isSymlink,
    isSymlink,
    insideWorkbench,
    empty,
    specKitPresent,
    specKitAnyIntegration: specKitPresent,
    specKitInstallSettings: specKitSettings,
    specKitComplete: exists && !isSymlink && specKitIntegrationOk(resolved, agent, platform),
    isGitWorktree: worktree.isWorktree,
    cleanWorktree: worktree.isWorktree && worktree.clean,
    hasAiHeroLock: hero.length > 0,
    aiHeroCommitMatches: hero.length > 0 && hero.every(e => e.commit === PINS.aiHero.commit),
    pinnedSkillsPresent: lockIntegrityStatus === "PASS",
    lockIntegrity: lockIntegrityStatus,
    aiHeroSkillStates: skillInspection.states,
    modifiedSkills: skillInspection.modified,
    missingSkills: skillInspection.missing,
    unmanagedSkillDirs,
    pluginCheck,
    lockInvalid: !!(lock && lock.invalid)
  };
}

export function officialCommand(argv, platform = process.platform) {
  const [bin, ...args] = argv;
  if (platform === "win32" && bin === "npx") {
    const cli = join(dirname(process.execPath), "node_modules", "npm", "bin", "npx-cli.js");
    if (!existsSync(cli)) {
      return { file: null, args, shell: false, error: "official npx-cli.js was not found beside node; refusing npx.cmd" };
    }
    return { file: process.execPath, args: [cli, ...args], shell: false, via: cli };
  }
  if (platform === "win32" && bin === "uvx") return { file: "uvx.exe", args, shell: false, via: "uvx.exe" };
  if (platform === "win32" && bin === "claude") {
    const ps1 = join(process.env.APPDATA || "", "npm", "claude.ps1");
    if (existsSync(ps1)) return { file: "powershell.exe", args: ["-NoProfile", "-File", ps1, ...args], shell: false, via: ps1 };
  }
  return { file: bin, args, shell: false, via: bin };
}

export function defaultRunner(step, target, platform = process.platform) {
  const cmd = officialCommand(step.argv, platform);
  if (!cmd.file) return { status: 127, error: cmd.error, stdout: "", stderr: cmd.error };
  const result = spawnSync(cmd.file, cmd.args, {
    cwd: target,
    encoding: "utf8",
    shell: false,
    timeout: 600000,
    windowsHide: true,
    env: { ...process.env, DISABLE_TELEMETRY: "1", DO_NOT_TRACK: "1" }
  });
  return {
    status: result.error ? 127 : result.status,
    error: result.error ? result.error.code || result.error.message : null,
    stdout: redact(result.stdout),
    stderr: redact(result.stderr)
  };
}

function detectGitWorktree(target) {
  const inside = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: target, encoding: "utf8", windowsHide: true });
  const status = spawnSync("git", ["status", "--porcelain"], { cwd: target, encoding: "utf8", windowsHide: true });
  return {
    isWorktree: inside.status === 0 && inside.stdout.trim() === "true",
    clean: status.status === 0 && !status.stdout.trim(),
    statusCode: status.status
  };
}

function detectPlugin(runner) {
  const result = runner({ id: "plugin-list", argv: ["claude", "plugin", "list"] }, process.cwd(), process.platform);
  if (result.error === "ENOENT" || result.status === 127) return "NOT_RUN";
  const text = (result.stdout || "") + (result.stderr || "");
  if (/mattpocock-skills/.test(text)) return "PRESENT";
  if (result.status === 0) return "ABSENT";
  return "NOT_RUN";
}

export function specKitIntegrationOk(target, agent = "claude-code", platform = process.platform) {
  const mapped = AGENTS[agent];
  if (!mapped) return false;
  let integration;
  try {
    integration = JSON.parse(readFileSync(join(target, ".specify", "integration.json"), "utf8"));
  } catch {
    return false;
  }
  const integrationName = mapped.specKit;
  if (!sameVersion(integration.version, PINS.specKit.tag) ||
      !Array.isArray(integration.installed_integrations) ||
      !integration.installed_integrations.includes(integrationName)) return false;
  const installedScript = integration.integration_settings?.[integrationName]?.script;
  let hostScript = null;
  try { hostScript = specifyScript(platform); } catch { /* unknown host: trust the installed script type */ }
  if (installedScript !== "ps" && installedScript !== "sh") return false;
  if (hostScript && hostScript !== installedScript) return false;
  const scriptDir = installedScript === "ps" ? "powershell" : "bash";
  const templateScript = "resolve-template." + (installedScript === "ps" ? "ps1" : "sh");
  const required = [
    ".specify/integration.json",
    `.specify/scripts/${scriptDir}/${templateScript}`,
    ".specify/templates/spec-template.md",
    ".specify/templates/plan-template.md",
    ".specify/templates/tasks-template.md",
    ".specify/workflows/speckit/workflow.yml",
    `${mapped.skillDir}/speckit-constitution/SKILL.md`,
    `${mapped.skillDir}/speckit-specify/SKILL.md`,
    `${mapped.skillDir}/speckit-plan/SKILL.md`,
    `${mapped.skillDir}/speckit-tasks/SKILL.md`,
    `${mapped.skillDir}/speckit-implement/SKILL.md`,
    `${mapped.skillDir}/speckit-converge/SKILL.md`
  ];
  return required.every(rel => existsSync(join(target, rel)));
}

// After `specify init --force` the worktree is deliberately dirty. Accept that
// diff only when every changed path belongs to the integration it writes.
export function specKitDiff(target, agent) {
  const mapped = AGENTS[agent];
  if (!mapped) return { ok: false, unexpected: ["unsupported agent " + agent] };
  const status = spawnSync("git", ["status", "--porcelain", "-uall"], { cwd: target, encoding: "utf8", windowsHide: true });
  if (status.status !== 0) return { ok: false, unexpected: ["git status exited " + status.status] };
  const allowed = [".specify", mapped.skillDir];
  const unexpected = [];
  for (const line of status.stdout.split("\n")) {
    if (!line.trim()) continue;
    const path = line.slice(3).trim().replace(/^"|"$/g, "");
    if (!allowed.some(prefix => path === prefix || path.startsWith(prefix + "/"))) unexpected.push(path);
  }
  return { ok: unexpected.length === 0, unexpected };
}

export function applyPlan(plan, options = {}) {
  const target = resolve(options.target || plan.target);
  const platform = options.platform || process.platform;
  const runner = options.runner || defaultRunner;
  if (!options.apply) {
    return { status: "CANDIDATE", runtime: "NOT_RUN", note: "dry-run; pass --apply --confirm-reviewed to call the official installer", wrote: false };
  }
  if (!options.confirmReviewed) {
    return { status: "BLOCKED", runtime: "NOT_RUN", note: "--apply requires --confirm-reviewed", wrote: false };
  }
  if (options.global) {
    return { status: "BLOCKED", runtime: "NOT_RUN", note: "global install is not offered; the Claude plugin auto-updates and is not a lock", wrote: false };
  }
  const pluginCheck = plan.workflow === "ai-hero" && plan.agent === "claude-code" && !options.pluginCheck
    ? detectPlugin(runner)
    : (options.pluginCheck || "NOT_RUN");
  const snapshot = options.snapshot || snapshotTarget(target, options.root || ROOT, pluginCheck, plan.agent, platform);
  if (snapshot.lockInvalid) return { status: "BLOCKED", runtime: "NOT_RUN", note: "skills-lock.json is unreadable; refusing to overwrite it", wrote: false };
  const review = reviewInstall(plan, snapshot, options);
  if (!review.ok) return { status: review.status, runtime: "NOT_RUN", note: review.note, wrote: false };
  if (!review.runSteps.length) {
    return { status: review.status, runtime: review.status === "NOT_RUN" ? "NOT_RUN" : "NOT_RUN", note: review.note, wrote: false, agentLoaded: "NOT_RUN", workflowVerified: "NOT_RUN" };
  }
  const runs = [];
  for (const step of review.runSteps) {
    if (plan.workflow === "spec-kit" && plan.existingWorktree) {
      const worktreeState = detectGitWorktree(target);
      if (!worktreeState.isWorktree || !worktreeState.clean) {
        return finish(target, options, { status: "BLOCKED", note: "Spec Kit --force requires a clean Git worktree; no installer invoked", runs: [] });
      }
    }
    const run = normalizeRun(runner(step, target, platform));
    runs.push({ id: step.id, ...run });
    if (run.status !== 0) {
      const tail = diagnosticTailLine(run);
      return finish(target, options, {
        status: run.error === "ENOENT" || run.status === 127 ? "BLOCKED" : "FAILED",
        note: step.id + " exited " + run.status + (run.error ? " (" + run.error + ")" : "") + (tail ? ": " + tail : ""),
        runs
      });
    }
  }
  if (plan.workflow === "ai-hero") {
    const check = checkSteps()[0];
    const checked = normalizeRun(runner(check, target, platform));
    runs.push({ id: check.id, ...checked });
    if (checked.status !== 0) {
      return finish(target, options, { status: "FAILED", note: "skills check failed; not marking FILES_VERIFIED", runs });
    }
    if (!checkLockedSkills(target, readLock(target), plan.agent)) {
      return finish(target, options, { status: "FAILED", note: "skills check passed but the lock does not match the pinned commit and full component hash set", runs });
    }
    return finish(target, options, { status: "FILES_VERIFIED", note: "official skills check passed and all " + Object.keys(AI_HERO_LOCKED_SKILLS).length + " pinned skills match their official content hash for " + plan.agent + ". AGENT_LOADED is NOT_RUN.", runs });
  }
  if (plan.workflow === "spec-kit") {
    const specKit = specKitIntegrationOk(target, plan.agent, platform);
    if (!specKit) {
      return finish(target, options, { status: "FAILED", note: "specify exited 0 but the selected Agent integration, platform script type, templates, scripts, or workflow file is missing", runs });
    }
    if (plan.existingWorktree) {
      const diff = specKitDiff(target, plan.agent);
      if (!diff.ok) {
        return finish(target, options, { status: "FAILED", note: "Spec Kit init changed files outside the expected .specify/ and " + AGENTS[plan.agent].skillDir + "/ set: " + diff.unexpected.join(", "), runs });
      }
    }
    return finish(target, options, { status: "FILES_VERIFIED", note: "Spec Kit 1.4.5 integration files exist for " + plan.agent + " and the existing-worktree diff stayed inside .specify/ and " + AGENTS[plan.agent].skillDir + "/. The native workflow was not invoked by the installer.", runs });
  }
  return finish(target, options, { status: "FAILED", note: "unexpected workflow after execution", runs });
}

function finish(target, options, result) {
  const receipt = {
    kind: "UPSTREAM_INSTALL_RECEIPT",
    status: result.status,
    agentLoaded: "NOT_RUN",
    workflowVerified: "NOT_RUN",
    note: result.note,
    runs: result.runs,
    workbenchSha: options.workbenchSha || "UNKNOWN",
    observedAt: PINS.skillsCli.tag + " / " + PINS.specKit.tag
  };
  const dir = join(target, ".x-superplay", "upstream-receipts");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, new Date().toISOString().replace(/[:.]/g, "-") + ".json");
  writeFileSync(file, JSON.stringify(receipt, null, 2));
  return { ...result, wrote: true, receipt: file, agentLoaded: "NOT_RUN", workflowVerified: "NOT_RUN" };
}

function flagValue(argv, name) {
  const i = argv.indexOf(name);
  if (i === -1) return undefined;
  const value = argv[i + 1];
  if (!value || value.startsWith("--")) throw new Error("Missing value for " + name);
  return value;
}

export function parseSelection(argv) {
  const input = {
    task: flagValue(argv, "--task"),
    workflow: flagValue(argv, "--workflow"),
    scope: flagValue(argv, "--scope"),
    risk: flagValue(argv, "--risk"),
    mode: flagValue(argv, "--mode"),
    type: flagValue(argv, "--type"),
    language: flagValue(argv, "--language"),
    text: flagValue(argv, "--text"),
    traceability: argv.includes("--traceability"),
    newProduct: argv.includes("--new-product")
  };
  if (input.scope && !["small", "feature", "large"].includes(input.scope)) throw new Error("Unknown scope: " + input.scope);
  if (input.risk && !["low", "medium", "high"].includes(input.risk)) throw new Error("Unknown risk: " + input.risk);
  if (input.mode && !["new", "existing"].includes(input.mode)) throw new Error("Unknown mode: " + input.mode);
  return input;
}

function printResult(result, json, log) {
  if (json) log(JSON.stringify(result, null, 2));
  else {
    log("status: " + (result.status || "UNKNOWN"));
    if (result.workflow) log("workflow: " + result.workflow);
    if (result.reason) log(result.reason);
    if (result.note) log(result.note);
    if (result.specialist) {
      log("specialist: " + result.specialist.id + " · " + result.specialist.status);
      if (result.specialist.install) log("install: " + result.specialist.install);
    }
    if (result.brownfield) {
      const b = result.brownfield;
      log("brownfield: " + b.capability.id + " · " + b.capability.nameZh);
      log("upstream skills: " + b.capability.upstreamSkills.join(", "));
      log("native entry: " + b.nativeEntry);
      if (b.readOnlyBoundary) log("read-only boundary: " + b.readOnlyBoundary);
      if (b.installationNote) log("install: " + b.installationNote);
      if (b.helperTools?.length) log("helper tools: " + b.helperTools.map(t => t.id).join(", "));
      if (b.riskNote) log("risk: " + b.riskNote);
      log("stop: " + b.stopConditions.join(" | "));
    }
    if (result.doNotInstall) log("do not install: " + result.doNotInstall.join(", "));
  }
}

export function runRecommendCli(argv, log = console.log, error = console.error) {
  try {
    const result = recommend(parseSelection(argv));
    printResult(result, argv.includes("--json"), log);
    return result.status === "BLOCKED" ? 2 : 0;
  } catch (e) {
    error("ERROR: " + e.message);
    return 2;
  }
}

export function runUpstreamCli(argv, io = {}) {
  const log = io.log || console.log;
  const error = io.error || console.error;
  const [sub, ...rest] = argv;
  if (!sub || sub === "--help") {
    log([
      "xander upstream plan --task <id> [--scope small|feature|large] [--risk low|medium|high] [--workflow <id>] --target <dir> --agent claude-code|codex [--json]",
      "xander upstream install --task <id> [--scope small|feature|large] [--risk low|medium|high] [--workflow <id>] --target <dir> --agent claude-code|codex --apply --confirm-reviewed [--confirm-no-plugin] [--existing-worktree] [--json]",
      "xander upstream restore --target <dir> --agent claude-code|codex --apply --confirm-reviewed [--confirm-overwrite-modified] [--json]",
      "xander upstream doctor --target <dir> [--json]",
      "plan and doctor do not use the network. install and restore call the pinned official installer only with --apply --confirm-reviewed."
    ].join("\n"));
    return 0;
  }
  try {
    if (sub === "doctor") return doctor(rest, log);
    if (sub === "plan") return plan(rest, log);
    if (sub === "install") return install(rest, log);
    if (sub === "restore") return restore(rest, log);
    error("Unknown upstream command: " + sub);
    return 2;
  } catch (e) {
    error("ERROR: " + e.message);
    return 2;
  }
}

function doctor(argv, log) {
  const target = resolve(flagValue(argv, "--target") || ".");
  const agent = flagValue(argv, "--agent") || "claude-code";
  if (!AGENTS[agent]) throw new Error("Unsupported agent: " + agent);
  const snap = snapshotTarget(target, ROOT, "NOT_RUN", agent);
  const out = { kind: "UPSTREAM_DOCTOR", target, snapshot: snap, pluginCheck: "NOT_RUN", wrote: false };
  printResult({ status: snap.isSymlink || snap.insideWorkbench ? "BLOCKED" : "CANDIDATE", note: "read-only; plugin check was not run", specKitAgent: agent, specKitComplete: snap.specKitComplete, }, argv.includes("--json"), log);
  return snap.isSymlink || snap.insideWorkbench ? 2 : 0;
}

function plan(argv, log) {
  const selection = recommend(parseSelection(argv));
  if (selection.status !== "CANDIDATE") {
    printResult(selection, argv.includes("--json"), log);
    return 2;
  }
  const built = buildInstallPlan(selection, {
    agent: flagValue(argv, "--agent") || "claude-code",
    target: flagValue(argv, "--target") || ".",
    platform: process.platform,
    existingWorktree: argv.includes("--existing-worktree")
  });
  printResult(built, argv.includes("--json"), log);
  return 0;
}

function install(argv, log) {
  const selection = recommend(parseSelection(argv));
  if (selection.status !== "CANDIDATE") {
    printResult(selection, argv.includes("--json"), log);
    return 2;
  }
  const agent = flagValue(argv, "--agent") || "claude-code";
  const target = flagValue(argv, "--target");
  if (!target) throw new Error("install requires --target");
  const built = buildInstallPlan(selection, { agent, target, platform: process.platform, existingWorktree: argv.includes("--existing-worktree") });
  if (built.existingWorktree && built.workflow !== "spec-kit") throw new Error("--existing-worktree is only valid for Spec Kit");
  const result = applyPlan(built, {
    apply: argv.includes("--apply"),
    confirmReviewed: argv.includes("--confirm-reviewed"),
    confirmNoPlugin: argv.includes("--confirm-no-plugin"),
    existingWorktree: built.existingWorktree,
    target,
    workbenchSha: workbenchSha()
  });
  printResult({ ...built, ...result }, argv.includes("--json"), log);
  return result.status === "FILES_VERIFIED" || result.status === "NOT_RUN" || result.status === "CANDIDATE" ? 0 : 2;
}

function restore(argv, log) {
  const target = resolve(flagValue(argv, "--target") || ".");
  const agent = flagValue(argv, "--agent") || "claude-code";
  if (!AGENTS[agent]) throw new Error("Unsupported agent: " + agent);
  const snap = snapshotTarget(target, ROOT, "NOT_RUN", agent);
  if (snap.isSymlink || snap.insideWorkbench) {
    printResult({ status: "BLOCKED", note: snap.isSymlink ? "target is a symlink" : "target is inside the workbench repository" }, argv.includes("--json"), log);
    return 2;
  }
  if (!snap.hasAiHeroLock || snap.lockInvalid) {
    printResult({ status: "BLOCKED", note: "no pinned skills-lock.json to restore" }, argv.includes("--json"), log);
    return 2;
  }
  if (!snap.aiHeroCommitMatches) {
    printResult({ status: "BLOCKED", note: "lock commit does not match the Workbench pin; refusing to restore a different revision" }, argv.includes("--json"), log);
    return 2;
  }
  const plan = {
    kind: "UPSTREAM_RESTORE_PLAN",
    status: "CANDIDATE",
    workflow: "ai-hero",
    reason: "rehydrate missing skill files from the pinned lock",
    agent,
    target,
    authoritativeWorkflow: "ai-hero",
    steps: restoreSteps(agent),
    doNotInstall: ["kubernetes"],
    limits: ["restore uses --frozen-lockfile and does not advance commits", "restore refuses the workbench, symlinks, unmanaged skill directories, and locally modified skill files unless --confirm-overwrite-modified is given"]
  };
  const review = reviewRestore(plan, snap, { confirmNoPlugin: true, confirmOverwriteModified: argv.includes("--confirm-overwrite-modified") });
  if (!review.ok) {
    printResult({ status: review.status, note: review.note }, argv.includes("--json"), log);
    return 2;
  }
  if (!review.runSteps.length) {
    printResult({ status: review.status, note: review.note, agentLoaded: "NOT_RUN" }, argv.includes("--json"), log);
    return 0;
  }
  if (!argv.includes("--apply")) {
    printResult(plan, argv.includes("--json"), log);
    return 0;
  }
  if (!argv.includes("--confirm-reviewed")) {
    printResult({ status: "BLOCKED", note: "--apply requires --confirm-reviewed" }, argv.includes("--json"), log);
    return 2;
  }
  const runner = defaultRunner;
  const runs = [];
  for (const step of plan.steps) {
    const run = normalizeRun(runner(step, target, process.platform));
    runs.push({ id: step.id, ...run });
    if (run.status !== 0) {
      const tail = diagnosticTailLine(run);
      printResult({
        status: run.error === "ENOENT" || run.status === 127 ? "BLOCKED" : "FAILED",
        note: step.id + " exited " + run.status + (run.error ? " (" + run.error + ")" : "") + (tail ? ": " + tail : ""),
        runs
      }, argv.includes("--json"), log);
      return 2;
    }
  }
  const status = checkLockedSkills(target, readLock(target), agent) ? "FILES_VERIFIED" : "FAILED";
  printResult({ status, note: status === "FILES_VERIFIED" ? "restore completed and all " + Object.keys(AI_HERO_LOCKED_SKILLS).length + " pinned skills match the official content hash for " + agent + ". AGENT_LOADED is NOT_RUN." : "restore exited 0 but lock hashes do not match installed files", runs, agentLoaded: "NOT_RUN" }, argv.includes("--json"), log);
  return status === "FILES_VERIFIED" ? 0 : 2;
}

function workbenchSha() {
  const result = spawnSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  return result.status === 0 ? result.stdout.trim() : "UNKNOWN";
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runUpstreamCli(process.argv.slice(2));
}
