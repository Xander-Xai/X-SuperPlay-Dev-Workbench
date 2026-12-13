#!/usr/bin/env node
// `xander connect`: diagnose, dry-run, apply, status, update, uninstall and
// authorize a project-level harness connection. Claude Code only in Phase 1.
// It never overwrites user configuration, never modifies global host settings,
// and never writes without --apply. apply/update merge with the existing guard
// config; only authorize writes the Owner authorization record.
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { TASK_IDS, TIERS, TYPES } from "../src/catalog.mjs";
import { IMPACT_SCOPES } from "../src/routing.mjs";
import {
  CONNECT_VERSION, GUARD_SCRIPT, backupDir, detectHost,
  ensureDir, git, mergeProtectedPaths, projectDir, projectId, readJson, sha256File,
  sha256Text, specDigest, workbenchIdentity, writeJsonAtomic
} from "./harness-common.mjs";
import {
  HARNESS_GUARD_VERSION, OWNER_AUTHORIZATION_KIND, validateAuthorizationRecord
} from "../src/harness-guard.mjs";

const CONNECT_KIND = "XANDER_CONNECT_MANIFEST";
const GUARD_CONFIG_KIND = "XANDER_GUARD_CONFIG";
const POINTER_KIND = "XANDER_CONNECT_POINTER";
const SETTINGS_REL = ".claude/settings.json";
const POINTER_REL = ".xander/harness/connect.json";
const HOOK_PATH_MARKER = "harness-hook.mjs";
const TOOLS_MATCHER = "Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell";
const CONFIG_MATCHER = "project_settings|local_settings|policy_settings";
const SESSION_MATCHER = "startup|resume|clear|compact";

const VALUE_FLAGS = new Set([
  "--target", "--host", "--type", "--task", "--tier", "--mode", "--scope", "--risk", "--impact",
  "--workflow", "--requirement", "--requirement-ref", "--ledger", "--spec", "--agent", "--work-item",
  "--allow-path", "--allow-command", "--allow-operation", "--protect-path",
  "--expires", "--approval-ref", "--note"
]);
const BOOL_FLAGS = new Set(["--apply", "--json", "--dry-run", "--help", "--recreate-config"]);
const ACTIONS = new Set(["plan", "status", "apply", "update", "uninstall", "authorize"]);

export function parseConnectArgs(argv = []) {
  const opts = {
    action: "plan", target: ".", host: "claude-code", apply: false, json: false, help: false,
    type: null, task: null, tier: null, mode: null, scope: null, risk: null, impact: null,
    workflow: null, requirement: null, requirementRefs: [], ledger: null, spec: null, agent: null,
    workItem: null,
    allowPaths: [], allowCommands: [], allowOperations: [], protectPaths: [],
    expires: null, approvalRef: null, note: null, recreateConfig: false
  };
  let i = 0;
  if (argv[0] && !argv[0].startsWith("--")) {
    if (!ACTIONS.has(argv[0])) throw new Error("Unknown connect action: " + argv[0]);
    opts.action = argv[0];
    i = 1;
  }
  for (; i < argv.length; i++) {
    const a = argv[i];
    if (BOOL_FLAGS.has(a)) {
      if (a === "--apply") opts.apply = true;
      if (a === "--json") opts.json = true;
      if (a === "--help") opts.help = true;
      if (a === "--recreate-config") opts.recreateConfig = true;
      continue;
    }
    if (!VALUE_FLAGS.has(a)) throw new Error("Unknown option: " + a);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error("Missing value for " + a);
    i++;
    switch (a) {
      case "--target": opts.target = value; break;
      case "--host": opts.host = value; break;
      case "--type": opts.type = value; break;
      case "--task": opts.task = value; break;
      case "--tier": opts.tier = value; break;
      case "--mode": opts.mode = value; break;
      case "--scope": opts.scope = value; break;
      case "--risk": opts.risk = value; break;
      case "--impact": opts.impact = value; break;
      case "--workflow": opts.workflow = value; break;
      case "--requirement": opts.requirement = value; break;
      case "--requirement-ref": opts.requirementRefs.push(value); break;
      case "--ledger": opts.ledger = value; break;
      case "--spec": opts.spec = value; break;
      case "--agent": opts.agent = value; break;
      case "--work-item": opts.workItem = value; break;
      case "--allow-path": opts.allowPaths.push(value); break;
      case "--allow-command": opts.allowCommands.push(value); break;
      case "--allow-operation": opts.allowOperations.push(value); break;
      case "--protect-path": opts.protectPaths.push(value); break;
      case "--expires": opts.expires = value; break;
      case "--approval-ref": opts.approvalRef = value; break;
      case "--note": opts.note = value; break;
      default: throw new Error("Unhandled option " + a);
    }
  }
  if (opts.task !== null && !TASK_IDS.includes(opts.task)) throw new Error("Unknown task: " + opts.task);
  if (opts.tier !== null && !Object.hasOwn(TIERS, opts.tier)) throw new Error("Tier must be A|B|C|D");
  if (opts.type !== null && !Object.hasOwn(TYPES, opts.type)) throw new Error("Unknown type: " + opts.type);
  if (opts.mode !== null && !["new", "existing"].includes(opts.mode)) throw new Error("Mode must be new|existing");
  if (opts.scope !== null && !["small", "feature", "large"].includes(opts.scope)) throw new Error("Unknown scope: " + opts.scope);
  if (opts.risk !== null && !["low", "medium", "high"].includes(opts.risk)) throw new Error("Unknown risk: " + opts.risk);
  if (opts.impact !== null && !IMPACT_SCOPES.includes(opts.impact)) throw new Error("Unknown impact: " + opts.impact);
  if (opts.requirement !== null && !["approved", "draft", "unknown"].includes(opts.requirement))
    throw new Error("--requirement must be approved|draft|unknown");
  if (opts.host !== "claude-code") throw new Error("Phase 1 connects claude-code only; pass --host claude-code");
  if (opts.protectPaths.length) mergeProtectedPaths(opts.protectPaths);
  return opts;
}

