// Node-side composition shared by `xander guard` and the host hook. It reads
// the target read-only and hands the pure Guard core everything it needs.
import { resolve } from "node:path";
import { buildPlanInputs } from "./agent-cli.mjs";
import { targetRepoState } from "./native-progress.mjs";
import {
  DEFAULT_PROTECTED_PATHS, GUARD_CORE, mergeProtectedPaths, projectDir, readJson, sha256File, sha256Text, specDigest
} from "./harness-common.mjs";
import { evaluateGuard } from "../src/harness-guard.mjs";

export const GUARD_CONFIG_KIND = "XANDER_GUARD_CONFIG";

export function loadGuardConfig(gitRoot) {
  return gitRoot ? readJson(resolve(projectDir(gitRoot), "guard-config.json")) : null;
}

export function guardConfigErrors(config) {
  const errors = [];
  if (!config || typeof config !== "object") return ["guard-config missing"];
  if (config.kind !== GUARD_CONFIG_KIND) errors.push("guard-config kind invalid");
  if (config.schemaVersion !== 1) errors.push("guard-config schemaVersion must be 1");
  if (!Array.isArray(config.protectedPaths) || config.protectedPaths.some(p => typeof p !== "string"))
    errors.push("guard-config protectedPaths must be strings");
  else {
    // The effective set always includes the defaults; a legacy custom-only
    // list is upgraded here as well as rewritten on the next connect apply.
    try { mergeProtectedPaths(config.protectedPaths); }
    catch (e) { errors.push("guard-config protectedPaths invalid: " + e.message); }
  }
  if (!config.route || typeof config.route !== "object") errors.push("guard-config route missing");
  if (!config.requirement || typeof config.requirement !== "object") errors.push("guard-config requirement missing");
  return errors;
}

// decideNext expects normalized native totals, not the raw workflow list. This
// mirrors normNative in agent-contract without importing a private helper.
function normalizeNative(workflows = []) {
  const done = workflows.reduce((n, w) => n + (Array.isArray(w.done) ? w.done.length : 0), 0);
  const pending = workflows.reduce((n, w) => n + (Array.isArray(w.pending) ? w.pending.length : 0), 0);
  const blocked = workflows.reduce((n, w) => n + (Array.isArray(w.blocked) ? w.blocked.length : 0), 0);
  const mechanism = workflows.some(w => w.workflow === "ai-hero") ? "ai-hero"
    : workflows.some(w => w.workflow === "spec-kit") ? "spec-kit"
    : workflows.some(w => w.workflow === "issue-tracker") ? "issue-tracker"
    : "none";
  return {
    mechanism,
    ledgerPresent: false,
    ignored: [],
    workflows,
    totals: { done, pending, blocked },
    next: workflows.map(w => w.next).find(Boolean) ?? null,
    allDone: workflows.length > 0 && pending === 0 && blocked === 0
  };
}

export function composeDecisionInputs({ target, config, overrides = {} }) {
  const route = config?.route ?? {};
  const requirement = config?.requirement ?? {};
  const planOpts = {
    target,
    type: overrides.type ?? route.type ?? null,
    task: overrides.task ?? route.task ?? "feature",
    tier: overrides.tier ?? route.tier ?? "B",
    mode: overrides.mode ?? route.mode ?? null,
    scope: overrides.scope ?? route.scope ?? null,
    risk: overrides.risk ?? route.risk ?? null,
    impact: overrides.impact ?? route.impact ?? "unknown",
    agent: overrides.agent ?? config?.host ?? "claude-code",
    workflow: overrides.workflow ?? route.workflow ?? null,
    requirement: overrides.requirement ?? requirement.status ?? "unknown",
    requirementRefs: overrides.requirementRef ? [overrides.requirementRef] : (requirement.refs ?? []),
    addons: Array.isArray(route.addons) ? route.addons : [],
    ledger: requirement.ledgerPath ?? null,
    evidence: overrides.evidence ?? null,
    reviewer: null, implementer: null, issues: null,
    json: false, releaseAuthorized: false, budgetExhausted: false, noProgress: false,
    traceability: false, newProduct: false
  };
  const inputs = buildPlanInputs(planOpts);
  return {
    route: inputs.route,
    requirement: { status: planOpts.requirement, refs: planOpts.requirementRefs, ledger: inputs.ledger },
    native: normalizeNative(inputs.native.workflows),
    evidence: inputs.evidence,
    workflowState: inputs.wfState,
    target: inputs.targetState,
    options: {
      scope: planOpts.scope, risk: planOpts.risk, reviewer: null, implementer: null,
      releaseAuthorized: false, budgetExhausted: false, noProgress: false
    }
  };
}

