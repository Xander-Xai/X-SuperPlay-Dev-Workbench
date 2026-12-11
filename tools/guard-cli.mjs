#!/usr/bin/env node
// `xander guard`: strict, machine-readable ALLOW / DENY / REQUIRE_OWNER_DECISION.
//
// Engineering decisions come from decideNext (through the same read-only
// composition `plan` uses). Operation authorization comes from the Owner
// record registered by `connect authorize`. The two are never merged: a
// declaration such as --requirement approved does not authorize a write.
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { TASK_IDS, TIERS, TYPES } from "../src/catalog.mjs";
import { IMPACT_SCOPES } from "../src/routing.mjs";
import {
  HARNESS_GUARD_REQUEST_KIND, HARNESS_GUARD_VERSION, guardExitCode,
  renderGuardDecisionText, validateGuardRequest
} from "../src/harness-guard.mjs";
import { evaluateForTarget } from "./guard-context.mjs";

const VALUE_FLAGS = new Set([
  "--target", "--request", "--operation", "--path", "--command", "--task", "--requirement-ref",
  "--authorization", "--evidence", "--type", "--tier", "--mode", "--workflow", "--requirement",
  "--scope", "--risk", "--impact", "--agent", "--spec"
]);
const BOOL_FLAGS = new Set(["--json", "--text", "--help"]);
const OPERATIONS = ["read", "write", "delete", "command", "merge", "release", "deploy", "spend", "destructive"];

export function parseGuardArgs(argv = []) {
  const opts = {
    target: ".", request: null, operation: null, paths: [], commands: [], task: null,
    requirementRef: null, authorization: null, evidence: null, spec: null,
    type: null, tier: null, mode: null, workflow: null, requirement: null, scope: null,
    risk: null, impact: null, agent: null, json: false, text: false, help: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (BOOL_FLAGS.has(a)) {
      if (a === "--json") opts.json = true;
      if (a === "--text") opts.text = true;
      if (a === "--help") opts.help = true;
      continue;
    }
    if (!VALUE_FLAGS.has(a)) throw new Error("Unknown option: " + a);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error("Missing value for " + a);
    i++;
    switch (a) {
      case "--target": opts.target = value; break;
      case "--request": opts.request = value; break;
      case "--operation": opts.operation = value; break;
      case "--path": opts.paths.push(value); break;
      case "--command": opts.commands.push(value); break;
      case "--task": opts.task = value; break;
      case "--requirement-ref": opts.requirementRef = value; break;
      case "--authorization": opts.authorization = value; break;
      case "--evidence": opts.evidence = value; break;
      case "--spec": opts.spec = value; break;
      case "--type": opts.type = value; break;
      case "--tier": opts.tier = value; break;
      case "--mode": opts.mode = value; break;
      case "--workflow": opts.workflow = value; break;
      case "--requirement": opts.requirement = value; break;
      case "--scope": opts.scope = value; break;
      case "--risk": opts.risk = value; break;
      case "--impact": opts.impact = value; break;
      case "--agent": opts.agent = value; break;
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
  if (opts.operation !== null && !OPERATIONS.includes(opts.operation))
    throw new Error("Unknown operation: " + opts.operation);
  if (opts.request !== null && opts.operation !== null)
    throw new Error("Use either --request or --operation, not both");
  if (opts.request === null && opts.operation === null)
    throw new Error("Provide --operation or --request");
  return opts;
}

function requestFromFile(path) {
  const raw = path === "-" ? readFileSync(0, "utf8") : readFileSync(resolve(path), "utf8");
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error("request is not valid JSON"); }
  return parsed;
}

function requestFromFlags(opts) {
  return {
    kind: HARNESS_GUARD_REQUEST_KIND,
    guardVersion: HARNESS_GUARD_VERSION,
    operation: opts.operation,
    taskId: opts.task,
    requirementRef: opts.requirementRef,
    paths: opts.paths,
    commands: opts.commands
  };
}

export function runGuard(opts, io = {}) {
  const log = io.log || console.log;
  const error = io.error || console.error;
  if (opts.help) { log(guardUsage()); return 0; }
  const target = resolve(opts.target);
  if (!existsSync(target) || !lstatSync(target).isDirectory()) {
    error("GUARD CONTRACT ERROR: target is not a directory: " + target);
    return 30;
  }
  let request;
  try {
    request = opts.request !== null ? requestFromFile(opts.request) : requestFromFlags(opts);
  } catch (e) {
    error("GUARD INVALID INPUT: " + e.message);
    return 2;
  }
  const requestErrors = validateGuardRequest(request);
  if (requestErrors.length) {
    error("GUARD INVALID INPUT: " + requestErrors.join("; "));
    return 2;
  }
  const result = evaluateForTarget({
    target,
    request,
    overrides: {
      type: opts.type, tier: opts.tier, mode: opts.mode, workflow: opts.workflow,
      requirement: opts.requirement, requirementRef: opts.requirementRef,
      scope: opts.scope, risk: opts.risk, impact: opts.impact, agent: opts.agent,
      evidence: opts.evidence, spec: opts.spec, authorizationPath: opts.authorization
    }
  });
  const decision = result.decision;
  if (opts.json || !opts.text) log(JSON.stringify(decision, null, 2));
  else log(renderGuardDecisionText(decision));
  // Missing contract or guard configuration is a contract error, not a plain
  // deny: the caller cannot distinguish "not authorized" from "cannot decide".
  if (decision.reasonCodes.includes("CONTRACT_MISSING") ||
      decision.reasonCodes.includes("ENGINEERING_ERROR") ||
      (result.configErrors.length && decision.reasonCodes.includes("GUARD_CONFIG_INVALID")))
    return 30;
  return guardExitCode(decision);
}

export function runGuardCli(argv, io = {}) {
  let opts;
  try { opts = parseGuardArgs(argv); }
  catch (e) {
    (io.error || console.error)("GUARD INVALID INPUT: " + e.message);
    return 2;
  }
  return runGuard(opts, io);
}

export function guardUsage() {
  return [
    "xander guard --target <dir> --operation <op> [options]",
    "xander guard --target <dir> --request <file|-> [--json]",
    "",
    "Emits a HARNESS_GUARD_DECISION using decideNext for the engineering",
    "decision and an Owner-recorded authorization for the operation.",
    "",
    "  --operation read|write|delete|command|merge|release|deploy|spend|destructive",
    "  --path <p>            repeatable path touched by the operation",
    "  --command <c>         repeatable command to be run",
    "  --task <id> --requirement-ref <id>",
    "  --request <file|->   strict HARNESS_GUARD_REQUEST JSON (stdin with -)",
    "  --authorization <f>  explicit Owner authorization record",
    "  --evidence <file>    LOCAL_EVIDENCE_REPORT for the engineering decision",
    "  --spec <path>        Spec path relative to the target",
    "  --type --tier --mode --workflow --requirement --scope --risk --impact --agent",
    "  --json (default) | --text",
    "",
    "Exit: 0 ALLOW · 10 DENY · 20 REQUIRE_OWNER_DECISION · 30 CONTRACT_ERROR · 2 INVALID_INPUT",
    "Declarations such as --requirement approved never authorize a write by themselves."
  ].join("\n");
}