function readSettings(target) {
  const path = resolve(target, SETTINGS_REL);
  if (!existsSync(path)) return { path, exists: false, raw: null, value: null, error: null };
  try {
    const raw = readFileSync(path, "utf8");
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value))
      return { path, exists: true, raw, value: null, error: "settings root must be an object" };
    return { path, exists: true, raw, value, error: null };
  } catch (e) {
    return { path, exists: true, raw: null, value: null, error: "settings is not valid JSON: " + e.message };
  }
}

function hookCommand(target, event) {
  return "node " + JSON.stringify(GUARD_SCRIPT) + " --target " + JSON.stringify(resolve(target)) + " --event " + event;
}

function hookGroup(target, event, matcher) {
  return {
    matcher,
    hooks: [{ type: "command", command: hookCommand(target, event), timeout: 10, onFailure: "block" }]
  };
}

function isOurHook(hook, target) {
  return hook && typeof hook.command === "string" &&
    hook.command.includes(HOOK_PATH_MARKER) &&
    hook.command.includes(JSON.stringify(resolve(target)));
}

function desiredGroups(target) {
  return {
    PreToolUse: [hookGroup(target, "PreToolUse", TOOLS_MATCHER)],
    PostToolUse: [hookGroup(target, "PostToolUse", TOOLS_MATCHER)],
    SessionStart: [hookGroup(target, "SessionStart", SESSION_MATCHER)],
    ConfigChange: [hookGroup(target, "ConfigChange", CONFIG_MATCHER)]
  };
}

function mergeHooks(existingHooks, target) {
  const merged = {};
  const base = existingHooks && typeof existingHooks === "object" && !Array.isArray(existingHooks) ? existingHooks : {};
  // Preserve events we do not own.
  for (const [event, groups] of Object.entries(base)) {
    merged[event] = Array.isArray(groups)
      ? groups
          .map(group => ({ ...group, hooks: (group?.hooks ?? []).filter(hook => !isOurHook(hook, target)) }))
          .filter(group => group.hooks.length > 0)
      : groups;
  }
  let changed = false;
  for (const [event, groups] of Object.entries(desiredGroups(target))) {
    const current = Array.isArray(merged[event]) ? merged[event] : [];
    const hasOurs = current.some(group => (group?.hooks ?? []).some(hook => isOurHook(hook, target)));
    if (hasOurs) continue;
    merged[event] = [...current, ...groups];
    changed = true;
  }
  // Our merge only adds/removes our own groups, but an existing identical
  // install yields the same bytes.
  return { hooks: merged, changed };
}

