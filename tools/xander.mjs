#!/usr/bin/env node
// Workbench engineering CLI. Node-only, zero dependencies.
// Network is used only by `upstream install` and `upstream restore` after --apply --confirm-reviewed.
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, readdirSync, lstatSync, realpathSync } from "node:fs";
import { resolve, join, dirname, relative, sep, basename, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  TYPES, PROFILES, PROFILE_IDS, STAGES, STAGE_IDS, TASKS, TASK_IDS, TIERS, SKILLS,
  PROVENANCE, OWNER, GOVERNANCE, RUNTIME, ROUTE_SOPS
} from "../src/catalog.mjs";
import { composeRoute, tierObligations, stageSkillIds } from "../src/routing.mjs";
import { ROUTE_PACKS, ROUTE_PACK_IDS, ROUTE_PACK_STATUS, routePackFor, stageSkillsFor } from "../src/route-packs.mjs";
import { validateCatalog } from "../src/engine.mjs";
import { PLAYBOOKS, playbookById, playbookMarkdown } from "../src/playbooks.mjs";
import {
  CAPABILITIES, TOOLING, TOOL_REJECTIONS, LANGUAGES, FITNESS_FUNCTIONS, CHANGE_CLASSES,
  BROWNFIELD_SOP, BROWNFIELD_STATUS, BROWNFIELD_BOUNDARY, toolingFor, fitnessFor, normalizeLanguage
} from "../src/brownfield.mjs";
import { maturityReport, MATURITY_LEVELS } from "../src/maturity.mjs";
import { GIT_WORKFLOW } from "../src/git-workflow.mjs";
import {
  MACRO_STAGES, ACTIVITIES, PLATFORM_BRANCHES, AI_OVERLAY, DELIVERY_STATES,
  LOOP_PHASES, LOOP_TERMINAL_STATES, LOOP_DEFAULTS, TICKET_CONTRACT_FIELDS,
  TICKET_CONTRACT_STATUS, ACCEPTANCE_TEST_POLICY, EXTERNAL_SKILLS, SKILL_VERIFICATION_LAYERS,
  SKILL_RELATION_POLICY, LEARNING_PATH, deliveryMatrix, activityById, learningPathTickets,
  SDLC_CROSSWALK
} from "../src/delivery.mjs";
import { runRecommendCli, runUpstreamCli } from "./oss-install.mjs";
import { samePath, targetRepoState, aiHeroProgress, specKitProgress } from "./native-progress.mjs";
import { runPlanCli } from "./agent-cli.mjs";
import { runGuardCli } from "./guard-cli.mjs";
import { runConnectCli } from "./connect-cli.mjs";
import { runHarnessDoctor, harnessDoctorFindings, renderHarnessDoctor } from "./harness-doctor.mjs";
import { runEvidenceCli } from "./evidence-audit-cli.mjs";
import { runGovernanceCli } from "./governance-check.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LEVEL_ORDER = { not_applicable: 0, optional: 1, recommended: 2, required: 3 };
const STATUS_ORDER = { PASS: 0, NOT_APPLICABLE: 1, WARN: 2, UNKNOWN: 3, FAIL: 4 };
const IGNORED_DIRS = new Set([".git", "node_modules", "__pycache__", ".venv", "venv", "dist", "build", ".pytest_cache", "_worktrees"]);
const IGNORED_PATHS = new Set([".claude/worktrees", ".agents/worktrees", ".opencode/worktrees"]);
const MAX_SCAN_BYTES = 2 * 1024 * 1024;
const SCAN_EXTS = new Set([".py", ".js", ".mjs", ".ts", ".tsx", ".jsx", ".go", ".yaml", ".yml", ".json", ".md", ".toml", ".ini", ".cfg", ".conf", ".sh", ".ps1", ".env", ".txt", ".pem", ".key", ".p12", ".pfx"]);
const SCAN_NAMES = new Set([".env.example", ".npmrc", ".pypirc", ".netrc", ".git-credentials", "Dockerfile", "Makefile", "id_rsa", "id_dsa", "id_ecdsa", "id_ed25519"]);

const readText = p => { try { return readFileSync(p, "utf8"); } catch { return null; } };
const isDir = p => { try { return statSync(p).isDirectory(); } catch { return false; } };
const isFile = p => { try { return statSync(p).isFile(); } catch { return false; } };
const sha256 = b => createHash("sha256").update(b).digest("hex");

// ---------------------------------------------------------------- simple YAML

function parseScalar(raw) {
  const s = raw.trim();
  if (s === "") return null;
  if (s === "[]") return [];
  if (s.startsWith("[") && s.endsWith("]"))
    return s.slice(1, -1).split(",").map(x => parseScalar(x)).filter(x => x !== null);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
    return s.slice(1, -1);
  if (/^(true|false)$/i.test(s)) return s.toLowerCase() === "true";
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

const UNSAFE_YAML_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function parseSimpleYaml(text) {
  const root = {};
  const stack = [{ indent: -1, node: root }];
  const lines = String(text ?? "").replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  const nextMeaningful = from => {
    for (let j = from; j < lines.length; j++) {
      if (lines[j].trim() && !lines[j].trim().startsWith("#")) return j;
    }
    return -1;
  };
  while (i < lines.length) {
    const raw = lines[i];
    if (!raw.trim() || raw.trim().startsWith("#")) { i++; continue; }
    const indent = raw.match(/^ */)[0].length;
    const line = raw.trim();
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1].node;

    if (line.startsWith("- ")) {
      const content = line.slice(2).trim();
      const target = Array.isArray(parent) ? parent : null;
      if (!target) { i++; continue; }
      if (content.includes(":") && !content.startsWith('"') && !content.startsWith("'")) {
        const idx = content.indexOf(":");
        const itemKey = content.slice(0, idx).trim();
        const obj = {};
        if (!UNSAFE_YAML_KEYS.has(itemKey)) obj[itemKey] = parseScalar(content.slice(idx + 1));
        target.push(obj);
        stack.push({ indent, node: obj });
      } else {
        target.push(parseScalar(content));
      }
      i++;
      continue;
    }

    const m = line.match(/^([^:]+):\s*(.*)$/);
    if (!m) { i++; continue; }
    const key = m[1].trim();
    if (UNSAFE_YAML_KEYS.has(key)) { i++; continue; }
    const value = m[2];
    if (value === "" || value === "|" || value === ">") {
      const n = nextMeaningful(i + 1);
      const childIndent = n === -1 ? -1 : lines[n].match(/^ */)[0].length;
      const isList = n !== -1 && childIndent > indent && lines[n].trim().startsWith("- ");
      const child = isList ? [] : {};
      parent[key] = child;
      stack.push({ indent, node: child });
      i++;
      continue;
    }
    parent[key] = parseScalar(value);
    i++;
  }
  return root;
}

function renderYaml(obj, indent = 0) {
  const pad = "  ".repeat(indent);
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v)) {
      out.push(pad + k + ": " + (v.length ? "[" + v.join(", ") + "]" : "[]"));
    } else if (v && typeof v === "object") {
      out.push(pad + k + ":");
      out.push(renderYaml(v, indent + 1));
    } else {
      out.push(pad + k + ": " + (v ?? ""));
    }
  }
  return out.join("\n");
}

// ---------------------------------------------------------------- init

const INIT_FILES = {
  "README.md": `# <project-name>

> TODO: What this project IS, what it is NOT, and the one success signal.

Governed by [X-SuperPlay Dev Workbench](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench) (defaults; this repository's local knowledge wins).
`,
  "AGENTS.md": `# AGENTS.md

Rules for AI agents working in this repository.

## Boundary
<What this repo is / is not.>

## Source of truth
- CURRENT TRUTH: docs/current-state.md (last_verified discipline)
- Historical reports are append-only, never current fact.

## Verification before DONE
- <command that proves it> (fill in; agents rely on this)

## Permissions
- Agents do not push/deploy/delete without explicit instruction.
`,
  "CLAUDE.md": `# CLAUDE.md

Context for Claude Code sessions.

## What this repo is
<One paragraph.>

## Navigation
- <key files, key docs>

## Common commands
~~~bash
# <install / run / test commands>
~~~
`,
  ".github/pull_request_template.md": `## Why
<One paragraph; link the spec/task.>

## Scope
<What changed; what deliberately did not.>

## Base SHA
- Base: \`<exact base sha>\`
- Head: \`<commit sha>\`

## Verification
| Check | Command | Result | Skipped / not run why |
|---|---|---|---|
| tests | \`<command>\` | NOT_RUN | |
| integration / contract | \`<command>\` | NOT_RUN | |
| eval (AI change) | \`<command>\` | NOT_RUN | |
| manual / device probe | \`<step>\` | NOT_RUN | |

Evidence links: <artifacts / receipts>

## Unverified / Unknown
- [ ] <what could not be executed and why; do not leave blank>

## Risks
<What could break; blast radius.>

## Rollback
<How to undo: revert commit / migration downgrade / config flip.>

## Agent provenance (if agent-authored)
<Which model/session produced this, which instructions/docs it followed.>
`,
  "docs/current-state.md": `# Current State

<!-- CURRENT TRUTH — update in place; touch last_verified when you re-verify. -->

last_verified: YYYY-MM-DD
version: <version>

## What is true now
<Compact facts with command provenance: how to regenerate each number.>
`,
  ".gitignore": `.env
.env.*
!.env.example
*.pem
*.key
*.p12
*.pfx
__pycache__/
*.pyc
node_modules/
dist/
.DS_Store
`
};

const PROFILE_DIRS = {
  saas: ["migrations", "tests"], backend: ["tests"], web: ["tests"],
  "ai-application": ["evals"], rag: ["evals"], agent: ["evals"],
  cli: ["tests"], enterprise: ["tests"], mobile: ["tests"],
  android: ["tests"], ios: ["tests"], "react-native": ["tests"], flutter: ["tests"],
  desktop: ["tests"], infrastructure: []
};

