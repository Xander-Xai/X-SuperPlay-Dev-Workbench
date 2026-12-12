#!/usr/bin/env node
// Node-side composition for `xander plan`: reads the target's real state
// (read-only), composes the route and workflow recommendation with existing
// pure modules, and emits the agent execution contract. Nothing here executes
// a workflow, installs a tool, or writes to the target.
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { ADDONS, STACKS, TASK_IDS, TIERS, TYPES } from "../src/catalog.mjs";
import { composeRoute, IMPACT_SCOPES, normalizeImpact } from "../src/routing.mjs";
import { recommend, upstreamInstallCommand, AGENTS as OSS_AGENTS } from "../src/oss-first.mjs";
import { normalizeEvidenceReport } from "../src/evidence.mjs";
import { buildAgentContract, validateAgentContract, renderAgentContractText } from "../src/agent-contract.mjs";
import { aiHeroProgress, issueTrackerProgress, specKitProgress, targetRepoState } from "./native-progress.mjs";
import { snapshotTarget, specKitIntegrationOk } from "./oss-install.mjs";
import { inspectTargetStack } from "./project-probe.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MAX_EVIDENCE_BYTES = 2 * 1024 * 1024;

const PLAN_FLAGS = new Set([
  "--target", "--type", "--task", "--tier", "--mode", "--scope", "--risk", "--impact",
  "--agent", "--workflow", "--requirement", "--requirement-ref", "--ledger", "--evidence",
  "--reviewer", "--implementer", "--addons", "--issues"
]);
const PLAN_BOOLS = new Set(["--json", "--release-authorized", "--budget-exhausted", "--no-progress", "--traceability", "--new-product"]);

const readMaybe = p => { try { return readFileSync(p, "utf8"); } catch { return null; } };

function workbenchSha() {
  const r = spawnSync("git", ["-C", ROOT, "rev-parse", "HEAD"], { encoding: "utf8", windowsHide: true });
  return r.status === 0 ? r.stdout.trim() : "UNKNOWN";
}

export function parsePlanArgs(argv = []) {
  const opts = {
    target: ".", type: null, task: "feature", tier: "B", mode: null, scope: null, risk: null,
    impact: "unknown", agent: "claude-code", workflow: null, requirement: "unknown",
    requirementRefs: [], addons: [], ledger: null, evidence: null, reviewer: null, implementer: null, issues: null,
    json: false, releaseAuthorized: false, budgetExhausted: false, noProgress: false,
    traceability: false, newProduct: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (PLAN_BOOLS.has(a)) {
      const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      opts[key] = true;
      continue;
    }
    if (!PLAN_FLAGS.has(a)) throw new Error("Unknown option: " + a);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error("Missing value for " + a);
    i++;
    switch (a) {
      case "--target": opts.target = value; break;
      case "--type": opts.type = value; break;
      case "--task": opts.task = value; break;
      case "--tier": opts.tier = value; break;
      case "--mode": opts.mode = value; break;
      case "--scope": opts.scope = value; break;
      case "--risk": opts.risk = value; break;
      case "--impact": opts.impact = value; break;
      case "--agent": opts.agent = value; break;
      case "--workflow": opts.workflow = value; break;
      case "--requirement": opts.requirement = value; break;
      case "--requirement-ref": opts.requirementRefs.push(value); break;
      case "--ledger": opts.ledger = value; break;
      case "--evidence": opts.evidence = value; break;
      case "--reviewer": opts.reviewer = value; break;
      case "--implementer": opts.implementer = value; break;
      case "--addons": opts.addons = value.split(",").map(x => x.trim()).filter(Boolean); break;
      case "--issues": opts.issues = value; break;
      default: throw new Error("Unhandled option " + a);
    }
  }
  if (!TASK_IDS.includes(opts.task)) throw new Error("Unknown task: " + opts.task + " (known: " + TASK_IDS.join(", ") + ")");
  if (!Object.hasOwn(TIERS, opts.tier)) throw new Error("Tier must be A|B|C|D");
  if (opts.type !== null && !Object.hasOwn(TYPES, opts.type)) throw new Error("Unknown type: " + opts.type);
  if (opts.mode !== null && !["new", "existing"].includes(opts.mode)) throw new Error("Mode must be new|existing");
  if (opts.scope !== null && !["small", "feature", "large"].includes(opts.scope)) throw new Error("Unknown scope: " + opts.scope);
  if (opts.risk !== null && !["low", "medium", "high"].includes(opts.risk)) throw new Error("Unknown risk: " + opts.risk);
  if (!IMPACT_SCOPES.includes(opts.impact)) throw new Error("Unknown impact: " + opts.impact + " (known: " + IMPACT_SCOPES.join(", ") + ")");
  if (!Object.hasOwn(OSS_AGENTS, opts.agent)) throw new Error("Unsupported agent: " + opts.agent + " (supported: " + Object.keys(OSS_AGENTS).join(", ") + ")");
  if (!["approved", "draft", "unknown"].includes(opts.requirement))
    throw new Error("--requirement must be approved|draft|unknown");
  const unknownAddons = opts.addons.filter(a => !ADDONS.some(x => x.id === a));
  if (unknownAddons.length)
    throw new Error("Unknown addon(s): " + unknownAddons.join(", ") + " (known: " + ADDONS.map(x => x.id).join(", ") + ")");
  return opts;
}