function detectFootprints(target) {
  const checks = [
    [".specify", ".specify", "spec-kit"],
    ["specs", "specs/", "spec-kit"],
    [".scratch", ".scratch/", "ai-hero"],
    ["skills-lock.json", "skills-lock.json", "ai-hero"],
    [".codex", ".codex/", "codex"],
    [".opencode", ".opencode/", "opencode"]
  ];
  const found = checks.filter(([rel]) => existsSync(resolve(target, rel)))
    .map(([rel, label, workflow]) => ({ path: rel, label, workflow }));
  const docs = ["AGENTS.md", "CLAUDE.md"].filter(name => existsSync(resolve(target, name)))
    .map(name => ({ path: name, label: name, workflow: null }));
  return [...found, ...docs];
}

function workflowConflicts(footprints) {
  const workflows = new Set(footprints.map(f => f.workflow).filter(Boolean));
  return workflows.size > 1 ? [...workflows] : [];
}

export function diagnoseConnect(opts) {
  const target = resolve(opts.target);
  const report = {
    kind: "XANDER_CONNECT_DIAGNOSIS",
    connectVersion: CONNECT_VERSION,
    target,
    host: null,
    projectId: null,
    gitRoot: null,
    headSha: "UNKNOWN",
    dirty: null,
    footprints: [],
    conflicts: [],
    settings: null,
    willWrite: [],
    status: "READY",
    reasons: [],
    workbench: workbenchIdentity()
  };
  const reason = (code, message) => report.reasons.push({ code, message });
  if (!existsSync(target) || !statSync(target).isDirectory()) {
    report.status = "BLOCKED";
    reason("TARGET_MISSING", "Target directory does not exist.");
    return report;
  }
  const head = git(target, "rev-parse", "HEAD");
  const toplevel = git(target, "rev-parse", "--show-toplevel");
  if (head.status !== 0 || toplevel.status !== 0) {
    report.status = "BLOCKED";
    reason("NOT_A_GIT_REPO", "Target is not a Git repository; the guard cannot bind a project identity.");
    return report;
  }
  report.gitRoot = resolve(toplevel.stdout.trim());
  report.headSha = head.stdout.trim();
  report.projectId = projectId(report.gitRoot);
  const status = git(target, "-c", "status.showUntrackedFiles=all", "status", "--porcelain");
  report.dirty = status.status === 0 ? status.stdout.trim().length > 0 : null;
  if (report.dirty) reason("DIRTY_WORKTREE", "Target has uncommitted changes; connect records the current HEAD, and evidence must be produced on a clean candidate.");
  report.host = detectHost(opts.host);
  if (report.host.status !== "READY") {
    report.status = "PARTIAL";
    reason("HOST_NOT_READY", report.host.note);
  }
  report.footprints = detectFootprints(report.target);
  const conflicts = workflowConflicts(report.footprints);
  report.conflicts = conflicts;
  if (conflicts.length) {
    report.status = "BLOCKED";
    reason("WORKFLOW_CONFLICT", "Multiple workflow footprints present (" + conflicts.join(", ") + "); pass an explicit workflow after resolving, or remove one footprint. Refusing to switch silently.");
  }
  const settings = readSettings(report.target);
  report.settings = { path: settings.path, exists: settings.exists, error: settings.error };
  if (settings.error) {
    report.status = "BLOCKED";
    reason("SETTINGS_UNPARSEABLE", settings.error + "; connect will not overwrite user configuration.");
    return report;
  }
  const home = report.gitRoot ? projectDir(report.gitRoot) : null;
  report.willWrite = [
    SETTINGS_REL,
    POINTER_REL,
    ...(home ? ["<xander-home>/projects/" + report.projectId + "/guard-config.json",
      "<xander-home>/projects/" + report.projectId + "/connect-manifest.json"] : [])
  ];
  if (!settings.exists) reason("SETTINGS_WILL_BE_CREATED", "No project settings file exists; connect creates only the hooks section.");
  if (settings.exists) {
    const existing = settings.value?.hooks;
    const ours = existing && Object.values(existing).some(groups =>
      Array.isArray(groups) && groups.some(group => (group?.hooks ?? []).some(hook => isOurHook(hook, report.target))));
    if (ours) {
      report.status = report.status === "BLOCKED" ? "BLOCKED" : "INTEGRATED";
      reason("ALREADY_CONNECTED", "Project settings already contain this target's harness hooks; a repeated apply is a no-op.");
    }
  }
  const recordedManifest = home ? readJson(join(home, "connect-manifest.json")) : null;
  const guardConfigPresent = home ? existsSync(join(home, "guard-config.json")) : false;
  if (recordedManifest && !guardConfigPresent) {
    // A missing config with existing connect evidence is not a fresh project:
    // rebuilding defaults here would silently drop the work item, route and
    // protected paths. The apply path refuses unless the Owner says otherwise.
    report.status = report.status === "BLOCKED" ? "BLOCKED" : "PARTIAL";
    reason("GUARD_CONFIG_MISSING", "A connect manifest exists but guard-config.json is missing; apply refuses to rebuild first-connect defaults without --recreate-config.");
  }
  if (report.status === "READY" || report.status === "INTEGRATED")
    reason("PLAN_ONLY", "Diagnosis only; nothing is written without --apply.");
  return report;
}