function gitWorkflowGuide() {
  const section = (title, values) => "## " + title + "\n\n" + values.map(v => "- " + v).join("\n") + "\n";
  const b = GIT_WORKFLOW.governanceBoundary;
  const boundary = [
    "## 治理边界（G-02）",
    "",
    "- 组织级所有者：" + b.owner,
    "- 组织级范围：" + b.organizationScope,
    "- 项目级范围：" + b.projectScope,
    "- 优先级：" + b.precedence.join(" > "),
    "- 冲突规则：" + b.conflictRule,
    "- 不复制：" + b.nonCopy,
    ""
  ].join("\n");
  const roleSplit = [
    "## Agent 默认分工",
    "",
    "> 默认建议，不是平台限制；项目本地规则与任务实际需要优先。",
    "",
    "| 任务 | 默认 Agent | 说明 |",
    "|---|---|---|",
    ...GIT_WORKFLOW.agentRoleSplit.map(r => "| " + r.task + " | " + r.defaultAgent + " | " + r.note + " |"),
    "",
    "分工不明确时：" + GIT_WORKFLOW.agentSplitRule.replace(/^分工不明确时：/, ""),
    ""
  ].join("\n");
  return [
    "# Project Git Workflow (advisory)",
    "",
    "> Generated by Workbench. This repository's own CONTRIBUTING / AGENTS / branch protection wins.",
    "> This file does not authorise push, deployment or history rewriting.",
    "",
    boundary,
    roleSplit,
    section("Base SHA", GIT_WORKFLOW.baseSha),
    section("Branches", GIT_WORKFLOW.branches),
    section("Worktrees", GIT_WORKFLOW.worktrees),
    section("Commits", GIT_WORKFLOW.commits),
    section("Pull requests", GIT_WORKFLOW.pullRequest),
    section("Review", GIT_WORKFLOW.review),
    section("Prohibited without explicit instruction", GIT_WORKFLOW.prohibitions),
    section("After merge", GIT_WORKFLOW.merge)
  ].join("\n");
}

export function composeProfileContract({ profiles, tier, name, task = "feature", mode = "new" }) {
  const levels = tierObligations(tier);
  const merged = {
    ownership: {
      current_owner: OWNER.repository,
      historical_provenance: PROVENANCE.repository + "@" + PROVENANCE.commit,
      governance_reference: "AI-Native-Work-Learning-OS (reference only)",
      runtime: RUNTIME.name + " " + RUNTIME.version
    },
    project: { name, tier, task, mode, profiles },
    lifecycle: {
      spec_required: levels.spec,
      plan_required: levels.plan,
      adr_required: levels.adr,
      review_required: levels.review
    },
    quality: {
      unit_tests: "required",
      integration_tests: profiles.includes("saas") || profiles.includes("enterprise") ? "required" : "recommended",
      e2e: levels.e2e,
      evals: profiles.some(p => ["ai-application", "rag", "agent"].includes(p)) ? "required" : "not_applicable"
    },
    security: {
      secret_scan: "required",
      review: levels.review,
      dependency_audit: profiles.some(p => ["web", "backend", "mobile"].includes(p)) ? "required" : "recommended"
    },
    operations: {
      observability: "recommended",
      rollback_plan: levels.rollback,
      backup: profiles.some(p => ["saas", "enterprise", "infrastructure"].includes(p)) ? "required" : "optional"
    },
    exceptions: []
  };
  return merged;
}

function lstatMaybe(p) {
  try { return lstatSync(p); } catch (e) { if (e.code === "ENOENT") return null; throw e; }
}

function assertSafeInitTarget(target) {
  const st = lstatMaybe(target);
  if (st?.isSymbolicLink()) throw new Error("refusing symlink init target: " + target);
  if (st && !st.isDirectory()) throw new Error("init target is not a directory: " + target);
}

// Generated paths are fixed, but a target repository can contain symlinks that
// redirect a write outside it. Reject absolute/.. segments and any symlink in
// the path before creating or overwriting anything.
function safeInitPath(root, rel) {
  const clean = String(rel).replace(/\\/g, "/");
  const segments = clean.split("/").filter(Boolean);
  if (isAbsolute(clean) || segments.some(s => s === "." || s === "..")) throw new Error("unsafe generated path: " + rel);
  const rootAbs = resolve(root);
  let current = rootAbs;
  for (let i = 0; i < segments.length; i++) {
    current = join(current, segments[i]);
    const st = lstatMaybe(current);
    if (st?.isSymbolicLink()) throw new Error("refusing to write through symlink: " + clean);
    if (i < segments.length - 1 && st && !st.isDirectory()) throw new Error("path component is not a directory: " + clean);
  }
  const finalAbs = resolve(current);
  if (finalAbs !== rootAbs && !finalAbs.startsWith(rootAbs + sep)) throw new Error("generated path escapes target: " + clean);
  return current;
}

function cmdInit(argv) {
  const opts = { profile: null, tier: "B", task: "feature", mode: "new", name: null, dryRun: false, path: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") { opts.dryRun = true; continue; }
    if (["--profile", "--tier", "--task", "--mode", "--name"].includes(a)) {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error("Missing value for " + a);
      const key = a.slice(2);
      opts[key === "dry-run" ? "dryRun" : key] = argv[++i];
      continue;
    }
    if (a.startsWith("--")) throw new Error("Unknown option: " + a);
    if (opts.path) throw new Error("Only one target path is allowed");
    opts.path = a;
  }
  if (!opts.path) throw new Error("Usage: xander init <path> --profile a,b --tier A|B|C|D [--task feature] [--mode new|existing] [--dry-run]");
  if (!opts.profile) throw new Error("Missing --profile");
  if (!Object.hasOwn(TIERS, opts.tier)) throw new Error("Tier must be A|B|C|D");
  if (!TASK_IDS.includes(opts.task)) throw new Error("Unknown task: " + opts.task);
  if (!["new", "existing"].includes(opts.mode)) throw new Error("Mode must be new|existing");

  const target = resolve(opts.path);
  assertSafeInitTarget(target);
  const profiles = opts.profile.split(",").map(x => x.trim()).filter(Boolean);
  const unknown = profiles.filter(p => !PROFILE_IDS.includes(p));
  if (unknown.length) {
    console.error("FAIL: unknown profile(s): " + unknown.join(", "));
    console.error("available: " + PROFILE_IDS.join(", "));
    return 2;
  }
  const name = opts.name || basename(target);
  const contract = composeProfileContract({ profiles, tier: opts.tier, name, task: opts.task, mode: opts.mode });
  const created = [], skipped = [], suggested = [];
  const log = msg => { if (!opts.dryRun) console.log(msg); };

  if (!existsSync(target) && !opts.dryRun) mkdirSync(target, { recursive: true });

  const planFile = (rel, content) => {
    const dest = safeInitPath(target, rel);
    const rendered = content.replace(/YYYY-MM-DD/g, new Date().toISOString().slice(0, 10));
    if (existsSync(dest)) {
      skipped.push(rel);
      const suggRel = rel + ".suggested.md";
      const sugg = safeInitPath(target, suggRel);
      if (!opts.dryRun && !existsSync(sugg)) { writeFileSync(sugg, rendered); suggested.push(basename(sugg)); }
      return;
    }
    if (opts.dryRun) { console.log("[dry-run] would create " + rel); }
    else { mkdirSync(dirname(dest), { recursive: true }); writeFileSync(dest, rendered); }
    created.push(rel);
  };

  const ep = safeInitPath(target, "ENGINEERING_PROFILE.yaml");
  if (existsSync(ep)) skipped.push("ENGINEERING_PROFILE.yaml");
  else {
    const body = "# ENGINEERING_PROFILE.yaml — generated by Workbench; owned and editable by this project.\n" +
      "# Levels: required | recommended | optional | not_applicable\n\n" + renderYaml(contract) + "\n";
    if (opts.dryRun) console.log("[dry-run] would create ENGINEERING_PROFILE.yaml");
    else writeFileSync(ep, body);
    created.push("ENGINEERING_PROFILE.yaml");
  }

  for (const [rel, content] of Object.entries(INIT_FILES)) planFile(rel, content);
  planFile("docs/git-workflow.md", gitWorkflowGuide());

  const dirs = new Set();
  for (const p of profiles) for (const d of (PROFILE_DIRS[p] ?? [])) dirs.add(d);
  if (["A", "B"].includes(opts.tier)) dirs.add("tests");
  for (const d of [...dirs].sort()) {
    const dd = safeInitPath(target, d);
    if (existsSync(dd)) continue;
    if (opts.dryRun) console.log("[dry-run] would create directory " + d + "/");
    else {
      mkdirSync(dd, { recursive: true });
      const readme = safeInitPath(target, d + "/README.md");
      if (!existsSync(readme)) writeFileSync(readme, "# " + d + "\n\n<describe conventions for this directory>\n");
    }
    created.push(d + "/");
  }

  const label = opts.dryRun ? "[dry-run] " : "";
  console.log(label + "init " + target + " profiles=" + profiles.join(",") + " tier=" + opts.tier + " task=" + opts.task);
  console.log("  created:   " + created.length + " entries");
  console.log("  skipped (exist, untouched): " + skipped.length);
  if (suggested.length) console.log("  suggested: " + suggested.length + " *.suggested.md files written next to existing files");
  if (opts.dryRun) console.log("dry-run complete — no files were modified");
  return 0;
}

// ---------------------------------------------------------------- audit

const extnameLower = n => { const i = n.lastIndexOf("."); return i < 0 ? "" : n.slice(i).toLowerCase(); };

function inspectGitRepo(root) {
  const dotGit = join(root, ".git");
  let hasDotGit = false;
  let worktree = false;
  if (isDir(dotGit)) {
    hasDotGit = true;
  } else if (isFile(dotGit)) {
    const m = (readText(dotGit) ?? "").match(/^gitdir:\s*(.+)$/m);
    if (m) {
      const gitDir = resolve(root, m[1].trim());
      if (isDir(gitDir)) {
        hasDotGit = true;
        worktree = isFile(join(gitDir, "commondir")) || gitDir.replace(/\\/g, "/").includes("/.git/worktrees/");
      }
    }
  }
  const top = spawnSync("git", ["-C", root, "rev-parse", "--show-toplevel"], { encoding: "utf8", windowsHide: true });
  const isGitTopLevel = top.status === 0 && samePath(top.stdout.trim(), root);
  if (isGitTopLevel) {
    const gd = spawnSync("git", ["-C", root, "rev-parse", "--git-dir", "--git-common-dir"], { encoding: "utf8", windowsHide: true });
    if (gd.status === 0) {
      const [gitDirLine, commonDirLine] = gd.stdout.trim().split(/\r?\n/);
      if (gitDirLine && commonDirLine && !samePath(resolve(root, gitDirLine), resolve(root, commonDirLine))) {
        worktree = true;
      }
    }
    return {
      present: true,
      isGitTopLevel: true,
      worktree,
      detail: worktree ? "git worktree present" : "git repository present"
    };
  }
  if (hasDotGit) {
    return {
      present: true,
      isGitTopLevel: false,
      worktree,
      detail: worktree ? "git worktree present" : "git repository present"
    };
  }
  return { present: false, isGitTopLevel: false, worktree: false, detail: "no .git" };
}

function isIgnoredRelPath(rel, isDirEntry = false) {
  const clean = rel.replace(/\\/g, "/").replace(/\/+$/, "");
  if (!clean) return false;
  for (const p of IGNORED_PATHS) {
    if (clean === p || clean.startsWith(p + "/")) return true;
  }
  const parts = clean.split("/");
  const checkParts = isDirEntry ? parts : parts.slice(0, -1);
  return checkParts.some(seg => IGNORED_DIRS.has(seg));
}