// Evaluate one request against a target. Returns the decision plus the facts a
// receipt needs. Composition failures are reported, never thrown, so a hook can
// fail closed instead of crashing silently.
export function evaluateForTarget({ target, request, overrides = {}, now }) {
  const git = targetRepoState(target);
  const config = git.gitRoot ? loadGuardConfig(git.gitRoot) : null;
  const configErrors = config ? guardConfigErrors(config) : ["guard-config missing"];
  const pdir = git.gitRoot ? projectDir(git.gitRoot) : null;
  const manifest = pdir ? readJson(resolve(pdir, "connect-manifest.json")) : null;

  let decisionInputs = null;
  let compositionError = null;
  if (!config) {
    // A missing guard configuration is a contract error, not "unknown
    // requirement": writes must fail closed rather than be judged on defaults.
    compositionError = "guard-config missing";
  } else {
    try {
      if (git.gitRoot) decisionInputs = composeDecisionInputs({ target, config, overrides });
    } catch (e) {
      compositionError = e.message;
    }
  }

  const authPath = overrides.authorizationPath
    ? resolve(overrides.authorizationPath)
    : pdir ? resolve(pdir, "authorization.json") : null;
  const authorization = authPath ? readJson(authPath) : null;
  const actualAuth = authPath ? sha256File(authPath) : null;
  const expectedAuth = manifest?.authorization?.sha256 ?? null;
  const authorizationDigest = expectedAuth
    ? { expected: expectedAuth, actual: actualAuth }
    : actualAuth ? { expected: null, actual: actualAuth } : null;

  const specPath = overrides.spec ?? config?.spec?.path ?? null;
  const spec = git.gitRoot ? specDigest(git.gitRoot, specPath) : null;

  const verifierExpected = manifest?.workbench?.guardCoreSha256 ?? null;
  const verifier = verifierExpected
    ? { expectedDigest: verifierExpected, actualDigest: sha256File(GUARD_CORE) }
    : null;

  let protectedPaths = [...DEFAULT_PROTECTED_PATHS];
  try { protectedPaths = mergeProtectedPaths(config?.protectedPaths ?? []); }
  catch { /* guardConfigErrors already reports it; the default floor stays in force */ }

  // Bind the request to the configured work item when the host did not supply
  // one, so task/requirement authorization is actually checked.
  const boundRequest = {
    ...request,
    ...(request.taskId === undefined || request.taskId === null
      ? (config?.workItemId ? { taskId: config.workItemId } : {}) : {}),
    ...(request.requirementRef === undefined || request.requirementRef === null
      ? (config?.requirement?.refs?.[0] ? { requirementRef: config.requirement.refs[0] } : {}) : {})
  };

  const decision = evaluateGuard({
    request: boundRequest,
    context: {
      target: git.gitRoot
        ? { gitRoot: git.gitRoot, headSha: git.headSha, dirty: git.dirty, isGitRoot: git.isGitRoot }
        : null,
      decisionInputs,
      authorization,
      authorizationDigest,
      spec,
      protectedPaths,
      verifier,
      requireVerifier: false,
      agentCanWriteVerifier: config?.agentCanWriteVerifier === true,
      hostGuard: manifest ? "INSTALLED" : "NOT_INSTALLED",
      now: now ?? new Date().toISOString().slice(0, 10),
      platform: process.platform,
      contractDigest: config ? "sha256:" + sha256Text(JSON.stringify(config)) : null
    }
  });
  decision.configErrors = configErrors;
  if (compositionError) decision.compositionError = compositionError;
  if (configErrors.length && decision.decision !== "ALLOW") {
    decision.reasonCodes = [...new Set([...decision.reasonCodes, "GUARD_CONFIG_INVALID"])];
    decision.reasons.push({ code: "GUARD_CONFIG_INVALID", message: configErrors.join("; ") });
  }
  return { decision, git, config, configErrors, manifest, authorization, spec, pdir };
}