function pick(explicit, existing, fallback) {
  if (explicit !== null && explicit !== undefined) return explicit;
  if (existing !== null && existing !== undefined) return existing;
  return fallback;
}

// Flatten to leaf paths so a refresh can report exactly which fields changed.
function flattenConfig(value, prefix = "", out = {}) {
  for (const [key, child] of Object.entries(value ?? {})) {
    const path = prefix ? prefix + "." + key : key;
    if (child && typeof child === "object" && !Array.isArray(child)) flattenConfig(child, path, out);
    else out[path] = JSON.stringify(child ?? null);
  }
  return out;
}

function configChanges(previous, next) {
  if (!previous) return ["<initial>"];
  const before = flattenConfig(previous);
  const after = flattenConfig(next);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter(key => before[key] !== after[key]).sort();
}

// A refresh must merge, never rebuild. Fields the caller omitted keep their
// existing value; defaults apply only on a first connect.
function guardConfigFor(opts, report, existing = null) {
  const prevRoute = existing?.route ?? {};
  const prevRequirement = existing?.requirement ?? {};
  return {
    kind: GUARD_CONFIG_KIND,
    schemaVersion: 1,
    connectVersion: CONNECT_VERSION,
    guardVersion: HARNESS_GUARD_VERSION,
    projectId: report.projectId,
    gitRoot: report.gitRoot,
    host: opts.host,
    workItemId: pick(opts.workItem, existing?.workItemId, null),
    route: {
      type: pick(opts.type, prevRoute.type, null),
      task: pick(opts.task, prevRoute.task, "feature"),
      tier: pick(opts.tier, prevRoute.tier, "B"),
      mode: pick(opts.mode, prevRoute.mode, null),
      scope: pick(opts.scope, prevRoute.scope, null),
      risk: pick(opts.risk, prevRoute.risk, null),
      impact: pick(opts.impact, prevRoute.impact, "unknown"),
      workflow: pick(opts.workflow, prevRoute.workflow, null),
      addons: Array.isArray(prevRoute.addons) ? prevRoute.addons : []
    },
    requirement: {
      status: pick(opts.requirement, prevRequirement.status, "unknown"),
      refs: opts.requirementRefs.length
        ? opts.requirementRefs
        : (Array.isArray(prevRequirement.refs) ? prevRequirement.refs : []),
      ledgerPath: pick(opts.ledger, prevRequirement.ledgerPath, null)
    },
    spec: opts.spec ? { path: opts.spec } : (existing?.spec ?? null),
    protectedPaths: mergeProtectedPaths(
      Array.isArray(existing?.protectedPaths) ? existing.protectedPaths : [],
      opts.protectPaths
    ),
    // Honest flag: this agent can write the guard source in the shared
    // Workbench checkout, so local enforcement is opportunistic.
    agentCanWriteVerifier: true,
    createdAt: existing?.createdAt ?? new Date().toISOString()
  };
}

// Repair identities that an earlier flagless refresh erased. The Owner
// authorization is the authoritative record; only null/empty fields are filled,
// and nothing about the authorization itself changes.
function restoreFromAuthorization(config, authorization) {
  if (!authorization || validateAuthorizationRecord(authorization).length) return [];
  const restored = [];
  if (!config.workItemId) {
    config.workItemId = authorization.task.id;
    restored.push("workItemId");
  }
  if (!config.requirement.refs.length) {
    config.requirement.refs = [authorization.task.requirementRef];
    restored.push("requirement.refs");
  }
  if (!config.spec) {
    config.spec = { path: authorization.spec.path };
    restored.push("spec");
  }
  return restored;
}