function inferMode(target, git) {
  if (existsSync(join(target, ".scratch")) || existsSync(join(target, "specs"))) return "existing";
  return git.headSha !== "UNKNOWN" ? "existing" : "new";
}

export function resolveInputPath(target, rawPath, label) {
  if (typeof rawPath !== "string" || !rawPath.trim() || rawPath.includes("\0"))
    throw new Error(label + " path must be a non-empty string");
  return resolve(target, rawPath);
}

function ledgerInfo(target, ledgerPath) {
  if (!ledgerPath) return null;
  const path = resolveInputPath(target, ledgerPath, "ledger");
  let exists = false;
  let nonEmpty = false;
  let title = null;
  let summary = null;
  try {
    const st = lstatSync(path);
    exists = st.isFile() && !st.isSymbolicLink();
    if (exists && st.size <= MAX_EVIDENCE_BYTES) {
      const text = readMaybe(path) ?? "";
      nonEmpty = text.trim().length > 0;
      title = (text.match(/^#\s+(.+)$/m) ?? [])[1]?.trim().slice(0, 200) ?? null;
      if (nonEmpty) {
        const lines = text.split(/\r?\n/).length;
        const headings = [...text.matchAll(/^#{1,3}\s+(.+)$/gm)]
          .map(m => m[1].trim().slice(0, 120))
          .filter(Boolean)
          .slice(0, 12);
        summary = {
          mode: "READ_ONLY_INDEX_NOT_PARSED",
          authoritative: false,
          verifiedInferred: 0,
          bytes: st.size,
          lines,
          headings
        };
      }
    } else {
      nonEmpty = exists && st.size > 0;
    }
  } catch { exists = false; }
  return { path, exists, nonEmpty, title, ...(summary ? { summary } : {}) };
}

function loadEvidence(target, evidencePath) {
  const path = resolveInputPath(target, evidencePath, "evidence");
  let raw;
  try {
    const st = statSync(path);
    if (!st.isFile()) throw new Error("evidence path is not a file");
    if (st.size > MAX_EVIDENCE_BYTES) throw new Error("evidence file exceeds 2 MiB");
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new Error("Cannot read evidence report: " + e.message);
  }
  return { report: normalizeEvidenceReport(raw), source: path };
}

// Imported evidence is untrusted input, never part of the candidate. It must
// live outside the target or in a Git-ignored path; any uncommitted path in the
// target, including the evidence file itself, means the worktree is not HEAD.

// Detect the project's existing main workflow from persisted artifacts so a new
// session continues it instead of silently re-selecting from heuristics. A
// project with two footprints is an explicit conflict, never an automatic pick.
function detectExistingWorkflow(target, snap, nativeWorkflows) {
  const signals = [];
  if (nativeWorkflows.some(w => w.workflow === "ai-hero") || snap.hasAiHeroLock === true)
    signals.push("ai-hero");
  if (nativeWorkflows.some(w => w.workflow === "spec-kit") || snap.specKitPresent === true || existsSync(join(target, ".specify")))
    signals.push("spec-kit");
  const unique = [...new Set(signals)];
  if (unique.length === 0) return null;
  if (unique.length > 1) return { conflict: true, workflows: unique };
  return { conflict: false, workflow: unique[0] };
}

function workflowState(target, agent, workflowId, selection, nativeWorkflows = [], snapshot = null) {
  const hostSkillDirPath = join(target, OSS_AGENTS[agent].skillDir);
  let hostDirPresent = false;
  try { hostDirPresent = readdirSync(hostSkillDirPath).length > 0; } catch { hostDirPresent = false; }
  const hostSkillDir = { path: OSS_AGENTS[agent].skillDir, present: hostDirPresent };
  const installCommand = upstreamInstallCommand(selection, agent, "<target>") || null;
  if (workflowId === "direct" || workflowId === "specialist")
    return { id: workflowId, installState: "NOT_REQUIRED", installCommand: null, agent, hostSkillDir };
  if (workflowId === "ai-hero") {
    const snap = snapshot ?? snapshotTarget(target, ROOT, "NOT_RUN", agent);
    const nativePresent = nativeWorkflows.some(w => w.workflow === "ai-hero");
    const installState = snap.lockIntegrity === "PASS" ? "FILES_VERIFIED"
      : snap.hasAiHeroLock || nativePresent ? "FILES_PRESENT" : "NOT_INSTALLED";
    return { id: workflowId, installState, installCommand, agent, hostSkillDir };
  }
  if (workflowId === "spec-kit") {
    const complete = specKitIntegrationOk(target, agent, process.platform);
    const nativePresent = nativeWorkflows.some(w => w.workflow === "spec-kit");
    const installState = complete ? "INTEGRATION_PRESENT"
      : existsSync(join(target, ".specify")) || nativePresent ? "FILES_PRESENT" : "NOT_INSTALLED";
    return { id: workflowId, installState, installCommand, agent, hostSkillDir };
  }
  return { id: workflowId, installState: "UNKNOWN", installCommand, agent, hostSkillDir };
}

// Compose the read-only inputs shared by `plan` and `guard`. Both consumers
// must see the same route, requirement, native progress and evidence; only the
// decision layer differs.
export function buildPlanInputs(opts) {
  const target = resolve(opts.target);
  if (!existsSync(target) || !lstatSync(target).isDirectory())
    throw new Error("Target must be an existing directory: " + target);
  const git = targetRepoState(target);
  const mode = opts.mode ?? inferMode(target, git);
  const type = opts.type ?? "mini-program";
  const observed = inspectTargetStack(target);
  const applicableStack = observed.stack && STACKS.some(s => s.id === observed.stack && s.appliesTo.includes(type))
    ? observed.stack
    : null;
  const routeOpts = {
    type, task: opts.task, tier: opts.tier, mode, impact: normalizeImpact(opts.impact),
    addons: opts.addons
  };
  const noteParts = [];
  if (applicableStack) {
    routeOpts.stack = applicableStack;
    if (observed.hasDeclaredProfiles) routeOpts.profiles = observed.profiles;
  } else if (type === "app" && (observed.hasDeclaredProfiles ||
      (observed.language && !["dart", "kotlin", "swift", "objective-c"].includes(observed.language)))) {
    routeOpts.stack = null;
    routeOpts.profiles = observed.hasDeclaredProfiles ? observed.profiles : ["backend"];
    noteParts.push("Observed target stack/profile (" + (observed.language ?? "declared") + ") has no mobile/flutter markers; skipped default flutter stack for --type app.");
  } else if (type === "mini-program" && (observed.hasDeclaredProfiles ||
      (observed.language && !["javascript", "typescript"].includes(observed.language)))) {
    routeOpts.stack = null;
    routeOpts.profiles = observed.hasDeclaredProfiles ? observed.profiles : [];
    noteParts.push("Observed target stack/profile (" + (observed.language ?? "declared") + ") has no mini-program markers; skipped default mini-native stack.");
  } else if (observed.hasDeclaredProfiles) {
    routeOpts.profiles = observed.profiles;
  }
  if (observed.unknownProfiles?.length) {
    noteParts.push("Ignored unknown profile(s) in ENGINEERING_PROFILE.yaml: " + observed.unknownProfiles.join(", "));
  }
  if (noteParts.length) routeOpts.stackNote = noteParts.join(" ");
  const route = composeRoute(routeOpts);
  const issues = opts.issues ? issueTrackerProgress(resolveInputPath(target, opts.issues, "issues")) : [];
  const native = { workflows: [...aiHeroProgress(target), ...specKitProgress(target), ...issues] };
  const snap = snapshotTarget(target, ROOT, "NOT_RUN", opts.agent);
  const detected = detectExistingWorkflow(target, snap, native.workflows);
  // Two footprints are only ambiguous without an explicit choice. An explicit
  // --workflow resolves the conflict; without one, fail closed.
  if (detected?.conflict && !opts.workflow) {
    throw new Error("Multiple existing workflows detected in target (" + detected.workflows.join(", ") +
      "); pass --workflow to choose one or remove the conflicting footprint. Refusing to switch silently.");
  }
  const recovering = !opts.workflow && detected !== null;
  const detectedWorkflow = detected?.conflict ? null : (detected?.workflow ?? null);
  const selection = recommend({
    task: opts.task, mode, scope: opts.scope, risk: opts.risk,
    traceability: opts.traceability, newProduct: opts.newProduct,
    workflow: recovering ? detected.workflow : opts.workflow,
    recovered: recovering
  });
  if (selection.status !== "CANDIDATE") {
    throw new Error("Workflow selection blocked: " + selection.reason);
  }
  selection.existingWorkflow = detectedWorkflow;
  selection.conflictWithExisting = !!opts.workflow && detected !== null &&
    (detected.conflict === true || detected.workflow !== opts.workflow);
  const wfState = workflowState(target, opts.agent, selection.workflow, selection, native.workflows, snap);
  const ledger = ledgerInfo(target, opts.ledger);
  // Only the selected primary workflow's native tasks (plus an explicitly
  // supplied issue export) are authoritative. Other historical footprints stay
  // on disk for recovery, but they must not pollute the current task counts,
  // dependencies or next-step decision.
  const authoritativeWorkflows = native.workflows.filter(w =>
    w.workflow === "issue-tracker" ||
    (selection.workflow === "ai-hero" && w.workflow === "ai-hero") ||
    (selection.workflow === "spec-kit" && w.workflow === "spec-kit"));
  const ignoredWorkflows = [...new Set(native.workflows
    .filter(w => !authoritativeWorkflows.includes(w))
    .map(w => w.workflow))];
  let evidence = null;
  let evidenceSource = null;
  if (opts.evidence) {
    const loaded = loadEvidence(target, opts.evidence);
    evidence = loaded.report;
    evidenceSource = loaded.source;
  }
  const targetState = {
    path: target,
    gitRoot: git.gitRoot,
    headSha: git.headSha,
    dirty: git.dirty,
    isGitRoot: git.isGitRoot,
    upstream: git.upstream ?? null,
    observed: {
      language: observed.language,
      stack: observed.stack,
      profiles: observed.profiles,
      hasEngineeringProfile: observed.hasEngineeringProfile,
      detectedLanguages: observed.detectedLanguages
    }
  };
  return {
    target,
    route,
    selection,
    targetState,
    wfState,
    ledger,
    native: { workflows: authoritativeWorkflows, ignored: ignoredWorkflows },
    evidence,
    evidenceSource
  };
}

export function buildPlan(input = {}) {
  const opts = input.opts ?? parsePlanArgs(input.argv ?? []);
  const inputs = buildPlanInputs(opts);
  const contract = buildAgentContract({
    route: inputs.route,
    recommendation: inputs.selection,
    targetState: inputs.targetState,
    workflowState: inputs.wfState,
    requirement: {
      status: opts.requirement,
      refs: opts.requirementRefs,
      ledger: inputs.ledger
    },
    native: inputs.native,
    evidence: inputs.evidence,
    evidenceSource: inputs.evidenceSource,
    options: {
      scope: opts.scope, risk: opts.risk, reviewer: opts.reviewer, implementer: opts.implementer,
      agent: opts.agent,
      releaseAuthorized: opts.releaseAuthorized, budgetExhausted: opts.budgetExhausted,
      noProgress: opts.noProgress
    },
    workbenchRoot: ROOT,
    workbenchSha: workbenchSha()
  });
  const errors = validateAgentContract(contract);
  return { contract, errors };
}

export function runPlanCli(argv, io = {}) {
  const log = io.log || console.log;
  const error = io.error || console.error;
  try {
    if (argv.includes("--help")) {
      log(planUsage());
      return 0;
    }
    const opts = parsePlanArgs(argv);
    const { contract, errors } = buildPlan({ opts });
    if (errors.length) {
      for (const e of errors) error("CONTRACT ERROR: " + e);
      return 2;
    }
    if (opts.json) log(JSON.stringify(contract, null, 2));
    else log(renderAgentContractText(contract));
    return 0;
  } catch (e) {
    error("ERROR: " + e.message);
    return 2;
  }
}

export function planUsage() {
  return [
    "xander plan --target <dir> [options]",
    "",
    "Reads the target project read-only and emits an agent execution contract",
    "(AGENT_EXECUTION_CONTRACT v1). It never installs, runs a workflow or writes.",
    "",
    "  --target <dir>            target project (default .)",
    "  --type <t>                saas|enterprise|mini-program|app (default mini-program)",
    "  --task <id>               one of the 13 task types (default feature)",
    "  --tier A|B|C|D            engineering tier (default B)",
    "  --mode new|existing       inferred from the target when omitted",
    "  --scope small|feature|large --risk low|medium|high",
    "  --traceability / --new-product   workflow-selection inputs for spec-kit",
    "  --addons ai-application,rag,agent,payments   AI overlay / payment obligations",
    "  --impact unknown|docs|deterministic|contract|state|security|model-behavior",
    "  --agent claude-code|codex  host that will run the workflow (default claude-code)",
    "  --workflow <id>           pin direct|ai-hero|spec-kit|specialist; omit to recover the project's existing workflow (never silently switched)",
    "  --requirement approved|draft|unknown   approval state (default unknown → clarification)",
    "  --requirement-ref <id>    repeatable requirement/AC reference",
    "  --ledger <path>           Owner-specified governance ledger (relative to target or absolute); missing → BLOCKED",
    "  --evidence <file>         import a LOCAL_EVIDENCE_REPORT JSON (read-only, untrusted; relative to target or absolute);",
    "                            keep outside target or in a Git-ignored path; see docs/CLI_REFERENCE.md for full schema",
    "  --issues <export.json>    read-only local export of a remote issue tracker (no network, no credentials;",
    "                            relative to target or absolute); array or {issues:[{id,title,state,blockedBy}]}",
    "  --reviewer <id> --implementer <id>   independent review identity",
    "  --release-authorized / --budget-exhausted / --no-progress   explicit human decisions",
    "  --json                    machine-readable contract",
    "",
    "Exit 0: contract produced (a blocking decision is still exit 0). Exit 2: invalid input.",
    "The contract is advisory guidance, not authorization or runtime enforcement."
  ].join("\n");
}
