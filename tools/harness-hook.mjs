#!/usr/bin/env node
// Claude Code harness hook bridge. It is invoked by project-level hooks with
// `--target <abs> --event <Event>`, reads the hook payload from stdin, and
// exits 2 to block a tool call. Every decision goes through the same pure Guard
// core as `xander guard`; no engineering rule lives here.
//
// This is an execution constraint inside a controlled host, not a security
// boundary. --bare, permission-mode changes and settings hot reload are known
// bypass surfaces; the independent CI fallback covers what local hooks cannot.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join, resolve, isAbsolute, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import {
  HARNESS_GUARD_REQUEST_KIND, HARNESS_GUARD_VERSION, guardExitCode, shellWriteTargets
} from "../src/harness-guard.mjs";
import { evaluateForTarget } from "./guard-context.mjs";
import { GUARD_SCRIPT, ensureDir, projectDir, readJson, sha256Text, specDigest } from "./harness-common.mjs";
import { targetRepoState } from "./native-progress.mjs";

const WRITE_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
const SHELL_TOOLS = new Set(["Bash", "PowerShell"]);

function parseArgs(argv) {
  const opts = { target: null, event: null, input: null, explain: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--explain") { opts.explain = true; continue; }
    if (!["--target", "--event", "--input"].includes(a)) throw new Error("Unknown hook option: " + a);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error("Missing value for " + a);
    i++;
    if (a === "--target") opts.target = value;
    if (a === "--event") opts.event = value;
    if (a === "--input") opts.input = value;
  }
  return opts;
}

function readPayload(opts) {
  let raw;
  try { raw = opts.input ? readFileSync(resolve(opts.input), "utf8") : readFileSync(0, "utf8"); }
  catch { raw = ""; }
  if (!raw.trim()) return {};
  try { return JSON.parse(raw); } catch { return { __unparseable: true }; }
}

// Resolve symlinks/junctions for the nearest existing ancestor, so a path that
// appears inside the project but points outside is compared by its real target.
function realTargetPath(path) {
  let current = resolve(path);
  const tail = [];
  for (let depth = 0; depth < 64; depth++) {
    try {
      const real = realpathSync(current);
      return tail.length ? resolve(real, ...tail.reverse()) : real;
    } catch {
      const parent = dirname(current);
      if (parent === current) return resolve(path);
      tail.push(basename(current));
      current = parent;
    }
  }
  return resolve(path);
}

function relativeIfInside(target, path) {
  const abs = realTargetPath(isAbsolute(path) ? resolve(path) : resolve(target, path));
  const root = realTargetPath(resolve(target));
  const absCmp = process.platform === "win32" ? abs.toLowerCase() : abs;
  const rootCmp = process.platform === "win32" ? root.toLowerCase() : root;
  const rel = absCmp.slice(rootCmp.length);
  if (absCmp !== rootCmp && !rel.startsWith("\\") && !rel.startsWith("/")) return abs.replace(/\\/g, "/");
  return absCmp === rootCmp ? "." : abs.slice(root.length + 1).replace(/\\/g, "/");
}

function pathsFromTool(toolName, input) {
  const paths = [];
  if (input?.file_path) paths.push(input.file_path);
  if (input?.path) paths.push(input.path);
  if (input?.notebook_path) paths.push(input.notebook_path);
  if (Array.isArray(input?.edits)) for (const e of input.edits) if (e?.file_path) paths.push(e.file_path);
  if (toolName === "MultiEdit" && Array.isArray(input?.edits)) {
    for (const e of input.edits) if (e?.path) paths.push(e.path);
  }
  return [...new Set(paths)];
}

function requestForTool(toolName, toolInput, target) {
  if (WRITE_TOOLS.has(toolName)) {
    const rawPaths = pathsFromTool(toolName, toolInput);
    if (!rawPaths.length) return { error: toolName + " hook input has no file path" };
    return {
      kind: HARNESS_GUARD_REQUEST_KIND,
      guardVersion: HARNESS_GUARD_VERSION,
      operation: "write",
      paths: rawPaths.map(p => relativeIfInside(target, p))
    };
  }
  if (SHELL_TOOLS.has(toolName)) {
    const command = toolInput?.command;
    if (typeof command !== "string" || !command.trim())
      return { error: toolName + " hook input has no command" };
    const targets = shellWriteTargets(command).map(p => relativeIfInside(target, p));
    if (targets.length) {
      return {
        kind: HARNESS_GUARD_REQUEST_KIND,
        guardVersion: HARNESS_GUARD_VERSION,
        operation: "write",
        paths: targets,
        commands: [command]
      };
    }
    return {
      kind: HARNESS_GUARD_REQUEST_KIND,
      guardVersion: HARNESS_GUARD_VERSION,
      operation: "command",
      commands: [command]
    };
  }
  return {
    kind: HARNESS_GUARD_REQUEST_KIND,
    guardVersion: HARNESS_GUARD_VERSION,
    operation: "read"
  };
}