// Authorization-identity flags are Owner actions. Refuse to apply them here
// rather than silently ignoring a request that looks like a permission change.
function authorizationFlagsUsed(opts) {
  return opts.expires !== null || opts.approvalRef !== null || opts.note !== null ||
    opts.allowPaths.length > 0 || opts.allowCommands.length > 0 || opts.allowOperations.length > 0;
}

function authorizationConflicts(opts, authorization) {
  if (!authorization || validateAuthorizationRecord(authorization).length) return [];
  const conflicts = [];
  if (opts.workItem !== null && opts.workItem !== authorization.task.id)
    conflicts.push("work item " + opts.workItem + " does not match authorized task " + authorization.task.id);
  if (opts.requirementRefs.length && opts.requirementRefs[0] !== authorization.task.requirementRef)
    conflicts.push("requirement ref " + opts.requirementRefs[0] + " does not match authorized ref " + authorization.task.requirementRef);
  if (opts.spec !== null && opts.spec !== authorization.spec.path)
    conflicts.push("Spec " + opts.spec + " does not match authorized Spec " + authorization.spec.path);
  return conflicts;
}

function backupSettings(target, report) {
  const settings = readSettings(target);
  if (!settings.exists || settings.raw === null) return null;
  const dir = ensureDir(backupDir(report.gitRoot));
  const digest = sha256Text(settings.raw).slice(0, 12);
  const path = join(dir, "settings-" + digest + ".json");
  if (!existsSync(path)) copyFileSync(settings.path, path);
  return { path, sha256: sha256File(path) };
}

