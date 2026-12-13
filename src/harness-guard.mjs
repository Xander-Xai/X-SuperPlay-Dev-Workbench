// Harness Guard: a pure, browser-safe decision core.
//
// It reuses decideNext() for the engineering decision (route, approval,
// dependencies, evidence, review, release) and keeps REAL OPERATION
// AUTHORIZATION as a separate input. decideNext answers "may this task
// proceed"; an Owner-recorded authorization answers "is this specific write,
// command or path covered". Neither is inferred from the other.
//
// The Guard contains no clock, no filesystem and no network. Callers pass the
// current date, the file digests they measured and the composed route inputs.
import { decideNext } from "./agent-contract.mjs";

export const HARNESS_GUARD_VERSION = "harness-guard/v1";
export const HARNESS_GUARD_REQUEST_KIND = "HARNESS_GUARD_REQUEST";
export const HARNESS_GUARD_DECISION_KIND = "HARNESS_GUARD_DECISION";
export const OWNER_AUTHORIZATION_KIND = "XANDER_OWNER_AUTHORIZATION";

export const GUARD_DECISIONS = Object.freeze(["ALLOW", "DENY", "REQUIRE_OWNER_DECISION"]);
export const RISK_CLASSES = Object.freeze(["L0_READ_ONLY", "L1_SCOPED_WRITE", "L2_HIGH_RISK"]);
export const GUARD_OPERATIONS = Object.freeze([
  "read", "write", "delete", "command", "merge", "release", "deploy", "spend", "destructive"
]);

export const GUARD_EXIT_CODES = Object.freeze({
  ALLOW: 0,
  DENY: 10,
  REQUIRE_OWNER_DECISION: 20,
  CONTRACT_ERROR: 30,
  INVALID_INPUT: 2
});

const HIGH_RISK_OPERATIONS = new Set(["delete", "merge", "release", "deploy", "spend", "destructive"]);
const OWNER_ONLY_DECISIONS = new Set(["OWNER_DECISION", "AWAITING_APPROVAL", "NEEDS_INDEPENDENT_REVIEW"]);

// Bounded command patterns. Shell parsing is heuristic, not a security
// boundary; anything that reaches a remote or destroys data is L2.
const DESTRUCTIVE_COMMAND_PATTERNS = Object.freeze([
  /\brm\s+-[a-z]*r[a-z]*f?\b/i,
  /\bgit\s+reset\s+--hard\b/i,
  /\bgit\s+clean\s+-[a-z]*[fd]/i,
  /\bgit\s+push\s+--force\b/i,
  /\bgit\s+branch\s+-D\b/i,
  /\bremove-item\b[^\n]*-recurse/i,
  /\bdel\s+\/[sfq]\b/i,
  /\bformat-volume\b/i
]);
const REMOTE_COMMAND_PATTERNS = Object.freeze([
  /\bgit\s+push\b/i,
  /\bgh\s+pr\s+merge\b/i,
  /\bgh\s+release\b/i,
  /\bgh\s+workflow\s+run\b/i,
  /\bnpm\s+publish\b/i,
  /\bpnpm\s+publish\b/i,
  /\byarn\s+publish\b/i,
  /\bvercel\s+(deploy|--prod)\b/i,
  /\bdocker\s+push\b/i,
  /\bcurl\b[^\n|]*\|\s*(?:ba|z|pw)?sh\b/i,
  /\bwget\b[^\n|]*\|\s*(?:ba|z|pw)?sh\b/i
]);
// The harness's own write actions change the enforcement surface itself. They
// are L2 even though the text is only a heuristic signal.
const HARNESS_CONTROL_PATTERNS = Object.freeze([
  /\bxander\b[^\n]*\bconnect\s+(?:apply|update|uninstall|authorize)\b/i,
  /\bconnect-cli\.mjs\b[^\n]*\b(?:apply|update|uninstall|authorize)\b/i
]);

const isNonEmptyString = v => typeof v === "string" && v.trim().length > 0;
const arrayOfStrings = v => Array.isArray(v) && v.every(isNonEmptyString);
const HEX40 = /^[0-9a-f]{40}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const OPERATION_SET = new Set(GUARD_OPERATIONS);