function shouldScanFilename(name, mode) {
  return SCAN_EXTS.has(extnameLower(name)) || SCAN_NAMES.has(name) || (mode === "security" && name.startsWith(".env."));
}

function compileGitignoreRule(rawLine) {
  const line = rawLine.replace(/\r$/, "").trim();
  if (!line || line.startsWith("#")) return null;
  const negated = line.startsWith("!");
  let pattern = negated ? line.slice(1) : line;
  if (!pattern) return null;
  const dirOnly = pattern.endsWith("/");
  if (dirOnly) pattern = pattern.slice(0, -1);
  if (!pattern) return null;
  const anchored = pattern.startsWith("/") || pattern.includes("/");
  if (pattern.startsWith("/")) pattern = pattern.slice(1);
  const body = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*\//g, "(?:.+/)?")
    .replace(/\*\*/g, ".*")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]");
  const rx = anchored
    ? new RegExp("^" + body + "$")
    : new RegExp("(?:^|/)" + body + "$");
  return { negated, dirOnly, rx };
}

function createGitignoreMatcher(root) {
  const text = readText(join(root, ".gitignore"));
  if (!text) return () => false;
  const rules = text.split("\n").map(compileGitignoreRule).filter(Boolean);
  if (!rules.length) return () => false;
  return (rel, isDirEntry) => {
    let ignored = false;
    for (const rule of rules) {
      if (rule.dirOnly && !isDirEntry) continue;
      if (rule.rx.test(rel)) ignored = !rule.negated;
    }
    return ignored;
  };
}

function gitRun(root, args, extra = {}) {
  return spawnSync("git", ["-C", root, "-c", "core.quotepath=false", ...args], {
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
    ...extra
  });
}

function collectStagedDiffEntries(root) {
  const diff = gitRun(root, ["diff-files", "--name-only", "-z"]);
  if (diff.status !== 0 || !diff.stdout) return { blobs: [], skippedOversized: 0 };
  const dirtyPaths = new Set();
  for (const rawRel of diff.stdout.split("\0")) {
    if (!rawRel) continue;
    const rel = rawRel.replace(/\\/g, "/");
    if (shouldScanFilename(basename(rel), "security")) dirtyPaths.add(rel);
  }
  if (!dirtyPaths.size) return { blobs: [], skippedOversized: 0 };

  const stageList = gitRun(root, ["ls-files", "-z", "--stage"]);
  if (stageList.status !== 0 || !stageList.stdout) return { blobs: [], skippedOversized: 0 };
  const candidates = [];
  for (const record of stageList.stdout.split("\0")) {
    if (!record) continue;
    const tab = record.indexOf("\t");
    if (tab < 0) continue;
    const [fileMode, oid, stage] = record.slice(0, tab).trim().split(/\s+/);
    const rel = record.slice(tab + 1).replace(/\\/g, "/");
    if ((fileMode !== "100644" && fileMode !== "100755") || !dirtyPaths.has(rel)) continue;
    candidates.push({ rel, oid, stage });
  }
  if (!candidates.length) return { blobs: [], skippedOversized: 0 };

  const check = gitRun(root, ["cat-file", "--batch-check"], {
    input: candidates.map(c => c.oid).join("\n") + "\n"
  });
  if (check.status !== 0) return { blobs: [], skippedOversized: 0 };
  const checkLines = check.stdout.split(/\r?\n/);
  const toRead = [];
  let skippedOversized = 0;
  for (let i = 0; i < candidates.length; i++) {
    const line = checkLines[i] ?? "";
    const parts = line.trim().split(/\s+/);
    if (parts[1] !== "blob" || parts.length < 3) continue;
    const size = Number(parts[2]);
    if (!Number.isFinite(size)) continue;
    if (size > MAX_SCAN_BYTES) { skippedOversized++; continue; }
    toRead.push({ ...candidates[i], size });
  }

  const blobs = [];
  const chunkLimit = 16 * 1024 * 1024;
  for (let i = 0; i < toRead.length;) {
    const chunk = [];
    let chunkBytes = 0;
    while (i < toRead.length) {
      const nextBytes = toRead[i].size + 128;
      if (chunk.length && chunkBytes + nextBytes > chunkLimit) break;
      chunk.push(toRead[i++]);
      chunkBytes += nextBytes;
    }
    const batch = spawnSync("git", ["-C", root, "cat-file", "--batch"], {
      input: chunk.map(c => c.oid).join("\n") + "\n",
      encoding: null,
      windowsHide: true,
      maxBuffer: chunkLimit + MAX_SCAN_BYTES
    });
    if (batch.status !== 0 || !Buffer.isBuffer(batch.stdout)) continue;
    let offset = 0;
    for (const entry of chunk) {
      const nl = batch.stdout.indexOf(0x0a, offset);
      if (nl < 0) break;
      const header = batch.stdout.subarray(offset, nl).toString("utf8");
      offset = nl + 1;
      const parts = header.trim().split(/\s+/);
      if (parts[1] !== "blob" || parts.length < 3) break;
      const sz = Number(parts[2]);
      if (!Number.isFinite(sz) || offset + sz > batch.stdout.length) break;
      const text = batch.stdout.subarray(offset, offset + sz).toString("utf8");
      offset += sz + 1;
      const label = entry.stage === "0" ? `${entry.rel} (staged)` : `${entry.rel} (staged:${entry.stage})`;
      blobs.push({ rel: label, text });
    }
  }
  return { blobs, skippedOversized };
}

function collectRepoFiles(root, { gitInfo = inspectGitRepo(root), mode = "quality" } = {}) {
  let skippedOversized = 0;
  if (gitInfo.isGitTopLevel) {
    const files = [];
    const seen = new Set();
    const addRel = (rawRel, applyDirIgnores) => {
      if (!rawRel) return;
      const rel = rawRel.replace(/\\/g, "/");
      if (seen.has(rel)) return;
      if (applyDirIgnores && isIgnoredRelPath(rel, false)) return;
      if (!shouldScanFilename(basename(rel), mode)) return;
      seen.add(rel);
      const fp = join(root, ...rel.split("/"));
      let st;
      try { st = lstatSync(fp); } catch { return; }
      if (!st.isFile()) return;
      if (st.size > MAX_SCAN_BYTES) { skippedOversized++; return; }
      files.push(fp);
    };

    if (mode === "security") {
      const tracked = gitRun(root, ["ls-files", "-z", "--cached"]);
      const untracked = gitRun(root, ["ls-files", "-z", "--others", "--exclude-standard"]);
      if (tracked.status === 0 && untracked.status === 0) {
        // Tracked files must never be skipped by IGNORED_DIRS/IGNORED_PATHS (e.g. secrets committed to build/dist).
        for (const rawRel of tracked.stdout.split("\0")) addRel(rawRel, false);
        for (const rawRel of untracked.stdout.split("\0")) addRel(rawRel, true);
        files.sort((a, b) => a.localeCompare(b));
        const staged = collectStagedDiffEntries(root);
        skippedOversized += staged.skippedOversized;
        return { files, stagedBlobs: staged.blobs, skippedOversized, gitScoped: true };
      }
    } else {
      const ls = gitRun(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
      if (ls.status === 0) {
        for (const rawRel of ls.stdout.split("\0")) addRel(rawRel, true);
        files.sort((a, b) => a.localeCompare(b));
        return { files, stagedBlobs: [], skippedOversized, gitScoped: true };
      }
    }
  }

  const out = [];
  const relOf = p => relative(root, p).split(sep).join("/");
  const gitignored = mode === "quality" ? createGitignoreMatcher(root) : null;
  const walk = dir => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const fp = join(dir, e.name);
      const rel = relOf(fp);
      if (e.isDirectory()) {
        if (isIgnoredRelPath(rel, true)) continue;
        if (gitignored && gitignored(rel, true)) continue;
        walk(fp);
      } else if (e.isFile()) {
        if (!shouldScanFilename(e.name, mode)) continue;
        if (gitignored && gitignored(rel, false)) continue;
        let st;
        try { st = statSync(fp); } catch { continue; }
        if (st.size > MAX_SCAN_BYTES) { skippedOversized++; continue; }
        out.push(fp);
      }
    }
  };
  walk(root);
  return { files: out, stagedBlobs: [], skippedOversized, gitScoped: false };
}