export function applyConnect(opts, report) {
  if (!opts.apply) throw new Error("Refusing to write without --apply");
  if (report.status === "BLOCKED") throw new Error("Connect is blocked: " + report.reasons.map(r => r.code).join(", "));
  if (authorizationFlagsUsed(opts))
    throw new Error("Authorization flags (--allow-path/--allow-command/--allow-operation/--expires/--approval-ref/--note) are only valid with `connect authorize`; apply/update never changes the Owner record.");
  const settings = readSettings(report.target);
  if (settings.error) throw new Error("Refusing to overwrite unparseable settings: " + settings.error);

  // Every refusal must happen before the first write: a rejected apply leaves
  // settings.json and the backup set byte-identical.
  const home = projectDir(report.gitRoot);
  const authorizationPath = join(home, "authorization.json");
  const authorizationRecord = existsSync(authorizationPath) ? readJson(authorizationPath) : null;
  const conflicts = authorizationConflicts(opts, authorizationRecord);
  if (conflicts.length)
    throw new Error("Refusing to change authorization-bound configuration without a matching Owner authorization: " +
      conflicts.join("; ") + ". Run `xander connect authorize` first, then repeat this apply.");

  const guardConfigPath = join(home, "guard-config.json");
  const guardConfigExisted = existsSync(guardConfigPath);
  const existingGuardConfig = guardConfigExisted ? readJson(guardConfigPath) : null;
  if (guardConfigExisted && !existingGuardConfig)
    throw new Error("guard-config.json exists but is unreadable; refusing to overwrite it. Inspect " + guardConfigPath + " and back it up before reconnecting.");
  const manifestPath = join(home, "connect-manifest.json");
  const existingManifest = readJson(manifestPath);
  if (existingManifest && !guardConfigExisted && !opts.recreateConfig)
    throw new Error("connect-manifest.json exists but guard-config.json is missing. Refusing to rebuild first-connect defaults silently: the recorded work item, route, requirement refs, Spec binding and protected paths would be lost. Nothing was written. Restore guard-config.json from a trusted copy, or, if you intend to re-establish it, rerun with --recreate-config and the original route inputs.");
  if (opts.recreateConfig && !existingManifest)
    throw new Error("--recreate-config requires an existing connect manifest; run a normal first connect instead.");
  if (opts.recreateConfig && guardConfigExisted)
    throw new Error("--recreate-config is only for a missing guard-config.json; the existing file is preserved. Run a normal apply to refresh it.");
  const guardConfig = guardConfigFor(opts, report, existingGuardConfig);
  const restoredFromAuthorization = existingGuardConfig || opts.recreateConfig
    ? restoreFromAuthorization(guardConfig, authorizationRecord) : [];
  const guardConfigChanges = configChanges(existingGuardConfig, guardConfig);
  const guardConfigChanged = guardConfigChanges.length > 0;

  ensureDir(home);
  const backup = backupSettings(report.target, report);
  const value = settings.value ?? {};
  const merged = mergeHooks(value.hooks, report.target);
  const next = { ...value };
  if (Object.keys(merged.hooks).length) next.hooks = merged.hooks;
  else delete next.hooks;
  const settingsChanged = JSON.stringify(next) !== JSON.stringify(value) || !settings.exists;
  if (settingsChanged) ensureDir(dirname(settings.path));
  if (settingsChanged) writeJsonAtomic(settings.path, next);

  if (guardConfigChanged) writeJsonAtomic(guardConfigPath, guardConfig);
  const pointerPath = resolve(report.target, POINTER_REL);
  const existingPointer = readJson(pointerPath);
  const pointer = {
    kind: POINTER_KIND,
    schemaVersion: 1,
    connectVersion: CONNECT_VERSION,
    projectId: report.projectId,
    gitRoot: report.gitRoot,
    home,
    configuredAt: existingPointer?.configuredAt ?? new Date().toISOString()
  };
  // Keep the in-repo pointer byte-identical on repeated apply.
  const pointerChanged = !existingPointer ||
    existingPointer.projectId !== pointer.projectId ||
    existingPointer.home !== pointer.home ||
    existingPointer.connectVersion !== pointer.connectVersion;
  if (pointerChanged) writeJsonAtomic(pointerPath, pointer);

  const authorization = existsSync(authorizationPath)
    ? { path: authorizationPath, sha256: sha256File(authorizationPath) }
    : null;
  const manifest = {
    kind: CONNECT_KIND,
    schemaVersion: 1,
    connectVersion: CONNECT_VERSION,
    projectId: report.projectId,
    gitRoot: report.gitRoot,
    createdAt: existingManifest?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    workbench: report.workbench,
    host: report.host,
    settings: {
      path: resolve(report.target, SETTINGS_REL),
      created: existingManifest?.settings?.created === true || !settings.exists,
      sha256: sha256File(resolve(report.target, SETTINGS_REL)),
      marker: HOOK_PATH_MARKER
    },
    pointer: { path: resolve(report.target, POINTER_REL), sha256: sha256File(resolve(report.target, POINTER_REL)) },
    guardConfig: { path: guardConfigPath, sha256: sha256File(guardConfigPath) },
    authorization,
    backups: [...(existingManifest?.backups ?? []), ...(backup ? [backup] : [])].filter(
      (b, index, all) => all.findIndex(x => x.path === b.path) === index),
    changed: settingsChanged || guardConfigChanged || pointerChanged
  };
  writeJsonAtomic(join(home, "connect-manifest.json"), manifest);
  return {
    manifest, settingsChanged, backup, guardConfigChanged, guardConfigChanges,
    restoredFromAuthorization, authorizationPreserved: !!authorization,
    guardConfigRecreated: !guardConfigExisted && !!existingManifest && opts.recreateConfig
  };
}