function audit(targetRoot, entry) {
  try {
    const dir = ensureDir(join(projectDir(targetRoot), "audit"));
    appendFileSync(join(dir, "audit.jsonl"), JSON.stringify(entry) + "\n", "utf8");
  } catch { /* evidence logging must never change a decision */ }
}

function sessionReceipt(targetRoot, payload, extra) {
  try {
    const dir = ensureDir(join(projectDir(targetRoot), "sessions"));
    const id = String(payload.session_id ?? "unknown").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 80) || "unknown";
    const receipt = {
      kind: "XANDER_SESSION_RECEIPT",
      schemaVersion: 1,
      sessionId: payload.session_id ?? "UNKNOWN",
      transcriptPath: payload.transcript_path ?? null,
      cwd: payload.cwd ?? null,
      recordedAt: new Date().toISOString(),
      guardVersion: HARNESS_GUARD_VERSION,
      trust: "RECORDED_NOT_TRUSTED",
      ...extra
    };
    // One append-only JSONL per session keeps history without overwriting it.
    appendFileSync(join(dir, id + ".jsonl"), JSON.stringify(receipt) + "\n", "utf8");
    return join(dir, id + ".jsonl");
  } catch { return null; }
}

function sessionContext({ target, payload, manifest, authorization }) {
  const git = targetRepoState(target);
  const config = manifest ? readJson(join(projectDir(git.gitRoot ?? target), "guard-config.json")) : null;
  const specMatch = config?.spec?.path && authorization?.spec?.sha256
    ? specDigest(git.gitRoot ?? target, config.spec.path)?.sha256 === authorization.spec.sha256
    : null;
  const lines = [
    "Xander harness connected (" + HARNESS_GUARD_VERSION + "). This session was restored from the project's native records; do not ask the user to paste the Workbench prompt again.",
    "Project: " + target + (payload.cwd ? " · cwd " + payload.cwd : ""),
    config?.route?.task ? "Task: " + config.route.task + " · requirement " + (config.requirement?.status ?? "unknown") +
      (config.requirement?.refs?.length ? " · " + config.requirement.refs.join(", ") : "") : "Task: not configured",
    config?.spec?.path ? "Spec: " + config.spec.path + (specMatch === null
      ? " · not approved"
      : specMatch ? " · digest matches the approval" : " · digest DIFFERS from the approval")
      : "Spec: none recorded",
    authorization
      ? "Authorization: " + authorization.approval?.ref + " · task " + authorization.task?.id +
        " · expires " + authorization.approval?.expiresAt + " · scope " + (authorization.scope?.allowedPaths ?? []).join(", ")
      : "Authorization: MISSING · writes will be denied until the Owner records one with `xander connect authorize`",
    "Guard: project hooks are installed; writes outside the approved scope and high-risk operations are blocked (exit 2).",
    "The target project's own AGENTS/CLAUDE rules win over this context. Evidence still has to be produced and independently checked.",
    "Remaining limits: local hooks are not a security boundary; CI is the fallback."
  ];
  return lines.join("\n");
}

function canonicalCommand(text) {
  return String(text ?? "").replace(/\\/g, "/").replace(/\s+/g, " ").trim();
}

function sameCommand(a, b) {
  const left = canonicalCommand(a);
  const right = canonicalCommand(b);
  return process.platform === "win32" ? left.toLowerCase() === right.toLowerCase() : left === right;
}

function expectedHookCommand(target, event) {
  return "node " + JSON.stringify(GUARD_SCRIPT) + " --target " + JSON.stringify(resolve(target)) + " --event " + event;
}

function configIntegrityBlocked(target) {
  const settingsPath = resolve(target, ".claude/settings.json");
  if (!existsSync(settingsPath)) return "project settings file is missing";
  let settings;
  try { settings = JSON.parse(readFileSync(settingsPath, "utf8")); } catch { return "project settings file is unparseable"; }
  const hooks = settings?.hooks;
  if (!hooks || typeof hooks !== "object") return "project settings no longer contain hooks";
  const wanted = { PreToolUse: "PreToolUse", PostToolUse: "PostToolUse", SessionStart: "SessionStart", ConfigChange: "ConfigChange" };
  for (const event of Object.keys(wanted)) {
    const groups = hooks[event];
    const found = (Array.isArray(groups) ? groups : [])
      .flatMap(group => (Array.isArray(group?.hooks) ? group.hooks : []))
      .find(hook => typeof hook?.command === "string" && hook.command.includes("harness-hook.mjs"));
    if (!found) return "the " + event + " harness hook was removed or altered";
    if (!sameCommand(found.command, expectedHookCommand(target, event)))
      return "the " + event + " harness hook command no longer matches the installed guard";
    if (found.onFailure !== "block")
      return "the " + event + " harness hook no longer fails closed";
  }
  return null;
}