// Each rule reports only its ID, the relative path, the line and a count.
// Matched text is never stored or printed.
const SECRET_RULES = [
  { id: "secret.generic-assignment", rx: /['"]?(?:api[_-]?key|secret|token|passwd|password|pwd)['"]?[ \t]*[:=][ \t]*['"]?[A-Za-z0-9_\-/+=]{16,}/gi },
  { id: "secret.private-key", rx: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g },
  { id: "secret.github-token", rx: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g },
  { id: "secret.openai-token", rx: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g },
  { id: "secret.slack-token", rx: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { id: "secret.aws-access-key", rx: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: "secret.gcp-api-key", rx: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: "secret.jwt", rx: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { id: "secret.url-credential", rx: /\b[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@/gi }
];

function loadEngineeringProfile(root) {
  const file = join(root, "ENGINEERING_PROFILE.yaml");
  if (!isFile(file)) return null;
  try { return parseSimpleYaml(readText(file) ?? ""); } catch { return null; }
}

function contractField(ep, section, key) {
  const sec = ep?.[section];
  return sec && typeof sec === "object" ? (sec[key] ?? null) : null;
}

function checkExceptions(report, ep, rule, findingPath = null) {
  if (rule === "security.secret_scan") return null;
  const exceptions = Array.isArray(ep?.exceptions) ? ep.exceptions : [];
  for (const ex of exceptions) {
    if (!ex || typeof ex !== "object") continue;
    if (String(ex.rule ?? "") !== rule) continue;
    const scope = String(ex.scope ?? "/");
    if (findingPath && scope !== "/" && scope !== findingPath && !findingPath.startsWith(scope.replace(/\/$/, "") + "/")) continue;
    const until = ex.until ? String(ex.until) : null;
    const expired = until && /^\d{4}-\d{2}-\d{2}$/.test(until) && new Date(until) < new Date(new Date().toISOString().slice(0, 10));
    if (expired) { report.add("exception." + ex.id, "FAIL", "exception expired " + until, rule); continue; }
    report.add("exception." + ex.id, "PASS", "exception active for " + rule + " in scope " + scope + " (until " + (until ?? "no expiry") + ")", rule);
    return ex.id;
  }
  return null;
}

class AuditReport {
  constructor(repo) { this.repo = repo; this.checks = []; }
  add(name, status, detail = "", rule = "") { this.checks.push({ name, status, detail, rule }); }
  worst() {
    let worst = "PASS";
    for (const c of this.checks) if ((STATUS_ORDER[c.status] ?? 0) > (STATUS_ORDER[worst] ?? 0)) worst = c.status;
    return worst;
  }
  toJSON() { return { repo: this.repo, checks: this.checks, worst: this.worst() }; }
}

function buildAudit(root) {
  if (!isDir(root)) throw new Error("not a directory: " + root);
  const ep = loadEngineeringProfile(root);
  const tier = String(ep?.project?.tier ?? "B");
  let profiles = ep?.project?.profiles ?? [];
  if (typeof profiles === "string") profiles = profiles.replace(/^\[|\]$/g, "").split(",").map(x => x.trim()).filter(Boolean);
  if (!Array.isArray(profiles)) profiles = [];
  const report = new AuditReport(root);
  const gitInfo = inspectGitRepo(root);
  const upstream = gitInfo.present ? targetRepoState(root).upstream : null;
  const behindKnown = !!(upstream && upstream.behind > 0);
  const add = (n, s, d = "", r = "") => {
    let detail = d;
    if (behindKnown && typeof detail === "string" && /\bmissing\b/i.test(detail)) {
      detail += " Local absence only: checkout is behind the known upstream ref; not proof the file is absent upstream, and not live GitHub state. Do not create a replacement from this warning.";
    }
    report.add(n, s, detail, r);
  };

  add("readme", isFile(join(root, "README.md")) ? "PASS" : "WARN", isFile(join(root, "README.md")) ? "" : "README.md missing");
  for (const [file, rule] of [["AGENTS.md", "governance.agents"], ["CLAUDE.md", "governance.claude"]])
    add(file.toLowerCase(), isFile(join(root, file)) ? "PASS" : "WARN", isFile(join(root, file)) ? "" : file + " missing", rule);
  add("engineering_profile", ep ? "PASS" : "WARN", ep ? "" : "ENGINEERING_PROFILE.yaml missing — tier/profiles unknown", "governance.profile");
  add("git.repo", gitInfo.present ? "PASS" : "WARN", gitInfo.detail);
  if (!gitInfo.present || !upstream) add("git.upstream", "NOT_APPLICABLE", "no local git checkout to compare");
  else if (!upstream.upstreamConfigured) {
    add("git.upstream", "PASS", "no upstream configured; ahead/behind UNKNOWN, not 0. remote freshness UNKNOWN_LOCAL_REF_ONLY", "git.upstream");
  } else if (upstream.ahead == null || upstream.behind == null) {
    add("git.upstream", "WARN", "upstream unknown (detached=" + upstream.detached + ", configured=" + upstream.upstreamConfigured + ", trackingRef=" + upstream.trackingRefPresent + "); not reporting ahead=0 behind=0. remote freshness UNKNOWN_LOCAL_REF_ONLY", "git.upstream");
  } else {
    const stale = upstream.behind > 0 ? " Diagnosis is based on a possibly stale local checkout, not live GitHub." : "";
    add("git.upstream", upstream.behind > 0 ? "WARN" : "PASS",
      "branch=" + (upstream.branch ?? "detached") + " upstream=" + upstream.upstreamRef + " ahead=" + upstream.ahead + " behind=" + upstream.behind + " diverged=" + upstream.diverged + " freshness=" + upstream.remoteFreshness + "." + stale,
      "git.upstream");
  }

  const envExample = join(root, ".env.example");
  let envFiles = [];
  try { envFiles = readdirSync(root).filter(n => n.startsWith(".env") && n !== ".env.example" && isFile(join(root, n))); } catch {}
  if (isFile(envExample)) add("config.env_example", "PASS");
  else if (envFiles.length) add("config.env_example", "FAIL", ".env files exist but no .env.example", "configuration.env_example");
  else add("config.env_example", "NOT_APPLICABLE", "no env config detected");

  const gi = join(root, ".gitignore");
  if (isFile(gi)) {
    const text = readText(gi) ?? "";
    add("git.gitignore", text.includes(".env") ? "PASS" : "WARN", text.includes(".env") ? "" : ".gitignore does not ignore .env");
  } else add("git.gitignore", "WARN", "no .gitignore");

  const qualityFiles = collectRepoFiles(root, { gitInfo, mode: "quality" }).files;
  const securityScan = collectRepoFiles(root, { gitInfo, mode: "security" });

  const testDirs = ["tests", "test", "spec"].filter(d => isDir(join(root, d)));
  const testFiles = qualityFiles.filter(p => /(^|[/\\])test_|_test\.|\.test\.|\.spec\./.test(basename(p)));
  if (testDirs.length || testFiles.length) add("tests.present", "PASS", testFiles.length + " test files found");
  else {
    const q = contractField(ep, "quality", "unit_tests");
    if (q === "not_applicable" || ["C", "D"].includes(tier)) add("tests.present", "NOT_APPLICABLE", "tier C/D or unit_tests not_applicable");
    else add("tests.present", "WARN", "no tests detected", "quality.unit_tests");
  }

  const envKeys = new Set();
  if (isFile(envExample)) for (const line of (readText(envExample) ?? "").split(/\r?\n/)) {
    const m = line.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)=/); if (m) envKeys.add(m[1]);
  }
  const isTestSource = fp => {
    const rel = relative(root, fp).split(sep).join("/");
    return /(?:^|\/)(?:test|tests|spec)\//.test(rel) || /(?:^test_|_test\.|\.test\.|\.spec\.)/.test(basename(fp));
  };

  const aiProfiles = ["ai-application", "rag", "agent"].filter(p => profiles.includes(p));
  const evalDirs = ["evals", "evaluation", "tests/eval", "tests/evals", "benchmark", "benchmarks"].filter(d => isDir(join(root, d)));
  const evalFiles = qualityFiles
    .map(fp => relative(root, fp).split(sep).join("/"))
    .filter(rel => /(?:^|\/)(?:scripts\/eval[^/]*|eval[-_]?replay[^/]*|[^/]*eval[-_]?samples[^/]*)\.(?:py|mjs|js|ts|json|jsonl|ya?ml)$/i.test(rel) ||
      /(?:^|\/)docs\/evidence\/[^/]*eval[^/]*\.json$/i.test(rel));
  const evalHits = [...evalDirs, ...evalFiles];
  if (evalHits.length) {
    add("evals.present", "PASS", "eval artifacts detected: " + evalHits.slice(0, 3).join(", "), "quality.evals");
  } else if (aiProfiles.length) {
    add("evals.present", "WARN", "profiles " + aiProfiles.join(",") + " declared but no evals directory or eval artifacts found", "quality.evals");
  } else if (!ep) {
    add("evals.present", "UNKNOWN", "ENGINEERING_PROFILE.yaml missing and no eval artifacts detected; eval applicability unknown", "quality.evals");
  } else {
    add("evals.present", "NOT_APPLICABLE", "no AI profiles or eval artifacts detected");
  }

  const ciDir = join(root, ".github", "workflows");
  let ciFiles = [];
  try { ciFiles = readdirSync(ciDir).filter(n => /\.ya?ml$/.test(n)); } catch {}
  if (ciFiles.length) add("ci.present", "PASS", ciFiles.length + " workflow(s)");
  else if (["A", "B"].includes(tier)) add("ci.present", "WARN", "no CI workflows — verification not repeatable", "quality.ci");
  else add("ci.present", "NOT_APPLICABLE", "no CI (tier C/D)");

  const customCurrentState = typeof ep?.docs?.current_state === "string" &&
    !isAbsolute(ep.docs.current_state) &&
    !ep.docs.current_state.split(/[\\/]/).includes("..")
    ? [ep.docs.current_state]
    : [];
  const ctRelCandidates = [
    ...customCurrentState,
    "STATE.md", "docs/current-state.md", "docs/reference/current-state.md", "CURRENT_STATE.md",
    "STATUS.md", "docs/STATUS.md", "docs/implementation/STATUS.md"
  ];
  const ctRel = ctRelCandidates.find(rel => isFile(join(root, rel)));
  if (ctRel) {
    const text = readText(join(root, ctRel)) ?? "";
    const m = text.match(/last_verified[:=]\s*(\d{4}-\d{2}-\d{2})/);
    if (!m) add("docs.freshness", "UNKNOWN", ctRel + " found without explicit last_verified: YYYY-MM-DD; freshness unverified", "docs.freshness");
    else {
      const age = Math.floor((Date.now() - Date.parse(m[1] + "T00:00:00Z")) / 86400000);
      if (age > 30 && ["A", "B"].includes(tier)) add("docs.freshness", "WARN", ctRel + " " + age + "d stale", "docs.freshness");
      else add("docs.freshness", "PASS", ctRel + " last_verified " + m[1] + " (" + age + "d)");
    }
  } else {
    const fallbackStatusDoc = qualityFiles
      .map(fp => relative(root, fp).split(sep).join("/"))
      .find(rel => !/^(?:docs\/history|docs\/research|test|tests)\//.test(rel) && /(?:^|\/)(?:STATUS|CURRENT_STATE|STATE)\.md$/i.test(rel));
    if (fallbackStatusDoc) add("docs.freshness", "UNKNOWN", "status doc " + fallbackStatusDoc + " lacks standard current-truth contract; freshness unverified", "docs.freshness");
    else add("docs.freshness", "NOT_APPLICABLE", "no current-truth file");
  }

  const securityExceptions = (Array.isArray(ep?.exceptions) ? ep.exceptions : [])
    .filter(ex => ex && typeof ex === "object" && String(ex.rule ?? "") === "security.secret_scan");
  if (securityExceptions.length)
    add("security.secret_scan_exception", "FAIL", securityExceptions.length + " project exception(s) target security.secret_scan; secret findings cannot be waived", "security.secret_scan");

  const DISALLOWED_SYNTHETIC_EXTS = new Set([".pem", ".key", ".p12", ".pfx", ".ini", ".cfg", ".conf", ".env"]);
  const DISALLOWED_SYNTHETIC_NAMES = new Set([".npmrc", ".pypirc", ".netrc", ".git-credentials", "id_rsa", "id_dsa", "id_ecdsa", "id_ed25519"]);
  const isTestOrDocPath = rel => {
    const clean = rel.replace(/ \(staged(?::\d+)?\)$/, "");
    const base = basename(clean);
    const lowerBase = base.toLowerCase();
    if (lowerBase.startsWith(".env") || /\.env(?:\.|$)/.test(lowerBase)) return false;
    if (DISALLOWED_SYNTHETIC_EXTS.has(extnameLower(lowerBase)) || DISALLOWED_SYNTHETIC_NAMES.has(lowerBase)) return false;
    return /(?:^|\/)(?:test|tests|spec|specs|fixtures|__tests__|docs)\//.test(clean) ||
      /(?:^test_|_test\.|\.test\.|\.spec\.)/.test(base);
  };
  const hasSyntheticFixtureMarker = lineText => /\bxander-ignore:\s*synthetic-fixture\b/i.test(lineText);

  function scanTextForSecrets(text, rel, findings, stats) {
    if (!text) return;
    const safeRel = rel.replace(/[\u0000-\u001f\u007f]/g, "?");
    const testOrDoc = isTestOrDocPath(safeRel);
    const lines = text.split(/\r\n|\r|\n/);
    for (const rule of SECRET_RULES) {
      rule.rx.lastIndex = 0;
      let m;
      while ((m = rule.rx.exec(text))) {
        const line = text.slice(0, m.index).split(/\r\n|\r|\n/).length;
        const lineText = lines[line - 1] ?? "";
        if (testOrDoc && rule.id !== "secret.private-key" && hasSyntheticFixtureMarker(lineText)) {
          stats.syntheticLines.add(safeRel + ":" + line);
          if (!rule.rx.global) break;
          continue;
        }
        findings.push({ rel: safeRel, line, ruleId: rule.id });
        if (!rule.rx.global) break;
      }
    }
  }

  const findings = [];
  const scanStats = { syntheticLines: new Set() };
  for (const fp of securityScan.files) {
    const text = readText(fp);
    scanTextForSecrets(text, relative(root, fp).split(sep).join("/"), findings, scanStats);
  }
  for (const blob of securityScan.stagedBlobs) {
    scanTextForSecrets(blob.text, blob.rel, findings, scanStats);
  }
  findings.sort((a, b) => a.rel.localeCompare(b.rel) || a.line - b.line || a.ruleId.localeCompare(b.ruleId));
  const worktreeCount = securityScan.files.length;
  const stagedCount = securityScan.stagedBlobs.length;
  const scopeSummary = stagedCount
    ? worktreeCount + " working-tree file(s) and " + stagedCount + " staged index entry/entries"
    : worktreeCount + " files";
  const coverage = securityScan.gitScoped
    ? "tracked + staged index + unignored untracked; gitignored untracked excluded, untracked ignored dirs excluded"
    : "no git index; directory ignores only (staged index not applicable)";
  const oversizedNote = securityScan.skippedOversized ? "; skipped " + securityScan.skippedOversized + " oversized file(s) (>2 MiB)" : "";
  const syntheticNote = scanStats.syntheticLines.size
    ? "; skipped " + scanStats.syntheticLines.size + " annotated synthetic fixture line(s) in test/doc paths"
    : "";
  if (findings.length) {
    const byRule = {};
    for (const f of findings) byRule[f.ruleId] = (byRule[f.ruleId] ?? 0) + 1;
    const ruleCounts = Object.keys(byRule).sort().map(k => k + "=" + byRule[k]).join(", ");
    const fileCount = new Set(findings.map(f => f.rel)).size;
    const listed = findings.slice(0, 10).map(f => f.rel + ":" + f.line + " [" + f.ruleId + "]").join("; ");
    const more = findings.length > 10 ? " (+" + (findings.length - 10) + " more)" : "";
    const allInTestOrDoc = findings.every(f => isTestOrDocPath(f.rel));
    const testHint = allInTestOrDoc
      ? "; all findings in test/doc paths (intentional synthetic fixtures may use inline 'xander-ignore: synthetic-fixture')"
      : "";
    add("security.secret_scan", "FAIL", findings.length + " finding(s) in " + fileCount + " file(s) [" + ruleCounts + "]: " + listed + more + oversizedNote + syntheticNote + testHint + "; match text withheld", "security.secret_scan");
  } else if (securityScan.skippedOversized) {
    add(
      "security.secret_scan",
      "UNKNOWN",
      "bounded scan: scanned " + scopeSummary + " (" + coverage + ") with no findings" + syntheticNote + ", but skipped " + securityScan.skippedOversized + " oversized file(s) (>2 MiB); unscanned content not verified",
      "security.secret_scan"
    );
  } else {
    add("security.secret_scan", "PASS", "scanned " + scopeSummary + " (" + coverage + "), no secret-shaped findings" + syntheticNote, "security.secret_scan");
  }

  const readVars = new Set();
  for (const fp of qualityFiles) {
    if (isTestSource(fp)) continue;
    if (![".py", ".go", ".ts", ".js", ".mjs", ".ps1", ".sh"].includes(extnameLower(fp))) continue;
    const text = readText(fp); if (!text) continue;
    const rx = /(?:os\.environ(?:\.get)?|os\.getenv|getenv)\(\s*['"]([A-Z][A-Z0-9_]{2,})['"]|process\.env\.([A-Z][A-Z0-9_]{2,})|\$env:([A-Z][A-Z0-9_]{2,})/g;
    let m; while ((m = rx.exec(text))) readVars.add(m[1] || m[2] || m[3]);
  }
  for (const v of [...readVars]) if (/^(PYTHON|SYSTEM|CI_|GITHUB_|PATH|HOME|USER|TMP|TEMP|APPDATA|LOCALAPPDATA|PROGRAM|COMPUTERNAME|OS|SHELL|TERM|LANG|PWD)/.test(v)) readVars.delete(v);
  if (isFile(envExample)) {
    const undocumented = [...readVars].filter(v => !envKeys.has(v)).sort();
    if (undocumented.length) add("config.env_pairing", "WARN", "read but absent from .env.example: " + undocumented.slice(0, 8).join(", "), "configuration.env_example");
    else add("config.env_pairing", "PASS", envKeys.size + " documented vars consistent with " + readVars.size + " read");
  } else if (readVars.size) {
    const listed = [...readVars].sort().slice(0, 8).join(", ");
    add("config.env_pairing", "UNKNOWN", readVars.size + " env vars read (" + listed + ") but no .env.example to compare", "configuration.env_example");
  }

  const changelog = join(root, "CHANGELOG.md");
  if (tier === "A") {
    if (!isFile(changelog)) add("release.changelog", "WARN", "Tier A without CHANGELOG.md", "release.changelog");
    else if (/\[\d+\.\d+\.\d+\]\s*[-—]\s*\d{4}-\d{2}-\d{2}/.test(readText(changelog) ?? "")) add("release.changelog", "PASS");
    else add("release.changelog", "WARN", "CHANGELOG exists but no [version] - date entries", "release.changelog");
  } else add("release.changelog", "NOT_APPLICABLE", "tier " + tier);

  const migDirs = ["migrations", "alembic", "db/migrations", "backend/alembic", "prisma/migrations", "drizzle"].filter(d => isDir(join(root, d)));
  if (migDirs.length) add("db.migrations", "PASS", "migration handling: " + migDirs[0]);
  else {
    const dbCodeRx = new RegExp(
      "\\b(?:" + ["sqlite" + "3", "sql" + "alchemy", "psy" + "copg2?", "async" + "pg", "better-sqlite" + "3", "mysql\\.connector"].join("|") + ")\\b|\\bCREATE\\s+" + "TABLE\\b",
      "i"
    );
    const dbHits = [];
    for (const cfg of ["alembic.ini", "prisma/schema.prisma", "drizzle.config.ts", "drizzle.config.js", "drizzle.config.mjs"]) {
      if (isFile(join(root, cfg))) dbHits.push(cfg);
    }
    for (const fp of qualityFiles) {
      if (dbHits.length >= 3) break;
      if (isTestSource(fp)) continue;
      const ext = extnameLower(fp);
      if (![".py", ".js", ".mjs", ".ts", ".go", ".sql"].includes(ext)) continue;
      const rel = relative(root, fp).split(sep).join("/");
      if (rel.startsWith("docs/")) continue;
      const text = readText(fp) ?? "";
      if (dbCodeRx.test(text)) dbHits.push(rel);
    }
    if (dbHits.length) add("db.migrations", "UNKNOWN", "DB usage detected (" + dbHits.slice(0, 3).join(", ") + ") without a recognized migrations directory; verify schema migration strategy", "db.migrations");
    else add("db.migrations", "NOT_APPLICABLE", "no DB usage or migrations directory detected");
  }

  const rollbackHits = [];
  for (const fp of qualityFiles) {
    if (extnameLower(fp) !== ".md") continue;
    if (/rollback|回滚/i.test(readText(fp) ?? "")) { rollbackHits.push(relative(root, fp).split(sep).join("/")); if (rollbackHits.length >= 3) break; }
  }
  const needRollback = tier === "A" || profiles.includes("saas") || profiles.includes("infrastructure");
  if (!needRollback) add("ops.rollback", "NOT_APPLICABLE", "tier " + tier + ", profiles " + (profiles.join(",") || "none"));
  else if (rollbackHits.length) add("ops.rollback", "PASS", "rollback documented in: " + rollbackHits.join(", "));
  else add("ops.rollback", "WARN", "no doc mentioning rollback/回滚 found", "operations.rollback_plan");

  for (const check of [...report.checks]) {
    if (["WARN", "FAIL", "UNKNOWN"].includes(check.status) && check.rule && check.rule !== "security.secret_scan") {
      const ex = checkExceptions(report, ep, check.rule);
      if (ex) { check.status = "NOT_APPLICABLE"; check.detail += " — exception " + ex + " applied (repo-wide)"; }
    }
  }

  if (ep && Array.isArray(ep.exceptions)) {
    const knownRules = new Set(report.checks.map(c => c.rule).filter(Boolean));
    const seen = new Set(report.checks.filter(c => c.name.startsWith("exception.")).map(c => c.name.split(".")[1]));
    for (const ex of ep.exceptions) {
      if (!ex || typeof ex !== "object") continue;
      const id = String(ex.id ?? "?");
      if (seen.has(id)) continue;
      const until = ex.until ? String(ex.until) : null;
      if (until && /^\d{4}-\d{2}-\d{2}$/.test(until) && new Date(until) < new Date(new Date().toISOString().slice(0, 10)))
        add("exception." + id, "FAIL", "exception expired " + until, String(ex.rule ?? ""));
      else if (ex.rule && !knownRules.has(String(ex.rule)))
        add("exception." + id, "WARN", "exception references rule '" + ex.rule + "' not checked in this audit", String(ex.rule));
    }
  }

  report.context = { tier, profiles };
  return report;
}

function cmdAudit(argv) {
  const json = argv.includes("--json");
  const repoArg = argv.find(a => !a.startsWith("--")) ?? ".";
  const root = resolve(repoArg);
  if (!isDir(root)) { console.error("FAIL: not a directory: " + root); return 2; }
  const report = buildAudit(root);
  const worst = report.worst();
  if (json) console.log(JSON.stringify(report.toJSON(), null, 2));
  else {
    for (const c of report.checks) console.log(c.status.padEnd(14) + c.name + (c.detail ? " — " + c.detail : ""));
    console.log("\nAUDIT RESULT: " + worst + "  (" + report.checks.length + " checks)");
    if (worst === "UNKNOWN") console.log("NOTE: UNKNOWN is not PASS.");
  }
  return ["PASS", "NOT_APPLICABLE"].includes(worst) ? 0 : (worst === "FAIL" ? 2 : 1);
}

// ---------------------------------------------------------------- brownfield
//
// Read-only navigation over the brownfield capability/tooling catalogue. It does
// not read a target repository, install a tool, or execute anything. The selected
// upstream workflow (from `recommend`) stays authoritative.

function cmdBrownfield(argv) {
  const json = argv.includes("--json");
  let language = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--json") continue;
    if (argv[i] === "--lang" || argv[i] === "--language") {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error("Missing value for --lang");
      const normalized = normalizeLanguage(value);
      if (!normalized) throw new Error("Unknown language: " + value + " (known: " + LANGUAGES.map(l => l.id).join(", ") + ")");
      language = normalized;
      continue;
    }
    throw new Error("Unknown option: " + argv[i]);
  }
  const tools = language ? toolingFor(language) : TOOLING;
  const fitness = language ? fitnessFor(language) : FITNESS_FUNCTIONS;
  const data = {
    status: BROWNFIELD_STATUS,
    boundary: BROWNFIELD_BOUNDARY,
    language,
    capabilities: CAPABILITIES.map(c => ({ id: c.id, name: c.name, nameZh: c.nameZh, tasks: c.tasks, upstreamSkills: c.upstreamSkills })),
    changeClasses: CHANGE_CLASSES,
    tools,
    rejections: TOOL_REJECTIONS,
    fitnessFunctions: fitness,
    sop: BROWNFIELD_SOP
  };
  if (json) { console.log(JSON.stringify(data, null, 2)); return 0; }
  console.log("Brownfield navigation · " + BROWNFIELD_STATUS + (language ? " · language=" + language : ""));
  console.log("> " + BROWNFIELD_BOUNDARY);
  console.log("\nCapabilities (" + CAPABILITIES.length + "):");
  for (const c of CAPABILITIES) console.log("  " + c.id.padEnd(24) + c.nameZh + " · upstream: " + c.upstreamSkills.join(", "));
  console.log("\nChange classes (declare the class before coding):");
  for (const c of CHANGE_CLASSES) console.log("  " + c.id.padEnd(24) + c.name);
  console.log("\nTools" + (language ? " (" + language + ")" : "") + ":");
  for (const t of tools) console.log("  " + t.id.padEnd(26) + t.adoption.padEnd(10) + t.lang.padEnd(11) + t.license + " · " + t.role);
  console.log("\nRejected approaches:");
  for (const r of TOOL_REJECTIONS) console.log("  - " + r.pattern);
  console.log("\nFitness functions" + (language ? " (" + language + ")" : "") + ":");
  for (const f of fitness) console.log("  " + f.lang.padEnd(11) + f.tool.padEnd(22) + f.rule);
  console.log("\nSOP (mapped onto the 11 canonical stages):");
  for (const s of BROWNFIELD_SOP) console.log("  " + s.id + " " + s.title.padEnd(14) + s.mapsTo.join(", "));
  console.log("\nUse: xander recommend --task refactor --scope small --risk low  |  xander playbook brownfield");
  console.log("This command installs nothing and does not scan a target repository.");
  return 0;
}

// ---------------------------------------------------------------- maturity
function cmdMaturity(argv) {
  const json = argv.includes("--json");
  const repoArg = argv.find(a => !a.startsWith("--")) ?? ".";
  const root = resolve(repoArg);
  if (!isDir(root)) { console.error("FAIL: not a directory: " + root); return 2; }
  const report = buildAudit(root);
  const out = maturityReport(report.checks, report.context ?? {});
  if (json) { console.log(JSON.stringify(out, null, 2)); return 0; }
  console.log("MATURITY " + out.level + " / target " + out.target + (out.target_met ? " (met)" : " (gap)"));
  for (const level of MATURITY_LEVELS) {
    const reached = MATURITY_LEVELS.findIndex(l => l.id === level.id) <= MATURITY_LEVELS.findIndex(l => l.id === out.level);
    console.log("  " + (reached ? "✓" : "·") + " " + level.id + " " + level.name + " — " + level.meaning);
  }
  console.log("\nControls:");
  for (const c of out.controls) console.log("  " + (c.met ? "PASS " : "GAP  ") + c.id + (c.met ? "" : " — missing: " + c.missing.join(", ")));
  console.log("\nL6: " + out.l6.status + " — " + out.l6.reason);
  console.log("NOTE: maturity is a gap indicator, not a quality score; not a project or production acceptance.");
  return out.target_met ? 0 : 1;
}

// ---------------------------------------------------------------- playbook

function cmdPlaybook(argv) {
  const json = argv.includes("--json");
  const id = argv.find(a => !a.startsWith("--"));
  if (!id) {
    if (json) { console.log(JSON.stringify(PLAYBOOKS.map(p => ({ id: p.id, name: p.name, profile: p.profile, status: p.status })), null, 2)); return 0; }
    console.log("Engineering playbooks (advisory, not verified):");
    for (const p of PLAYBOOKS) console.log("  " + p.id + " — " + p.name + " [" + p.status + "]");
    console.log("\nUse: xander playbook <id> [--json]");
    return 0;
  }
  const playbook = playbookById(id);
  if (!playbook) { console.error("FAIL: unknown playbook: " + id + " (available: " + PLAYBOOKS.map(p => p.id).join(", ") + ")"); return 2; }
  console.log(json ? JSON.stringify(playbook, null, 2) : playbookMarkdown(playbook));
  return 0;
}

// ---------------------------------------------------------------- method (read-only local entrypoint)
//
// Two complementary surfaces share one command:
//   1. Fixed repository-owned method documents (overview/sources/pilot/design/skills).
//   2. The 8 macro stage / 18 activity compatibility view (activities/matrix/A01..A18).
// Never accept arbitrary paths or URLs.

// Only these fixed repository-owned documents are readable; never accept arbitrary paths or URLs.
const METHOD_DOCUMENTS = Object.freeze({
  overview: "docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md",
  sources: "docs/methods/UPSTREAM-SOURCES.md",
  pilot: "docs/methods/PROJECT-PILOT.md",
  design: "docs/methods/AI-NATIVE-PRODUCT-AGENT-DESIGN.md",
  skills: "docs/methods/SKILL-ENGINEERING-FACTORY.md"
});

const METHOD_ACTIVITY_IDS = new Set(ACTIVITIES.map(a => a.id));
const METHOD_USAGE = "Usage: xander method [overview|sources|pilot|design|skills|activities|matrix|A01..A18] [--json] [--template]";

function cmdMethod(argv) {
  const flags = new Set(["--json", "--template"]);
  const selectors = argv.filter(a => !a.startsWith("--"));
  const unknownFlags = argv.filter(a => a.startsWith("--") && !flags.has(a));
  const json = argv.includes("--json");
  const template = argv.includes("--template");
  if (unknownFlags.length || selectors.length > 1 || (template && selectors.length)) {
    console.error(METHOD_USAGE);
    return 2;
  }
  const id = selectors[0] ?? "overview";

  if (template) { console.log(methodTemplate()); return 0; }

  if (id === "activities") {
    if (json) { console.log(JSON.stringify({ macroStages: MACRO_STAGES, activities: ACTIVITIES }, null, 2)); return 0; }
    console.log("AI-Native Full-Stack Delivery · 8 macro stages / 18 activities");
    for (const m of MACRO_STAGES) console.log("  " + m.id + " " + m.name.padEnd(18) + m.canonicalStages.join(", "));
    console.log("\nActivities:");
    for (const a of ACTIVITIES) console.log("  " + a.id + " " + a.name.padEnd(22) + a.stages.join(", "));
    console.log("\nUse: xander method A01..A18 [--json] | xander method matrix | xander method --template");
    return 0;
  }

  if (id === "matrix") {
    const rows = deliveryMatrix();
    if (json) { console.log(JSON.stringify(rows, null, 2)); return 0; }
    console.log("Stage coverage matrix (canonical 11 stages)");
    for (const [stage, info] of Object.entries(rows))
      console.log("  " + stage.padEnd(16) + (info.macro ?? "—").padEnd(4) + info.activities.join(", "));
    return 0;
  }

  if (METHOD_ACTIVITY_IDS.has(id)) {
    const activity = activityById(id);
    if (json) { console.log(JSON.stringify(activity, null, 2)); return 0; }
    console.log(activity.id + " · " + activity.name);
    console.log("stages: " + activity.stages.join(", "));
    console.log("primary skill: " + activity.primarySkill + " | alternate: " + (activity.alternateSkills.join(", ") || "—"));
    console.log("knowledge: " + activity.knowledge.join("；"));
    console.log("inputs: " + activity.inputs.join("；"));
    console.log("human decisions: " + activity.humanDecisions.join("；"));
    console.log("agent operations: " + activity.agentOperations.join("；"));
    console.log("tools: " + activity.tools.join("；"));
    console.log("outputs: " + activity.outputs.join("；"));
    console.log("happy path: " + activity.happyPath);
    console.log("negative: " + activity.negative);
    console.log("stop conditions: " + activity.stopConditions.join("；"));
    console.log("deterministic controls: " + activity.deterministicControls.join("；"));
    console.log("greenfield: " + activity.greenfield);
    console.log("brownfield: " + activity.brownfield);
    console.log("skill note: " + activity.skillNote);
    return 0;
  }

  if (!Object.hasOwn(METHOD_DOCUMENTS, id)) {
    console.error("FAIL: unknown method selector: " + id + "\n" + METHOD_USAGE);
    return 2;
  }
  const doc = METHOD_DOCUMENTS[id];
  const content = readText(join(ROOT, doc));
  if (content === null) {
    console.error("FAIL: method document missing: " + doc);
    return 2;
  }
  if (json) {
    console.log(JSON.stringify({
      id, name: "AI-Native Spec-Driven Harness & Loop Engineering",
      classification: "LOCAL_SYNTHESIS_NOT_INDUSTRY_STANDARD",
      status: "METHOD_DOCUMENTED_AND_ROUTED",
      pilot_status: "NOT_RUN",
      harness_loop_runner_status: "NOT_IMPLEMENTED",
      third_party_skills_installed: false,
      document: doc,
      content
    }, null, 2));
  } else {
    console.log(content);
  }
  return 0;
}

// ---------------------------------------------------------------- doctor

function cmdDoctor(argv) {
  const json = argv.includes("--json");
  const repoArg = argv.find(a => !a.startsWith("--")) ?? ".";
  const root = resolve(repoArg);
  if (!isDir(root)) { console.error("FAIL: not a directory: " + root); return 2; }
  const findings = [];
  const behindKnown = (targetRepoState(root).upstream?.behind ?? 0) > 0;
  const add = (kind, location, evidence, recommendation) => findings.push({
    kind,
    location,
    evidence: behindKnown && /(link target missing|script does not exist)/i.test(evidence)
      ? evidence + " (local absence only; checkout is behind the known upstream ref, not proof the file is absent upstream)"
      : evidence,
    recommendation
  });

  for (const fp of collectRepoFiles(root, { mode: "quality" }).files) {
    if (extnameLower(fp) !== ".md") continue;
    const text = readText(fp); if (!text) continue;
    const rel = relative(root, fp).split(sep).join("/");
    const rx = /\[[^\]]+\]\(([^)#?]+?)(?:#[^)]*)?\)/g;
    let m;
    while ((m = rx.exec(text))) {
      const target = m[1].trim();
      if (!target || /^(https?:|mailto:|#|claude\.ai)/.test(target)) continue;
      if (/^[A-Z]+[-_a-z0-9]*$/.test(target) || target.includes("<") || target.includes("NNNN") || target.includes("{")) continue;
      const dest = resolve(dirname(fp), target);
      if (!dest.startsWith(root + sep) && dest !== root) continue;
      if (!existsSync(dest)) add("broken-link", rel, "link target missing: " + target, "fix or remove the link");
    }
  }

  for (const name of ["AGENTS.md", "CLAUDE.md", "README.md"]) {
    const f = join(root, name);
    if (!isFile(f)) continue;
    const text = readText(f) ?? "";
    const rx = /(?:```|~~~)(?:powershell|pwsh|sh|bash|shell)?\r?\n([\s\S]*?)(?:```|~~~)/g;
    let m;
    while ((m = rx.exec(text))) {
      for (const line of m[1].split(/\r?\n/)) {
        const mm = line.trim().match(/^(?:python\s+|py\s+)?([\w./\\-]+\.(?:py|ps1|sh))\b/);
        if (!mm) continue;
        const script = mm[1];
        if (!existsSync(join(root, script)) && !existsSync(join(root, script.replace(/\\/g, "/"))))
          add("dead-path", name, "documented script does not exist: " + script, "remove or fix the path");
      }
    }
  }

  for (const rel of ["STATE.md", "docs/current-state.md", "docs/reference/current-state.md"]) {
    const f = join(root, rel);
    if (!isFile(f)) continue;
    const m = (readText(f) ?? "").match(/last_verified[:=]\s*(\d{4}-\d{2}-\d{2})/);
    if (!m) add("stale-truth", rel, "current-truth file has no last_verified date", "add last_verified: YYYY-MM-DD");
    else {
      const age = Math.floor((Date.now() - Date.parse(m[1] + "T00:00:00Z")) / 86400000);
      if (age > 60) add("stale-truth", rel, "last_verified is " + age + "d old (" + m[1] + ")", "re-verify or downgrade the claim");
    }
  }

  const envExample = join(root, ".env.example");
  if (isFile(envExample)) {
    const parseEnvKeys = text => new Set(
      (text ?? "").split(/\r?\n/)
        .filter(l => l.trim() && !l.trim().startsWith("#") && l.includes("="))
        .map(l => l.split("=")[0].trim().replace(/^export\s+/, ""))
        .filter(Boolean)
    );
    const keys = parseEnvKeys(readText(envExample));
    for (const envf of readdirSync(root).filter(n => n.startsWith(".env") && n !== ".env.example" && n !== ".gitignore" && isFile(join(root, n)))) {
      const local = parseEnvKeys(readText(join(root, envf)));
      const missing = [...keys].filter(k => !local.has(k));
      if (missing.length) add("env-drift", envf, "keys in .env.example but missing locally: " + missing.slice(0, 6).join(", "), "copy new keys and set values locally");
    }
  }

  // Harness state is a separate layer: absent configuration is NOT_RUN, not a
  // drift finding, but a connected project with a broken hook/guard is.
  const harness = runHarnessDoctor(root);
  for (const f of harnessDoctorFindings(harness)) findings.push(f);

  if (json) {
    console.log(JSON.stringify({ kind: "XANDER_DOCTOR", target: root, findings, harness }, null, 2));
    return findings.length ? 1 : 0;
  }
  if (!findings.length) {
    console.log("DOCTOR: no drift findings");
    console.log(renderHarnessDoctor(harness));
    return 0;
  }
  console.log("DOCTOR: " + findings.length + " finding(s)\n");
  const byKind = {};
  for (const f of findings) (byKind[f.kind] ??= []).push(f);
  for (const kind of Object.keys(byKind).sort()) {
    console.log("## " + kind + " (" + byKind[kind].length + ")");
    for (const f of byKind[kind].slice(0, 15)) console.log("- [" + f.location + "] " + f.evidence + "\n  recommendation: " + f.recommendation);
    if (byKind[kind].length > 15) console.log("  … and " + (byKind[kind].length - 15) + " more");
    console.log();
  }
  console.log(renderHarnessDoctor(harness));
  return 1;
}

// ---------------------------------------------------------------- validate-registry

function cmdValidateRegistry() {
  const errors = validateCatalog();
  for (const e of errors) console.log("ERROR: " + e);
  if (errors.length) { console.log("\nvalidate-registry: FAIL (" + errors.length + " errors)"); return 2; }
  console.log("validate-registry: PASS (catalog only; capability map is navigation)");
  return 0;
}

// ---------------------------------------------------------------- selftest

function cmdSelftest() {
  const r = spawnSync(process.execPath, ["--test"], { cwd: ROOT, stdio: "inherit", windowsHide: true });
  return r.status ?? 1;
}

// ---------------------------------------------------------------- task

function cmdTask(argv) {
  const json = argv.includes("--json");
  const taskId = argv.find(a => !a.startsWith("--")) ?? "feature";
  const tier = (argv.find(a => a.startsWith("--tier=")) ?? "--tier=B").slice(7);
  const mode = (argv.find(a => a.startsWith("--mode=")) ?? "--mode=new").slice(7);
  const type = (argv.find(a => a.startsWith("--type=")) ?? "--type=mini-program").slice(7);
  const impact = (argv.find(a => a.startsWith("--impact=")) ?? "--impact=unknown").slice(9);
  const route = composeRoute({ type, task: taskId, tier, mode, impact });
  if (json) {
    console.log(JSON.stringify({
      status: route.status,
      task: route.task,
      type: { id: route.type, name: TYPES[route.type].name },
      tier: route.tier,
      mode: route.mode,
      impact: route.impact,
      stack: route.stack,
      profiles: route.profiles,
      stages: route.stages,
      skipped: route.skipped,
      evidence: route.evidence,
      skills: route.skills,
      routeSop: route.routeSop,
      routePack: route.routePack,
      warnings: route.warnings
    }, null, 2));
    return 0;
  }
  console.log("task=" + route.task.id + " (" + route.task.name + ") tier=" + route.tier.id + " mode=" + route.mode + " impact=" + route.impact);
  for (const s of route.stages) console.log(String(s.index).padStart(2, "0") + " " + s.id.padEnd(16) + s.role.padEnd(9) + s.focus);
  console.log("skipped: " + (route.skipped.map(s => s.id).join(", ") || "none"));
  console.log("evidence: " + route.evidence.join(", "));
  console.log("skills: " + route.skills.map(s => s.id).join(", "));
  return 0;
}

function cmdRoutePack(argv) {
  const json = argv.includes("--json");
  const id = argv.find(a => !a.startsWith("--"));
  if (!id) {
    const list = ROUTE_PACK_IDS.map(x => ({ id: x, name: ROUTE_PACKS[x].name, tagline: ROUTE_PACKS[x].tagline }));
    if (json) console.log(JSON.stringify({ status: ROUTE_PACK_STATUS, packs: list }, null, 2));
    else for (const p of list) console.log(p.id.padEnd(14) + p.name + " · " + p.tagline);
    return 0;
  }
  if (!Object.hasOwn(ROUTE_PACKS, id)) {
    console.error("Unknown route pack: " + id + ". Known: " + ROUTE_PACK_IDS.join(", "));
    return 2;
  }
  const pack = routePackFor(id);
  if (json) {
    console.log(JSON.stringify({ status: ROUTE_PACK_STATUS, ...pack }, null, 2));
    return 0;
  }
  const sop = ROUTE_SOPS[id];
  const stageName = sid => STAGES.find(s => s.id === sid)?.name ?? sid;
  console.log(pack.id + " · " + pack.name + " · " + pack.tagline);
  console.log("status: " + ROUTE_PACK_STATUS + " (readiness is PREFLIGHT, not a stage)");
  console.log("\nreadiness:");
  for (const r of pack.readiness)
    console.log("  [" + (r.blocking ? "BLOCKING" : "ADVISORY") + "] " + r.item + " · " + r.owner + " · " + r.evidence);
  console.log("\nstages:");
  for (const f of pack.stageFlow)
    console.log("  " + f.stage.padEnd(16) + f.actions.join("；") + " | skills: " + stageSkillsFor(f.stage).join(", "));
  console.log("\ngates:");
  for (const g of pack.gatePlan)
    console.log("  " + g.stage.padEnd(16) + sop.gates[g.gateIndex] + " | evidence: " + g.evidence);
  console.log("\nnegative cases:");
  for (const n of pack.negativeCases) console.log("  " + stageName(n.stage) + ": " + n.scenario + " -> " + n.expected);
  console.log("\nskills: core=" + pack.skillEmphasis.core.join(","));
  console.log("        strengthen=" + pack.skillEmphasis.strengthen.join(","));
  console.log("        reference=" + pack.skillEmphasis.reference.join(","));
  return 0;
}

// ---------------------------------------------------------------- assemble

// ---------------------------------------------------------------- method / matrix / delivery / skills-matrix

function methodTemplate() {
  const lines = [
    "# AI-Native Full-Stack Delivery · 8 宏阶段 × 18 活动 × 11 权威阶段", "",
    "> 兼容视图，不是第二套生命周期。权威阶段仍来自 src/catalog.mjs。", "",
    "## 宏阶段", "",
    "| 宏阶段 | 名称 | 权威阶段 |", "|---|---|---|",
    ...MACRO_STAGES.map(m => "| " + m.id + " | " + m.name + " | " + m.canonicalStages.join(", ") + " |"),
    "", "## 18 项活动", "",
    "| ID | 活动 | 权威阶段 | 主用 Skill | 替代 Skill |", "|---|---|---|---|---|",
    ...ACTIVITIES.map(a => "| " + a.id + " | " + a.name + " | " + a.stages.join(", ") + " | " + a.primarySkill + " | " + (a.alternateSkills.join(", ") || "—") + " |"),
    "", "## 覆盖矩阵", "",
    "| 权威阶段 | 宏阶段 | 活动 |", "|---|---|---|"
  ];
  const rows = deliveryMatrix();
  for (const [stage, info] of Object.entries(rows))
    lines.push("| " + stage + " | " + (info.macro ?? "—") + " | " + (info.activities.join(", ") || "—") + " |");
  lines.push("", "所有活动均为草案映射；真实执行证据留在目标项目。", "");
  return lines.join("\n");
}

function cmdMatrix(argv) {
  const json = argv.includes("--json");
  const rows = deliveryMatrix();
  if (json) { console.log(JSON.stringify(rows, null, 2)); return 0; }
  console.log("Stage coverage matrix (canonical 11 stages)");
  for (const [stage, info] of Object.entries(rows))
    console.log("  " + stage.padEnd(16) + (info.macro ?? "—").padEnd(4) + info.activities.join(", "));
  return 0;
}

function cmdDelivery(argv) {
  const json = argv.includes("--json");
  const data = {
    deliveryStates: DELIVERY_STATES,
    loopPhases: LOOP_PHASES,
    terminalStates: LOOP_TERMINAL_STATES,
    loopDefaults: LOOP_DEFAULTS,
    ticketContractFields: TICKET_CONTRACT_FIELDS,
    ticketContractStatus: TICKET_CONTRACT_STATUS,
    acceptanceTestPolicy: ACCEPTANCE_TEST_POLICY,
    platformBranches: PLATFORM_BRANCHES,
    aiOverlay: AI_OVERLAY,
    crosswalk: SDLC_CROSSWALK,
    learningPath: LEARNING_PATH,
    learningPathTickets: learningPathTickets()
  };
  if (json) { console.log(JSON.stringify(data, null, 2)); return 0; }
  console.log("Commercial delivery states (forward-only):");
  for (const s of DELIVERY_STATES) console.log("  " + s.id.padEnd(18) + s.name + " — " + s.cannotSubstitute);
  console.log("\nBounded loop: " + LOOP_PHASES.join(" → "));
  console.log("Terminal states: " + LOOP_TERMINAL_STATES.map(t => t.id + "(" + t.evidenceState + ")").join(", "));
  console.log("Defaults: " + LOOP_DEFAULTS.maxAttemptsPerTicket + " attempts/ticket, " + LOOP_DEFAULTS.maxReviewFixRounds + " review-fix rounds, maxParallel=" + LOOP_DEFAULTS.maxParallelTickets);
  console.log("\nTicket contract: " + TICKET_CONTRACT_STATUS.status);
  console.log("Fields: " + TICKET_CONTRACT_FIELDS.join(", "));
  console.log("\nPlatform branches: " + PLATFORM_BRANCHES.map(b => b.id).join(", "));
  console.log("AI overlay: " + AI_OVERLAY.capabilities.join(", ") + " — " + AI_OVERLAY.rule);
  return 0;
}

function cmdSkillsMatrix(argv) {
  const json = argv.includes("--json");
  const data = {
    capabilityMap: SKILLS.map(s => ({ id: s.id, status: s.status, license: s.license, lifecycle_stage: s.lifecycle_stage })),
    external: EXTERNAL_SKILLS,
    verificationLayers: SKILL_VERIFICATION_LAYERS,
    policy: SKILL_RELATION_POLICY,
    learningPath: LEARNING_PATH
  };
  if (json) { console.log(JSON.stringify(data, null, 2)); return 0; }
  console.log("Capability map (navigation only; no bundled files, no installer):");
  for (const s of SKILLS) console.log("  " + s.id.padEnd(22) + s.status + " · " + s.lifecycle_stage);
  console.log("\nExternal candidates (not vendored; user-explicit trigger only):");
  for (const x of EXTERNAL_SKILLS) console.log("  " + x.id.padEnd(28) + x.version.padEnd(10) + x.license + " · " + x.verification);
  console.log("\nVerification layers are separate: " + SKILL_VERIFICATION_LAYERS.join(" → "));
  console.log("Policy: one primary owner per activity; " + SKILL_RELATION_POLICY.note);
  return 0;
}

// ---------------------------------------------------------------- native progress

function cmdStatus(argv) {
  let target = ".";
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--json") continue;
    if (argv[i] === "--target") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error("Missing value for --target");
      target = argv[++i];
      continue;
    }
    throw new Error("Unknown option: " + argv[i]);
  }
  const root = resolve(target);
  if (!existsSync(root) || !isDir(root)) throw new Error("Target does not exist: " + root);
  const git = targetRepoState(root);
  const clean = git.dirty === null ? null : !git.dirty;
  const workflows = [...aiHeroProgress(root), ...specKitProgress(root)];
  const out = { kind: "NATIVE_PROGRESS", target: root, git: { ...git, clean }, workflows };
  if (argv.includes("--json")) { console.log(JSON.stringify(out, null, 2)); return 0; }
  console.log("Native progress: " + root);
  console.log("Git: " + (git.isGitRoot
    ? "repo · " + (clean === null ? "unknown" : clean ? "clean" : "dirty") + " · HEAD " + (git.headSha ?? "UNKNOWN")
    : "no repo"));
  if (!workflows.length) {
    console.log("\nNo native AI Hero or Spec Kit project found. Expected .scratch/<feature>/ or specs/<n>-<feature>/.");
    return 0;
  }
  for (const w of workflows) {
    console.log("\n[" + w.workflow + "] " + w.feature);
    if (w.goal) console.log("goal: " + w.goal);
    console.log("done: " + w.done.length + " · pending: " + w.pending.length + " · blocked: " + w.blocked.length);
    if (w.pending.length) console.log("pending: " + w.pending.map(p => p.title ?? p.file).slice(0, 5).join(" | "));
    if (w.blocked.length) console.log("blocked: " + w.blocked.map(b => (b.title ?? b.file) + " (" + b.blockedBy + ")").join(" | "));
    console.log("next: " + (w.next?.title ?? "none"));
  }
  return 0;
}

// ---------------------------------------------------------------- main

function usage() {
  return [
    "Xander · X-SuperPlay Dev Workbench CLI (Node, offline)",
    "",
    "  xander init <path> --profile a,b --tier A|B|C|D [--task feature] [--mode new|existing] [--name <name>] [--dry-run]",
    "  xander audit [path] [--json]",
    "  xander doctor [path]",
    "  xander maturity [path] [--json]",
    "  xander playbook [id] [--json]",
    "  xander brownfield [--lang python|javascript|java|go|csharp|rust] [--json]",
    "  xander method [overview|sources|pilot|design|skills|activities|matrix|A01..A18] [--json] [--template]",
    "  xander validate-registry",
    "  xander selftest",
    "  xander task <task-id> [--tier=A] [--mode=new] [--type=saas] [--impact=unknown|docs|deterministic|contract|state|security|model-behavior] [--json]",
    "  xander route-pack [saas|enterprise|mini-program|app] [--json]",
    "  xander matrix [--json]",
    "  xander delivery [--json]",
    "  xander skills-matrix [--json]",
    "  xander version",
    "  xander recommend --task <id> [--scope small|feature|large] [--risk low|medium|high] [--mode new|existing] [--type <type>]",
    "                   [--language <lang>] [--text <intent>] [--traceability] [--new-product]",
    "                   [--workflow direct|ai-hero|spec-kit|specialist] [--json]",
    "  --workflow pins the decision; it is reported as an override only when it differs from the rules.",
    "  xander upstream plan|install [--task <id>] [--scope small|feature|large] [--risk low|medium|high] [--workflow <id>] --target <dir> --agent claude-code|codex [--apply --confirm-reviewed] [--json]",
    "  xander upstream restore --target <dir> --agent claude-code|codex [--apply --confirm-reviewed] [--json]",
    "  xander status --target <dir> [--json]",
    "  xander guard --target <dir> --operation <op> [--path <p>]... [--command <c>]... [--json]",
    "               exit 0 ALLOW · 10 DENY · 20 REQUIRE_OWNER_DECISION · 30 CONTRACT_ERROR · 2 INVALID_INPUT",
    "  xander connect [plan|status|apply|update|uninstall|authorize] --target <dir> [--apply] [--json]",
    "  xander evidence audit --target <dir> --evidence <file> --baseline <sha> [--candidate <sha>] [--json]",
    "  xander governance --base <sha> --head <sha> [--manifest <file>] [--json]",
    "  xander doctor [path] [--json]   includes harness state (READY/PARTIAL/BLOCKED/NOT_RUN)",
    "  xander plan --target <dir> [--type <t>] [--task <id>] [--tier A|B|C|D] [--mode new|existing]",
    "              [--scope small|feature|large] [--risk low|medium|high] [--impact <scope>] [--agent <id>]",
    "              [--workflow <id>] [--requirement approved|draft|unknown] [--requirement-ref <id>]...",
    "              [--ledger <path>] [--evidence <file>] [--reviewer <id>] [--implementer <id>]",
    "              [--release-authorized] [--budget-exhausted] [--json]",
    "",
    "Fallback without npm link: `node <workbench>/tools/xander.mjs <command>` or `npm run xander -- <command>`.",
    "Default commands do not use the network. init never overwrites existing files.",
    "New work uses recommend, upstream install, and status.",
    "upstream install uses the pinned official installer and only after --apply --confirm-reviewed."
  ].join("\n");
}

export function main(argv = process.argv.slice(2)) {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === "--help" || cmd === "-h") { console.log(usage()); return 0; }
  switch (cmd) {
    case "init": return cmdInit(rest);
    case "audit": return cmdAudit(rest);
    case "doctor": return cmdDoctor(rest);
    case "maturity": return cmdMaturity(rest);
    case "playbook": return cmdPlaybook(rest);
    case "brownfield": return cmdBrownfield(rest);
    case "method": return cmdMethod(rest);
    case "validate-registry": return cmdValidateRegistry(rest);
    case "selftest": return cmdSelftest(rest);
    case "task": return cmdTask(rest);
    case "route-pack": return cmdRoutePack(rest);
    case "matrix": return cmdMatrix(rest);
    case "delivery": return cmdDelivery(rest);
    case "skills-matrix": return cmdSkillsMatrix(rest);
    case "recommend": return runRecommendCli(rest);
    case "upstream": return runUpstreamCli(rest);
    case "status": return cmdStatus(rest);
    case "plan": return runPlanCli(rest);
    case "guard": return runGuardCli(rest);
    case "connect": return runConnectCli(rest);
    case "evidence": return runEvidenceCli(rest);
    case "governance": return runGovernanceCli(rest);
    case "version": console.log(RUNTIME.name + " " + RUNTIME.version); return 0;
    default: console.error("Unknown command: " + cmd + "\n\n" + usage()); return 2;
  }
}

function isDirectExecution(metaUrl) {
  if (!process.argv[1]) return false;
  const self = fileURLToPath(metaUrl);
  try {
    return realpathSync(process.argv[1]) === realpathSync(self);
  } catch {
    return resolve(process.argv[1]) === self;
  }
}

if (isDirectExecution(import.meta.url)) {
  try { process.exitCode = main(); }
  catch (e) { console.error("ERROR: " + e.message); process.exitCode = 2; }
}

// b2 governance probe: unauthorized protected-file change