export function uninstallConnect(opts) {
  const report = diagnoseConnect(opts);
  if (!report.gitRoot) throw new Error("Target is not a Git repository");
  const home = projectDir(report.gitRoot);
  const manifest = readJson(join(home, "connect-manifest.json"));
  const settings = readSettings(report.target);
  const plan = { removed: [], kept: [], settingsChanged: false, backupKept: null };
  if (settings.exists && settings.value) {
    const value = { ...settings.value };
    const hooks = value.hooks && typeof value.hooks === "object" ? { ...value.hooks } : null;
    if (hooks) {
      for (const [event, groups] of Object.entries(hooks)) {
        if (!Array.isArray(groups)) continue;
        const filtered = groups
          .map(group => ({ ...group, hooks: (group?.hooks ?? []).filter(hook => !isOurHook(hook, report.target)) }))
          .filter(group => group.hooks.length > 0);
        if (filtered.length) hooks[event] = filtered;
        else delete hooks[event];
      }
      if (Object.keys(hooks).length) value.hooks = hooks;
      else delete value.hooks;
      const createdByUs = manifest?.settings?.created === true;
      if (Object.keys(value).length === 0 && createdByUs) {
        plan.removed.push(SETTINGS_REL);
        if (opts.apply) { rmSync(settings.path); }
      } else if (JSON.stringify(value) !== JSON.stringify(settings.value)) {
        plan.settingsChanged = true;
        if (opts.apply) writeJsonAtomic(settings.path, value);
      }
    }
  }
  const pointer = resolve(report.target, POINTER_REL);
  if (existsSync(pointer)) {
    plan.removed.push(POINTER_REL);
    if (opts.apply) rmSync(pointer);
  }
  const harnessDir = resolve(report.target, ".xander/harness");
  if (existsSync(harnessDir) && readdirSync(harnessDir).length === 0) {
    plan.kept.push(".xander/harness/");
  }
  if (manifest?.backups?.length) {
    plan.backupKept = backupDir(report.gitRoot);
    plan.kept.push(plan.backupKept);
  }
  if (opts.apply) {
    if (existsSync(home)) {
      for (const name of ["connect-manifest.json", "guard-config.json"]) {
        const p = join(home, name);
        if (existsSync(p)) rmSync(p);
      }
    }
  }
  plan.kept.push("Xander home keeps backups and any Owner authorization record for audit; remove them explicitly if desired.");
  return plan;
}

export function authorizeProject(opts) {
  if (!opts.apply) throw new Error("Authorizing requires --apply; this is an Owner action.");
  const target = resolve(opts.target);
  const report = diagnoseConnect(opts);
  if (!report.gitRoot) throw new Error("Target is not a Git repository");
  if (!opts.workItem) throw new Error("--work-item is required; authorization binds a stable work item ID");
  if (!opts.requirementRefs.length) throw new Error("--requirement-ref is required for authorization");
  if (!opts.spec) throw new Error("--spec is required; authorization must bind a Spec digest");
  if (!opts.allowPaths.length) throw new Error("--allow-path is required; authorization must bind an allowed scope");
  if (!opts.expires || !/^\d{4}-\d{2}-\d{2}$/.test(opts.expires))
    throw new Error("--expires YYYY-MM-DD is required");
  if (!opts.approvalRef) throw new Error("--approval-ref is required (Issue, Spec or Owner record)");
  const spec = specDigest(report.gitRoot, opts.spec);
  if (!spec?.sha256) throw new Error("Spec file is missing or unreadable: " + opts.spec);
  const record = {
    kind: OWNER_AUTHORIZATION_KIND,
    schemaVersion: 1,
    project: { gitRoot: report.gitRoot, baseSha: report.headSha },
    spec: { path: spec.path, sha256: spec.sha256 },
    task: { id: opts.workItem, requirementRef: opts.requirementRefs[0] },
    scope: {
      allowedPaths: opts.allowPaths,
      allowedOperations: opts.allowOperations.length ? opts.allowOperations : ["read", "write", "command"],
      ...(opts.allowCommands.length ? { allowedCommands: opts.allowCommands } : {})
    },
    approval: {
      ref: opts.approvalRef,
      recordedAt: new Date().toISOString().slice(0, 10),
      expiresAt: opts.expires,
      authorizedBy: "owner"
    },
    note: opts.note ?? "Owner-recorded local authorization; not a remote signature."
  };
  const errors = validateAuthorizationRecord(record);
  if (errors.length) throw new Error("Invalid authorization record: " + errors.join("; "));
  const home = ensureDir(projectDir(report.gitRoot));
  const path = writeJsonAtomic(join(home, "authorization.json"), record);
  const manifestPath = join(home, "connect-manifest.json");
  const manifest = readJson(manifestPath);
  if (manifest) {
    manifest.authorization = { path, sha256: sha256File(path) };
    writeJsonAtomic(manifestPath, manifest);
  }
  return { record, path, sha256: sha256File(path), manifestUpdated: !!manifest };
}