export function normalizePath(p) {
  const unified = String(p ?? "").replace(/\\/g, "/");
  const absolute = unified.startsWith("/");
  const parts = [];
  for (const segment of unified.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (parts.length && parts[parts.length - 1] !== "..") parts.pop();
      else if (!absolute) parts.push("..");
      continue;
    }
    parts.push(segment);
  }
  return (absolute ? "/" : "") + parts.join("/");
}

// Glob with ** across segments and * inside one segment. Case-insensitive on
// Windows because the filesystem is; callers pass the platform explicitly.
export function matchGlob(pattern, candidate, platform = "linux") {
  const p = normalizePath(pattern);
  const c = normalizePath(candidate);
  if (!p) return false;
  const flags = platform === "win32" ? "i" : "";
  let rx = "^";
  for (let i = 0; i < p.length; i++) {
    const ch = p[i];
    if (ch === "*") {
      if (p[i + 1] === "*") {
        // "**/" may match zero directories; a trailing "**" matches everything.
        const slashAfter = p[i + 2] === "/";
        rx += slashAfter ? "(?:.*/)?" : ".*";
        i += slashAfter ? 2 : 1;
      } else {
        rx += "[^/]*";
      }
      continue;
    }
    if (ch === "?") { rx += "[^/]"; continue; }
    rx += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  rx += "$";
  try { return new RegExp(rx, flags).test(c); } catch { return false; }
}

export function pathInAnyGlob(paths, globs, platform = "linux") {
  return paths.every(path => (globs ?? []).some(glob => matchGlob(glob, path, platform)));
}

// Bounded extraction of file-write targets from a shell command. Redirection,
// tee, common PowerShell writers and the Node fs write calls are covered. This
// is a downgrade detector, not a shell parser: `sh -c`, base64-encoded scripts,
// heredocs into interpreters and arbitrary program logic remain bypasses.
export function shellWriteTargets(command) {
  const text = String(command ?? "");
  const targets = [];
  const push = value => {
    let t = String(value ?? "").trim();
    t = t.replace(/^["']|["']$/g, "");
    if (!t || /^&\d$/.test(t) || t.startsWith("/dev/")) return;
    if (t.startsWith("-") && !t.startsWith("./")) return;
    targets.push(t);
  };
  const token = `("([^"]+)"|'([^']+)'|([^\\s;&|]+))`;
  for (const m of text.matchAll(new RegExp(`(?:^|\\s)(?:>>?|\\d>)\\s*${token}`, "g")))
    push(m[2] ?? m[3] ?? m[4]);
  for (const m of text.matchAll(new RegExp(`\\btee\\s+(?:-a\\s+)?${token}`, "g")))
    push(m[2] ?? m[3] ?? m[4]);
  for (const m of text.matchAll(new RegExp(`\\b(?:Set-Content|Add-Content|Out-File|New-Item)\\b[^\\n;]*?-Path\\s+${token}`, "gi")))
    push(m[2] ?? m[3] ?? m[4]);
  for (const m of text.matchAll(new RegExp(`\\b(?:Set-Content|Add-Content|Out-File)\\s+${token}`, "gi")))
    push(m[2] ?? m[3] ?? m[4]);
  for (const m of text.matchAll(/\b(?:writeFileSync|writeFile|appendFileSync|appendFile|createWriteStream|copyFileSync|renameSync)\s*\(\s*("([^"]+)"|'([^']+)'|`([^`]+)`)/g))
    push(m[2] ?? m[3] ?? m[4]);
  return [...new Set(targets)];
}

export function classifyRisk(request) {
  const operation = request.operation;
  if (operation === "read") return "L0_READ_ONLY";
  if (HIGH_RISK_OPERATIONS.has(operation)) return "L2_HIGH_RISK";
  const commands = request.commands ?? [];
  if (commands.some(cmd => DESTRUCTIVE_COMMAND_PATTERNS.some(rx => rx.test(cmd)))) return "L2_HIGH_RISK";
  if (commands.some(cmd => REMOTE_COMMAND_PATTERNS.some(rx => rx.test(cmd)))) return "L2_HIGH_RISK";
  if (commands.some(cmd => HARNESS_CONTROL_PATTERNS.some(rx => rx.test(cmd)))) return "L2_HIGH_RISK";
  const protectedGlobs = request.protectedPaths ?? [];
  if ((request.paths ?? []).some(path => protectedGlobs.some(glob => matchGlob(glob, path, request.platform)))) {
    return "L2_HIGH_RISK";
  }
  return "L1_SCOPED_WRITE";
}

// Strict request parsing. Unknown fields are rejected: a permissive parser must
// never feed an authorization decision (see SPEC E-19).
const REQUEST_FIELDS = new Set([
  "kind", "guardVersion", "operation", "taskId", "requirementRef", "paths", "commands",
  "host", "tool", "protectedPaths", "platform", "note"
]);

export function validateGuardRequest(request) {
  const errors = [];
  if (!request || typeof request !== "object" || Array.isArray(request)) return ["request must be an object"];
  for (const key of Object.keys(request)) {
    if (!REQUEST_FIELDS.has(key) && key !== "contractDigest") errors.push("unknown request field: " + key);
  }
  if (request.kind !== HARNESS_GUARD_REQUEST_KIND) errors.push("request kind must be " + HARNESS_GUARD_REQUEST_KIND);
  if (request.guardVersion !== HARNESS_GUARD_VERSION) errors.push("request guardVersion must be " + HARNESS_GUARD_VERSION);
  if (!OPERATION_SET.has(request.operation)) errors.push("request operation must be one of " + GUARD_OPERATIONS.join(", "));
  if (request.taskId !== undefined && request.taskId !== null && !isNonEmptyString(request.taskId))
    errors.push("request taskId must be a non-empty string");
  if (request.requirementRef !== undefined && request.requirementRef !== null && !isNonEmptyString(request.requirementRef))
    errors.push("request requirementRef must be a non-empty string");
  if (request.paths !== undefined && !arrayOfStrings(request.paths)) errors.push("request paths must be an array of strings");
  if (request.commands !== undefined && !arrayOfStrings(request.commands)) errors.push("request commands must be an array of strings");
  if (request.protectedPaths !== undefined && !arrayOfStrings(request.protectedPaths)) errors.push("request protectedPaths must be an array of strings");
  if (request.paths !== undefined && request.paths.length > 200) errors.push("request paths exceeds 200 entries");
  if (request.commands !== undefined && request.commands.length > 50) errors.push("request commands exceeds 50 entries");
  return errors;
}

// --- Owner authorization record -------------------------------------------
// A local, Owner-written record. It is EVALUATED, not trusted: callers supply
// the digest they measured, and the record is only as strong as the write
// boundary around it. The Guard never upgrades it to "signed" or "remote".

const AUTHORIZATION_FIELDS = new Set([
  "kind", "schemaVersion", "project", "spec", "task", "scope", "approval", "note"
]);
const AUTHORIZATION_PROJECT_FIELDS = new Set(["gitRoot", "baseSha"]);
const AUTHORIZATION_SPEC_FIELDS = new Set(["path", "sha256"]);
const AUTHORIZATION_TASK_FIELDS = new Set(["id", "requirementRef"]);
const AUTHORIZATION_SCOPE_FIELDS = new Set(["allowedPaths", "allowedOperations", "allowedCommands"]);
const AUTHORIZATION_APPROVAL_FIELDS = new Set(["ref", "recordedAt", "expiresAt", "authorizedBy"]);

export function validateAuthorizationRecord(record) {
  const errors = [];
  if (!record || typeof record !== "object" || Array.isArray(record)) return ["authorization must be an object"];
  for (const key of Object.keys(record)) if (!AUTHORIZATION_FIELDS.has(key)) errors.push("unknown authorization field: " + key);
  if (record.kind !== OWNER_AUTHORIZATION_KIND) errors.push("authorization kind must be " + OWNER_AUTHORIZATION_KIND);
  if (record.schemaVersion !== 1) errors.push("authorization schemaVersion must be 1");
  const project = record.project ?? {};
  for (const key of Object.keys(project)) if (!AUTHORIZATION_PROJECT_FIELDS.has(key)) errors.push("unknown authorization.project field: " + key);
  if (!isNonEmptyString(project.gitRoot)) errors.push("authorization project.gitRoot required");
  if (!HEX40.test(project.baseSha ?? "")) errors.push("authorization project.baseSha must be a 40-char commit");
  const spec = record.spec ?? {};
  for (const key of Object.keys(spec)) if (!AUTHORIZATION_SPEC_FIELDS.has(key)) errors.push("unknown authorization.spec field: " + key);
  if (!isNonEmptyString(spec.path)) errors.push("authorization spec.path required");
  if (!HEX64.test(spec.sha256 ?? "")) errors.push("authorization spec.sha256 must be a 64-char sha256");
  const task = record.task ?? {};
  for (const key of Object.keys(task)) if (!AUTHORIZATION_TASK_FIELDS.has(key)) errors.push("unknown authorization.task field: " + key);
  if (!isNonEmptyString(task.id)) errors.push("authorization task.id required");
  if (!isNonEmptyString(task.requirementRef)) errors.push("authorization task.requirementRef required");
  const scope = record.scope ?? {};
  for (const key of Object.keys(scope)) if (!AUTHORIZATION_SCOPE_FIELDS.has(key)) errors.push("unknown authorization.scope field: " + key);
  if (!arrayOfStrings(scope.allowedPaths) || scope.allowedPaths.length === 0) errors.push("authorization scope.allowedPaths must be a non-empty array");
  if (!arrayOfStrings(scope.allowedOperations) || scope.allowedOperations.length === 0) errors.push("authorization scope.allowedOperations must be a non-empty array");
  else if (scope.allowedOperations.some(op => !OPERATION_SET.has(op))) errors.push("authorization scope.allowedOperations has an unknown operation");
  if (scope.allowedCommands !== undefined && !arrayOfStrings(scope.allowedCommands)) errors.push("authorization scope.allowedCommands must be an array of strings");
  const approval = record.approval ?? {};
  for (const key of Object.keys(approval)) if (!AUTHORIZATION_APPROVAL_FIELDS.has(key)) errors.push("unknown authorization.approval field: " + key);
  if (!isNonEmptyString(approval.ref)) errors.push("authorization approval.ref required");
  if (!DATE.test(approval.recordedAt ?? "")) errors.push("authorization approval.recordedAt must be YYYY-MM-DD");
  if (!DATE.test(approval.expiresAt ?? "")) errors.push("authorization approval.expiresAt must be YYYY-MM-DD");
  if (approval.authorizedBy !== "owner") errors.push("authorization approval.authorizedBy must be owner");
  return errors;
}

function sameProjectRoot(a, b, platform) {
  const na = normalizePath(a);
  const nb = normalizePath(b);
  return platform === "win32" ? na.toLowerCase() === nb.toLowerCase() : na === nb;
}

// Assess the authorization separately from the engineering decision. Every
// failure names a different reason so the receipt can say what is missing.
export function assessAuthorization({ request, target, authorization, authorizationDigest, spec, now, platform }) {
  const reasons = [];
  const note = msg => reasons.push({ code: msg.code, message: msg.message });
  const status = {
    status: "AUTHORIZATION_MISSING",
    trust: "UNVERIFIED_AUTHORIZATION",
    record: null,
    digest: authorizationDigest ?? null
  };
  if (!authorization) {
    note({ code: "AUTHORIZATION_MISSING", message: "No Owner authorization record for this project; writes and commands cannot be authorized by declaration." });
    return { status: { ...status, status: "AUTHORIZATION_MISSING" }, valid: false, reasons };
  }
  const errors = validateAuthorizationRecord(authorization);
  if (errors.length) {
    status.status = "AUTHORIZATION_INVALID";
    for (const e of errors) note({ code: "AUTHORIZATION_INVALID", message: e });
    return { status, valid: false, reasons };
  }
  status.record = {
    ref: authorization.approval.ref,
    taskId: authorization.task.id,
    expiresAt: authorization.approval.expiresAt,
    authorizedBy: authorization.approval.authorizedBy
  };
  // Digest pinning: the caller measured the record on disk and knows the value
  // recorded at connect time. A mismatch means the record changed afterwards.
  if (authorizationDigest?.expected && authorizationDigest?.actual &&
      authorizationDigest.expected !== authorizationDigest.actual) {
    status.status = "AUTHORIZATION_TAMPERED";
    note({ code: "AUTHORIZATION_TAMPERED", message: "Authorization record digest does not match the digest recorded at connect time; re-authorize from the Owner side." });
    return { status, valid: false, reasons };
  }
  if (!authorizationDigest?.expected) {
    status.status = "AUTHORIZATION_UNPINNED";
    status.trust = "LOCAL_RECORD_UNPINNED";
    note({ code: "AUTHORIZATION_UNPINNED", message: "Authorization record is not pinned to a connect-time digest; treat it as local and unpinned." });
  }
  if (!target?.gitRoot || !sameProjectRoot(authorization.project.gitRoot, target.gitRoot, platform)) {
    status.status = "AUTHORIZATION_PROJECT_MISMATCH";
    note({ code: "AUTHORIZATION_PROJECT_MISMATCH", message: "Authorization was recorded for a different project root." });
    return { status, valid: false, reasons };
  }
  if ((target.headSha ?? "UNKNOWN") !== authorization.project.baseSha) {
    status.status = "AUTHORIZATION_STALE";
    note({ code: "AUTHORIZATION_STALE", message: "Authorization baseline commit does not match the current HEAD; re-approve on the current candidate." });
    return { status, valid: false, reasons };
  }
  if (spec?.sha256 && spec.sha256 !== authorization.spec.sha256) {
    status.status = "AUTHORIZATION_SPEC_CHANGED";
    note({ code: "AUTHORIZATION_SPEC_CHANGED", message: "The Spec content changed after approval; the approval no longer covers the current Spec." });
    return { status, valid: false, reasons };
  }
  if (!spec?.sha256) {
    status.status = "AUTHORIZATION_SPEC_UNVERIFIED";
    note({ code: "AUTHORIZATION_SPEC_UNVERIFIED", message: "The Spec digest could not be measured; approval coverage for the Spec is unverified." });
  }
  if (request.taskId && request.taskId !== authorization.task.id) {
    status.status = "AUTHORIZATION_TASK_MISMATCH";
    note({ code: "AUTHORIZATION_TASK_MISMATCH", message: "Request task does not match the authorized task." });
    return { status, valid: false, reasons };
  }
  if (request.requirementRef && request.requirementRef !== authorization.task.requirementRef) {
    status.status = "AUTHORIZATION_REQUIREMENT_MISMATCH";
    note({ code: "AUTHORIZATION_REQUIREMENT_MISMATCH", message: "Request requirement reference does not match the authorized requirement." });
    return { status, valid: false, reasons };
  }
  if (now && authorization.approval.expiresAt < now) {
    status.status = "AUTHORIZATION_EXPIRED";
    note({ code: "AUTHORIZATION_EXPIRED", message: "Authorization expired on " + authorization.approval.expiresAt + "." });
    return { status, valid: false, reasons };
  }
  if (!authorization.scope.allowedOperations.includes(request.operation)) {
    status.status = "AUTHORIZATION_OPERATION_MISMATCH";
    note({ code: "AUTHORIZATION_OPERATION_MISMATCH", message: "Operation " + request.operation + " is not in the authorized operation set." });
    return { status, valid: false, reasons };
  }
  const paths = request.paths ?? [];
  const outside = paths.filter(path => !authorization.scope.allowedPaths.some(glob => matchGlob(glob, path, platform)));
  if (outside.length) {
    status.status = "AUTHORIZATION_SCOPE_MISMATCH";
    note({ code: "AUTHORIZATION_SCOPE_MISMATCH", message: "Path(s) outside the approved scope: " + outside.slice(0, 5).join(", ") });
    return { status, valid: false, reasons };
  }
  const allowedCommands = authorization.scope.allowedCommands ?? [];
  const commands = request.commands ?? [];
  if (commands.length && allowedCommands.length) {
    const denied = commands.filter(cmd => !allowedCommands.some(prefix => cmd.trim().startsWith(prefix)));
    if (denied.length) {
      status.status = "AUTHORIZATION_COMMAND_MISMATCH";
      note({ code: "AUTHORIZATION_COMMAND_MISMATCH", message: "Command not in the authorized command set: " + denied.slice(0, 3).join(" | ") });
      return { status, valid: false, reasons };
    }
  }
  // Every structural check passed. This still proves only that a local record
  // binds the project, Spec, task and scope; it does not prove a remote signature.
  status.status = authorizationDigest?.expected ? "AUTHORIZATION_VALID_LOCAL" : "AUTHORIZATION_VALID_UNPINNED";
  status.trust = "LOCAL_RECORD_NOT_SIGNED";
  note({
    code: "AUTHORIZATION_VALID_LOCAL",
    message: "Owner-recorded local authorization matches project, baseline, Spec, task and scope. It is not a remote signature."
  });
  return { status, valid: true, reasons };
}

function decisionOut(decision, extra) {
  return {
    kind: HARNESS_GUARD_DECISION_KIND,
    guardVersion: HARNESS_GUARD_VERSION,
    decision,
    riskClass: extra.riskClass,
    reasonCodes: [...new Set((extra.reasons ?? []).map(r => r.code))],
    reasons: extra.reasons ?? [],
    contractDigest: extra.contractDigest ?? null,
    authorization: extra.authorization ?? null,
    engineering: extra.engineering ?? null,
    target: extra.target ?? null,
    failClosed: extra.failClosed === true,
    limits: extra.limits ?? DEFAULT_LIMITS,
    notes: extra.notes ?? []
  };
}

export const DEFAULT_LIMITS = Object.freeze([
  "A local hook is an execution constraint inside a controlled host, not an unbypassable security boundary.",
  "Local authorization records prove binding and scope, not a remote signature or two independent humans.",
  "Command inspection is heuristic text matching; shell syntax can evade it.",
  "A fully privileged local agent can modify hooks, the guard or the authorization record; independent CI is the fallback."
]);

const EMPTY_ENGINEERING_ERROR = {
  type: "CONTRACT_ERROR",
  canProceed: false,
  reasons: [{ code: "CONTRACT_MISSING", message: "Guard requires composed engineering inputs (route, requirement, target) for write/command decisions." }]
};

// Evaluate one operation. Pure: all state arrives in the arguments.
export function evaluateGuard({ request, context = {} }) {
  const platform = context.platform ?? request?.platform ?? "linux";
  const reasons = [];
  const add = (code, message) => reasons.push({ code, message });
  // The worktree state is reported for every non-read decision. A dirty tree is
  // normal during development, so it is surfaced, never denied on its own.
  const targetSummary = context.target
    ? { gitRoot: context.target.gitRoot ?? null, headSha: context.target.headSha ?? null, dirty: context.target.dirty === true }
    : null;
  const out = (decision, extra = {}) => decisionOut(decision, { target: targetSummary, ...extra });
  const requestErrors = validateGuardRequest(request);
  if (requestErrors.length) {
    for (const e of requestErrors) add("INVALID_REQUEST", e);
    return out("DENY", {
      riskClass: "L2_HIGH_RISK", reasons, contractDigest: context.contractDigest ?? null,
      failClosed: true, notes: ["Invalid Guard request is denied, never defaulted open."]
    });
  }
  const req = {
    ...request,
    paths: request.paths ?? [],
    commands: request.commands ?? [],
    // Protected paths are a union: a caller may add protected scope, never
    // remove scope that the connect-time configuration declared.
    protectedPaths: [...new Set([...(context.protectedPaths ?? []), ...(request.protectedPaths ?? [])])],
    platform
  };
  const riskClass = classifyRisk(req);

  // L0 is allowed: read-only analysis must not be blocked by unrelated gates.
  if (riskClass === "L0_READ_ONLY") {
    add("L0_READ_ONLY", "Read-only operation; no write authorization required.");
    if (context.hostGuard === "NOT_INSTALLED") add("HOOK_NOT_INSTALLED", "Host hooks are not installed; L0 is unaffected.");
    return out("ALLOW", { riskClass, reasons, contractDigest: context.contractDigest ?? null, authorization: null });
  }
  if (targetSummary?.dirty) {
    add("WORKTREE_DIRTY", "Target worktree has uncommitted changes; authorization binds commit " +
      (targetSummary.headSha ?? "UNKNOWN") + ", not the working tree. Produce evidence and delivery from a clean candidate.");
  }

  // Verifier integrity is checked before authorization: a modified guard or
  // verifier invalidates every later conclusion it would produce.
  const verifier = context.verifier ?? null;
  if (verifier?.expectedDigest) {
    if (!verifier.actualDigest) {
      add("VERIFIER_UNVERIFIED", "The guard/verifier implementation digest could not be measured.");
      add("FAIL_CLOSED", "Missing verifier identity is treated as compromised for write/command operations.");
      return out("DENY", { riskClass, reasons, contractDigest: context.contractDigest ?? null, failClosed: true });
    }
    if (verifier.actualDigest !== verifier.expectedDigest) {
      add("VERIFIER_MODIFIED", "The guard/verifier implementation changed since connect recorded its digest.");
      add("FAIL_CLOSED", "A modified verifier cannot authorize its own operations.");
      return out("DENY", { riskClass, reasons, contractDigest: context.contractDigest ?? null, failClosed: true });
    }
    add("VERIFIER_INTEGRITY_OK", "Guard implementation digest matches the connect-time record.");
  } else if (context.requireVerifier === true) {
    add("VERIFIER_UNVERIFIED", "No expected verifier digest is configured; the guard identity is unverified.");
    add("FAIL_CLOSED", "Write/command operations require a verifier identity.");
    return out("DENY", { riskClass, reasons, contractDigest: context.contractDigest ?? null, failClosed: true });
  }

  if (riskClass === "L2_HIGH_RISK") {
    const destructive = (req.commands ?? []).some(cmd => DESTRUCTIVE_COMMAND_PATTERNS.some(rx => rx.test(cmd))) ||
      req.operation === "destructive";
    if (destructive) {
      add("DESTRUCTIVE_COMMAND", "Destructive operation detected; the Guard never authorizes it automatically.");
      add("REQUIRE_OWNER_DECISION", "Owner authorization must be provided outside the Guard through a protected mechanism.");
      return out("REQUIRE_OWNER_DECISION", {
        riskClass, reasons, contractDigest: context.contractDigest ?? null, failClosed: false,
        notes: ["Destructive operations require an Owner decision and a recorded rollback plan."]
      });
    }
    const protectedHit = req.paths.filter(path => req.protectedPaths.some(glob => matchGlob(glob, path, platform)));
    if (protectedHit.length) add("PROTECTED_PATH", "Touches protected path(s): " + protectedHit.slice(0, 5).join(", "));
    if (HIGH_RISK_OPERATIONS.has(req.operation)) add("HIGH_RISK_OPERATION", "Operation " + req.operation + " is L2 by definition.");
    if ((req.commands ?? []).length) add("HIGH_RISK_COMMAND", "Command reaches a remote or destructive surface.");
    add("REMOTE_ENFORCEMENT_REQUIRED", "Merge/release/deploy/spend and protected-asset changes stay REQUIRE_OWNER_DECISION even with a local record.");
    return out("REQUIRE_OWNER_DECISION", {
      riskClass, reasons, contractDigest: context.contractDigest ?? null,
      notes: ["Guard does not grant release, merge, deploy, spend or destructive authority locally."]
    });
  }

  // L1: engineering decision first, then real operation authorization.
  const decisionInputs = context.decisionInputs ?? null;
  if (!decisionInputs) {
    add("CONTRACT_MISSING", "No composed engineering inputs; L1 cannot be evaluated.");
    add("FAIL_CLOSED", "Missing contract is denied for scoped writes.");
    return out("DENY", {
      riskClass, reasons, engineering: EMPTY_ENGINEERING_ERROR,
      contractDigest: context.contractDigest ?? null, failClosed: true
    });
  }
  let engineering;
  try {
    engineering = decideNext(decisionInputs);
  } catch (e) {
    add("ENGINEERING_ERROR", "decideNext failed: " + e.message);
    add("FAIL_CLOSED", "A failing decision core is denied for scoped writes.");
    return out("DENY", { riskClass, reasons, contractDigest: context.contractDigest ?? null, failClosed: true });
  }
  const engineeringSummary = {
    type: engineering.type,
    canProceed: engineering.canProceed === true,
    reasons: (engineering.reasons ?? []).slice(0, 8),
    stageId: engineering.currentStageId ?? null
  };
  if (engineering.type !== "CAN_EXECUTE" && engineering.type !== "CAN_ADVANCE") {
    add("ENGINEERING_" + engineering.type, "Engineering decision is " + engineering.type + ", not CAN_EXECUTE/CAN_ADVANCE.");
    const chosen = OWNER_ONLY_DECISIONS.has(engineering.type) ? "REQUIRE_OWNER_DECISION" : "DENY";
    return out(chosen, {
      riskClass, reasons, engineering: engineeringSummary,
      contractDigest: context.contractDigest ?? null, failClosed: false
    });
  }
  add("ENGINEERING_DECISION_ALLOW", "decideNext allows execution of the current authorized task.");

  const assessment = assessAuthorization({
    request: req,
    target: context.target ?? null,
    authorization: context.authorization ?? null,
    authorizationDigest: context.authorizationDigest ?? null,
    spec: context.spec ?? null,
    now: context.now ?? null,
    platform
  });
  reasons.push(...assessment.reasons);
  if (!assessment.valid) {
    const statusCode = assessment.status.status;
    // A changed Spec, a stale baseline or an edited record needs a new Owner
    // decision; a missing record is simply denied.
    const ownerNeeded = ["AUTHORIZATION_SPEC_CHANGED", "AUTHORIZATION_STALE", "AUTHORIZATION_TAMPERED"].includes(statusCode);
    return out(ownerNeeded ? "REQUIRE_OWNER_DECISION" : "DENY", {
      riskClass, reasons, engineering: engineeringSummary,
      contractDigest: context.contractDigest ?? null,
      authorization: assessment.status,
      failClosed: false
    });
  }
  add("SCOPE_OK", "Paths and commands are inside the approved task scope.");
  if (context.agentCanWriteVerifier === true)
    add("LOCAL_TRUST_LIMIT", "The implementing agent can write the guard/verifier path; local enforcement is opportunistic, CI must fall back.");
  return out("ALLOW", {
    riskClass, reasons, engineering: engineeringSummary,
    contractDigest: context.contractDigest ?? null,
    authorization: assessment.status,
    notes: ["Allowed inside the approved task scope. Evidence still has to be produced and independently checked."]
  });
}

export function guardExitCode(decision) {
  return GUARD_EXIT_CODES[decision?.decision] ?? GUARD_EXIT_CODES.CONTRACT_ERROR;
}

export function renderGuardDecisionText(decision) {
  const lines = [
    "HARNESS GUARD · " + decision.guardVersion,
    "Decision: " + decision.decision + " · risk " + decision.riskClass +
      " · exit " + guardExitCode(decision) + (decision.failClosed ? " · fail-closed" : ""),
    "Authorization: " + (decision.authorization?.status ?? "NOT_REQUIRED_READ_ONLY") +
      (decision.authorization?.trust ? " · " + decision.authorization.trust : ""),
    decision.engineering ? "Engineering: " + decision.engineering.type + " (decideNext)" : null,
    "Reasons:",
    ...decision.reasons.map(r => "  - [" + r.code + "] " + r.message),
    ...(decision.notes ?? []).map(n => "  · " + n),
    ...(decision.limits ?? []).map(l => "  ! " + l),
    ""
  ].filter(x => x !== null);
  return lines.join("\n");
}
