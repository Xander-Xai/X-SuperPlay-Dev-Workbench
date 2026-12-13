// Harness diagnostics for `xander doctor`: version/SHA, host, hooks, guard,
// authorization, CI definition and connect freshness. Read-only and offline.
// A configured file is not evidence of enforcement: CI stays PARTIAL until a
// remote check is actually observed.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { validateAuthorizationRecord } from "../src/harness-guard.mjs";
import {
  DEFAULT_PROTECTED_PATHS, GUARD_CORE, GUARD_SCRIPT, detectHost, mergeProtectedPaths, projectDir,
  readJson, sha256File, specDigest, workbenchIdentity
} from "./harness-common.mjs";
import { targetRepoState } from "./native-progress.mjs";

const STATUS_WEIGHT = { NOT_RUN: 0, READY: 0, PARTIAL: 1, STALE: 1, BLOCKED: 2, FAIL: 2 };

export function runHarnessDoctor(root) {
  const target = resolve(root);
  const refreshCommand = "xander connect apply --target \"" + target + "\"";
  // The refresh entry is the command a user can run as printed; the base string
  // above stays dry-run so recommendations can append --apply themselves.
  const refreshRunnable = refreshCommand + " --apply";
  const git = targetRepoState(target);
  const workbench = workbenchIdentity();
  const pdir = git.gitRoot ? projectDir(git.gitRoot) : null;
  const manifest = pdir ? readJson(join(pdir, "connect-manifest.json")) : null;
  const guardConfigPath = pdir ? join(pdir, "guard-config.json") : null;
  const guardConfigExists = guardConfigPath ? existsSync(guardConfigPath) : false;
  const guardConfig = guardConfigExists ? readJson(guardConfigPath) : null;
  const authorizationPath = pdir ? join(pdir, "authorization.json") : null;
  const authorization = pdir ? readJson(join(pdir, "authorization.json")) : null;
  const pointer = readJson(join(target, ".xander", "harness", "connect.json"));
  const checks = [];
  const check = (id, status, evidence, recommendation = null, extra = {}) =>
    checks.push({ id, status, evidence, recommendation, ...extra });

  check("workbench", workbench.sha !== "UNKNOWN" ? "READY" : "PARTIAL",
    "version " + workbench.version + " · sha " + workbench.sha + " · root " + workbench.root,
    workbench.sha === "UNKNOWN" ? "Run from a Git checkout so the source identity can be recorded." : null,
    { version: workbench.version, sha: workbench.sha, guardCoreSha256: workbench.guardCoreSha256 });

  const host = detectHost("claude-code");
  check("host", host.status, host.version ? "claude " + host.version : host.note,
    host.status === "READY" ? null : "Install the Claude Code CLI before connecting.",
    { host: host.host, version: host.version });

  if (!git.gitRoot) check("project", "BLOCKED", "target is not a Git repository", "Connect requires a Git root.");
  else check("project", "READY", "git root " + git.gitRoot + " · HEAD " + git.headSha + (git.dirty === true ? " · dirty" : ""),
    git.dirty === true ? "Produce evidence on a clean candidate." : null);

  if (!manifest) {
    check("connect", "NOT_RUN", "no connect manifest for this project", "Run `xander connect plan`, then `" + refreshCommand + " --apply` with the route inputs.");
  } else {
    check("connect", "READY", "connected at " + manifest.updatedAt + " · project " + manifest.projectId);
    if (!guardConfigExists) check("guard-config", "BLOCKED", "guard-config.json is missing",
      "Restore guard-config.json from a trusted copy; a flagless refresh cannot reconstruct it. If the connection is intentionally being rebuilt, rerun with --recreate-config and the original route inputs; defaults are never applied silently.");
    else if (!guardConfig) check("guard-config", "BLOCKED", "guard-config.json is unreadable",
      "Restore it from a trusted copy. connect refuses to overwrite an unreadable config, and a refresh would change nothing.");
    else check("guard-config", "READY", "guard " + guardConfig.guardVersion + " · task " + guardConfig.route.task);
    if (!pointer) check("pointer", "PARTIAL", "in-repo connect pointer is missing", "Run `" + refreshCommand + " --apply`.");
    else if (pointer.projectId !== manifest.projectId) check("pointer", "BLOCKED", "pointer project does not match the manifest", "Run `" + refreshCommand + " --apply`; it rewrites only the pointer.");
    else check("pointer", "READY", "pointer matches project " + pointer.projectId);

    // Hooks must still be present and identical in intent.
    const settingsPath = join(target, ".claude", "settings.json");
    let hooksOk = false;
    let hooksEvidence = "project settings missing";
    if (existsSync(settingsPath)) {
      try {
        const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
        const events = ["PreToolUse", "PostToolUse", "SessionStart", "ConfigChange"];
        const missing = events.filter(event => !(Array.isArray(settings?.hooks?.[event]) &&
          settings.hooks[event].some(g => (g?.hooks ?? []).some(h => typeof h?.command === "string" &&
            h.command.includes("harness-hook.mjs") && h.command.includes("--event " + event)))));
        hooksOk = missing.length === 0;
        hooksEvidence = hooksOk ? "all four hook events present" : "missing or altered: " + missing.join(", ");
      } catch (e) { hooksEvidence = "settings unparseable: " + e.message; }
    }
    check("hooks", hooksOk ? "READY" : "BLOCKED", hooksEvidence,
      hooksOk ? null : "Run `" + refreshCommand + " --apply` (no extra flags); it re-adds only the harness hooks and preserves the work item, Spec, requirement refs and workflow. If someone else changed the file, investigate first.");

    const settingsSha = sha256File(settingsPath);
    const recordedSha = manifest.settings?.sha256 ?? null;
    if (recordedSha && settingsSha && settingsSha !== recordedSha)
      check("settings-digest", "STALE", "settings file changed since connect", "Run `" + refreshCommand + " --apply` to re-record the digest; refresh preserves the task, Spec, requirement refs and workflow.",
        { recorded: recordedSha, actual: settingsSha });
    else check("settings-digest", settingsSha ? "READY" : "BLOCKED", settingsSha ? "settings digest matches connect record" : "settings missing");

    const guardNow = sha256File(GUARD_CORE);
    const hookNow = sha256File(GUARD_SCRIPT);
    if (manifest.workbench?.guardCoreSha256 && guardNow !== manifest.workbench.guardCoreSha256)
      check("guard-integrity", "STALE", "guard core changed since connect", "Run `" + refreshCommand + " --apply` to refresh the verifier digest; this is a version update, not a config reset.",
        { recorded: manifest.workbench.guardCoreSha256, actual: guardNow });
    else check("guard-integrity", guardNow ? "READY" : "BLOCKED", "guard core digest matches connect record");
    if (manifest.workbench?.hookScriptSha256 && hookNow !== manifest.workbench.hookScriptSha256)
      check("hook-integrity", "STALE", "hook script changed since connect", "Run `" + refreshCommand + " --apply` to refresh the hook digest; this is a version update, not a config reset.");
    else check("hook-integrity", hookNow ? "READY" : "BLOCKED", "hook script digest matches connect record");

    if (manifest.workbench?.sha && manifest.workbench.sha !== "UNKNOWN" && manifest.workbench.sha !== workbench.sha)
      check("connect-freshness", "STALE", "connected from Workbench commit " + manifest.workbench.sha + " but current is " + workbench.sha,
        "Run `" + refreshCommand + " --apply` (no extra flags) to refresh the Workbench identity. Existing work item, Spec, requirement refs, workflow, protected paths and the Owner authorization are preserved.");
    else check("connect-freshness", "READY", "connected Workbench identity matches the current checkout");

    if (!authorizationPath || !authorization) {
      check("authorization", "PARTIAL", "no Owner authorization record; writes are denied until one is recorded",
        "Run `xander connect authorize --work-item <id> --requirement-ref <ref> --spec <path> --allow-path <glob> --expires <date> --approval-ref <ref> --apply` after the business task is approved.");
    } else {
      const errors = validateAuthorizationRecord(authorization);
      if (errors.length) check("authorization", "BLOCKED", "authorization invalid: " + errors.join("; "),
        "Re-record the authorization with `xander connect authorize`; refresh never repairs or revives an invalid record.");
      else if (authorization.project.baseSha !== git.headSha)
        check("authorization", "STALE", "authorization baseline " + authorization.project.baseSha + " != HEAD " + git.headSha,
          "Re-approve on the current candidate with `xander connect authorize`; refresh never rebases or extends an authorization.");
      else if (authorization.approval.expiresAt < new Date().toISOString().slice(0, 10))
        check("authorization", "STALE", "expired on " + authorization.approval.expiresAt,
          "Record a new Owner authorization with `xander connect authorize`; refresh never extends an expiry or revives an expired record.");
      else check("authorization", "READY", "task " + authorization.task.id + " · ref " + authorization.approval.ref +
        " · expires " + authorization.approval.expiresAt);
      if (authorization.spec?.path) {
        const spec = specDigest(git.gitRoot, authorization.spec.path);
        if (!spec?.sha256)
          check("spec-binding", "PARTIAL", "authorized Spec cannot be read: " + authorization.spec.path,
            "Restore the Spec file, then re-approve with `xander connect authorize`; the guard will not treat an unreadable Spec as approved.");
        else if (spec.sha256 !== authorization.spec.sha256)
          check("spec-binding", "STALE", "authorized Spec digest " + authorization.spec.sha256.slice(0, 12) + "… != current " + spec.sha256.slice(0, 12) + "…",
            "The Spec changed after approval. Re-approve with `xander connect authorize`; refresh never auto-approves a changed Spec.",
            { recorded: authorization.spec.sha256, actual: spec.sha256 });
        else check("spec-binding", "READY", "authorized Spec digest matches the current file");
      }
    }
    if (manifest.authorization?.sha256 && authorizationPath && sha256File(authorizationPath) !== manifest.authorization.sha256)
      check("authorization-digest", "BLOCKED", "authorization record changed since connect", "Re-authorize from the Owner side.");
    else if (manifest.authorization?.sha256) check("authorization-digest", "READY", "authorization digest matches connect record");
  }

  const ciPath = join(target, ".github", "workflows", "ci.yml");
  const govPath = join(target, ".github", "workflows", "governance.yml");
  if (!existsSync(ciPath)) check("ci", "NOT_RUN", "no .github/workflows/ci.yml in the target", "Use the target's native CI or connect the Workbench repository itself.");
  else check("ci", "PARTIAL", "CI definition present" + (existsSync(govPath) ? " with governance workflow" : " without governance workflow") +
    " · remote required check NOT_OBSERVED", "Remote enforcement is unverified; observe an actual failed run before claiming PASS.");

  const weight = Math.max(...checks.map(c => STATUS_WEIGHT[c.status] ?? 0));
  const status = !manifest ? "NOT_RUN"
    : weight >= 2 ? "BLOCKED"
    : weight >= 1 ? "PARTIAL"
    : checks.some(c => c.status === "READY") ? "READY" : "NOT_RUN";
  let protectedPaths = [...DEFAULT_PROTECTED_PATHS];
  try { protectedPaths = mergeProtectedPaths(guardConfig?.protectedPaths ?? []); }
  catch { /* the guard-config check already reports an invalid list */ }
  return {
    kind: "XANDER_HARNESS_DOCTOR",
    target,
    status,
    connected: !!manifest,
    checks,
    protectedPaths,
    refresh: manifest ? {
      command: refreshRunnable,
      argv: ["connect", "apply", "--target", target, "--apply"],
      preserves: ["workItemId", "route", "requirement", "spec", "protectedPaths", "authorization"],
      note: "Refresh without extra flags. apply/update merge with guard-config.json and never rewrite authorization.json."
    } : null,
    note: "Local diagnostics only. Remote CI, branch protection and business acceptance are separate states."
  };
}

export function harnessDoctorFindings(report) {
  if (!report.connected) return [];
  return report.checks
    .filter(c => ["BLOCKED", "STALE", "FAIL"].includes(c.status))
    .map(c => ({ kind: "harness-" + c.id, location: report.target, evidence: c.evidence, recommendation: c.recommendation ?? "Fix the harness state." }));
}

export function renderHarnessDoctor(report) {
  const lines = [
    "",
    "## harness (" + report.status + ")",
    ...report.checks.map(c => "- [" + c.id + "] " + c.status + " — " + c.evidence +
      (c.recommendation ? "\n  recommendation: " + c.recommendation : "")),
    "  ! " + report.note
  ];
  return lines.join("\n");
}