export function runConnectCli(argv, io = {}) {
  const log = io.log || console.log;
  const error = io.error || console.error;
  let opts;
  try { opts = parseConnectArgs(argv); }
  catch (e) { error("CONNECT INVALID INPUT: " + e.message); return 2; }
  if (opts.help) { log(connectUsage()); return 0; }
  try {
    if (opts.action === "authorize") {
      const out = authorizeProject(opts);
      log(JSON.stringify({ ok: true, action: "authorize", ...out }, null, 2));
      return 0;
    }
    if (opts.action === "uninstall") {
      const plan = uninstallConnect(opts);
      log(JSON.stringify({ ok: true, action: "uninstall", applied: opts.apply, dryRun: !opts.apply, ...plan }, null, 2));
      return 0;
    }
    if (opts.action === "status") {
      const report = diagnoseConnect(opts);
      const home = report.gitRoot ? projectDir(report.gitRoot) : null;
      const manifest = home ? readJson(join(home, "connect-manifest.json")) : null;
      const authorization = home ? readJson(join(home, "authorization.json")) : null;
      log(JSON.stringify({
        kind: "XANDER_CONNECT_STATUS",
        target: report.target,
        projectId: report.projectId,
        status: report.status,
        connected: !!manifest,
        manifest,
        authorization: authorization ? {
          ref: authorization.approval?.ref,
          taskId: authorization.task?.id,
          expiresAt: authorization.approval?.expiresAt,
          sha256: home ? sha256File(join(home, "authorization.json")) : null
        } : null,
        reasons: report.reasons
      }, null, 2));
      return report.status === "BLOCKED" ? 1 : 0;
    }
    const report = diagnoseConnect(opts);
    if (opts.action === "plan" || !opts.apply) {
      log(JSON.stringify({ ok: true, action: opts.action, applied: false, dryRun: true, report }, null, 2));
      return report.status === "BLOCKED" ? 1 : 0;
    }
    const result = applyConnect(opts, report);
    log(JSON.stringify({
      ok: true, action: opts.action, applied: true, dryRun: false,
      status: result.manifest.changed ? "APPLIED" : "UNCHANGED",
      projectId: report.projectId,
      diagnosis: {
        status: report.status,
        reasons: report.reasons,
        host: { status: report.host?.status ?? null, version: report.host?.version ?? null, note: report.host?.note ?? null }
      },
      files: {
        settings: result.manifest.settings.path,
        manifest: join(projectDir(report.gitRoot), "connect-manifest.json"),
        guardConfig: result.manifest.guardConfig.path
      },
      guardConfig: {
        changed: result.guardConfigChanged,
        changedFields: result.guardConfigChanges,
        restoredFromAuthorization: result.restoredFromAuthorization,
        recreated: result.guardConfigRecreated
      },
      authorization: { preserved: result.authorizationPreserved, path: result.manifest.authorization?.path ?? null },
      backup: result.backup,
      next: "Run `xander connect authorize` to record the Owner authorization for the approved task."
    }, null, 2));
    return 0;
  } catch (e) {
    error("CONNECT ERROR: " + e.message);
    return 1;
  }
}

export function connectUsage() {
  return [
    "xander connect [plan|status|apply|update|uninstall|authorize] --target <dir> [options]",
    "",
    "plan (default) and status never write. apply/update/uninstall/authorize need --apply.",
    "Claude Code only in Phase 1. Never overwrites user settings, never touches global config.",
    "apply/update merge with the existing guard config: omitted flags keep their recorded",
    "values, authorization.json is never rewritten, and an existing Owner authorization that",
    "conflicts with explicit --work-item/--requirement-ref/--spec changes refuses the apply.",
    "Only authorize writes authorization.json; its flags are rejected by apply/update.",
    "",
    "  --target <dir> --host claude-code",
    "  --type --task --tier --mode --scope --risk --impact --workflow   route inputs stored for the guard",
    "  --requirement approved|draft|unknown --requirement-ref <id> --ledger <path>",
    "  --spec <path>        Spec bound by the Owner authorization",
    "  --allow-path <glob>  repeatable approved write scope",
    "  --allow-command <p>  repeatable allowed command prefix",
    "  --allow-operation <op>  repeatable; defaults to read,write,command",
    "  --protect-path <glob> repeatable protected path; added to the default control assets",
    "  --expires YYYY-MM-DD --approval-ref <ref> --note <text>   authorize only",
    "  --recreate-config    only for a missing guard-config.json with a recorded connect;",
    "                       rebuilds defaults explicitly instead of refusing",
    "  --apply --json",
    "",
    "Exit: 0 OK · 1 BLOCKED/ERROR · 2 INVALID_INPUT"
  ].join("\n");
}