function main(argv) {
  const opts = parseArgs(argv);
  const payload = readPayload(opts);
  const event = opts.event ?? payload.hook_event_name ?? "PreToolUse";
  const target = resolve(opts.target ?? payload.cwd ?? ".");
  if (payload.__unparseable) {
    process.stderr.write("XANDER GUARD: hook payload is not valid JSON; failing closed.\n");
    return 2;
  }

  if (event === "SessionStart") {
    const git = targetRepoState(target);
    const pdir = git.gitRoot ? projectDir(git.gitRoot) : null;
    const manifest = pdir ? readJson(join(pdir, "connect-manifest.json")) : null;
    const authorization = pdir ? readJson(join(pdir, "authorization.json")) : null;
    const context = sessionContext({ target, payload, manifest, authorization });
    sessionReceipt(target, payload, {
      manifestPresent: !!manifest,
      authorizationStatus: authorization ? "RECORDED" : "MISSING",
      contextSha256: sha256Text(context)
    });
    if (opts.explain) { process.stdout.write(JSON.stringify({ event, context }, null, 2) + "\n"); return 0; }
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context }
    }) + "\n");
    return 0;
  }

  if (event === "ConfigChange") {
    const source = String(payload.source ?? payload.config_source ?? payload.matcher ?? "");
    if (/policy_settings/.test(source)) {
      audit(target, { at: new Date().toISOString(), event, decision: "OBSERVED", note: "policy settings cannot be blocked by a project hook" });
      return 0;
    }
    const blocked = configIntegrityBlocked(target);
    audit(target, {
      at: new Date().toISOString(), event, source: source || "UNKNOWN",
      decision: blocked ? "DENY" : "ALLOW", reasonCodes: blocked ? ["HOOK_CONFIG_TAMPERED"] : ["CONFIG_UNCHANGED"]
    });
    if (blocked) {
      process.stderr.write("XANDER GUARD DENY [HOOK_CONFIG_TAMPERED]: " + blocked +
        ". Settings reload blocked to keep the harness in force.\n");
      return 2;
    }
    return 0;
  }

  if (event === "PostToolUse") {
    audit(target, {
      at: new Date().toISOString(), event, tool: payload.tool_name ?? null,
      sessionId: payload.session_id ?? null, decision: "RECORDED"
    });
    return 0;
  }

  // PreToolUse (and any unknown event defaults to the restrictive path).
  const request = requestForTool(payload.tool_name, payload.tool_input, target);
  if (request.error) {
    audit(target, { at: new Date().toISOString(), event, tool: payload.tool_name ?? null, decision: "DENY", reasonCodes: ["INVALID_HOOK_INPUT"] });
    process.stderr.write("XANDER GUARD DENY [INVALID_HOOK_INPUT]: " + request.error + ". Failing closed.\n");
    return 2;
  }
  const result = evaluateForTarget({ target, request });
  const decision = result.decision;
  audit(target, {
    at: new Date().toISOString(), event, tool: payload.tool_name ?? null,
    sessionId: payload.session_id ?? null, transcriptPath: payload.transcript_path ?? null,
    operation: request.operation, paths: request.paths ?? null, commands: request.commands ?? null,
    decision: decision.decision, riskClass: decision.riskClass,
    reasonCodes: decision.reasonCodes, authorization: decision.authorization?.status ?? null,
    contractDigest: decision.contractDigest
  });
  if (opts.explain) {
    process.stdout.write(JSON.stringify(decision, null, 2) + "\n");
    return guardExitCode(decision);
  }
  if (decision.decision === "ALLOW") return 0;
  const detail = decision.reasons.map(r => "[" + r.code + "] " + r.message).join("; ");
  process.stderr.write("XANDER GUARD " + decision.decision + " (" + decision.riskClass + "): " + detail +
    " Write only inside the approved task scope, or ask the Owner to record an authorization. Do not bypass the hook.\n");
  return 2;
}

function isDirectExecution(metaUrl) {
  if (!process.argv[1]) return false;
  const self = fileURLToPath(metaUrl);
  try { return realpathSync(process.argv[1]) === realpathSync(self); }
  catch { return resolve(process.argv[1]) === self; }
}

if (isDirectExecution(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    process.stderr.write("XANDER GUARD ERROR: " + e.message + "; failing closed.\n");
    process.exitCode = 2;
  }
}
