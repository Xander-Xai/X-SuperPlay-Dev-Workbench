// Evidence hardening. Imported evidence is a claim; this module checks whether
// that claim can even correspond to the candidate it names. It proves byte
// identity and asset integrity, never execution or business acceptance.
import { EXECUTED_LAYERS } from "./evidence.mjs";
import { matchGlob, normalizePath } from "./harness-guard.mjs";

export const EVIDENCE_AUDIT_KIND = "XANDER_EVIDENCE_AUDIT";
export const EVIDENCE_AUDIT_VERDICTS = Object.freeze(["PASS", "FAIL", "NOT_RUN"]);

export const DEFAULT_PROTECTED_TEST_GLOBS = Object.freeze([
  "test/**", "tests/**", "__tests__/**", "spec/**",
  "**/*.test.*", "**/*.spec.*"
]);

export function isTestAsset(path, globs = DEFAULT_PROTECTED_TEST_GLOBS, platform = "linux") {
  return globs.some(glob => matchGlob(glob, normalizePath(path), platform));
}

const blocking = (code, message, extra = {}) => ({ code, severity: "BLOCKING", message, ...extra });
const warning = (code, message, extra = {}) => ({ code, severity: "WARNING", message, ...extra });
const info = (code, message, extra = {}) => ({ code, severity: "INFO", message, ...extra });

// `changedFiles` is measured by the caller from real Git history:
//   { path, status: added|modified|deleted|renamed, assertionsBefore, assertionsAfter,
//     skipMarkersAdded, thresholdDrops: [{key, before, after}] }
export function evaluateEvidenceIntegrity({
  report,
  candidate,
  baseline,
  changedFiles = [],
  artifactChecks = null,
  protectedTestGlobs = DEFAULT_PROTECTED_TEST_GLOBS,
  platform = "linux"
} = {}) {
  const findings = [];
  if (!report) {
    findings.push(blocking("EVIDENCE_MISSING", "No LOCAL_EVIDENCE_REPORT was supplied; integrity cannot be judged."));
    return { kind: EVIDENCE_AUDIT_KIND, verdict: "NOT_RUN", findings, candidate, baseline, note: "Nothing to audit." };
  }
  const candSha = candidate?.sha ?? "UNKNOWN";
  if (!/^[0-9a-f]{40}$/.test(candSha))
    findings.push(blocking("EVIDENCE_CANDIDATE_UNKNOWN", "Candidate commit is unknown; evidence cannot bind to a candidate."));
  if (candidate?.dirty === true)
    findings.push(blocking("EVIDENCE_WORKTREE_DIRTY", "Worktree has uncommitted changes; evidence does not prove the committed candidate."));
  const sourceCommit = report.identityChain?.sourceCommit ?? "UNKNOWN";
  if (!report.identityChain || sourceCommit === "UNKNOWN") {
    findings.push(blocking("EVIDENCE_IDENTITY_MISSING", "Evidence has no identityChain.sourceCommit."));
  } else if (/^[0-9a-f]{40}$/.test(candSha) && sourceCommit !== candSha) {
    findings.push(blocking("EVIDENCE_STALE_SHA", "Evidence was recorded on " + sourceCommit + " but the candidate is " + candSha + "; old evidence cannot verify new code."));
  }
  if (baseline?.sha && /^[0-9a-f]{40}$/.test(baseline.sha) && baseline.sha === candSha)
    findings.push(info("EVIDENCE_EMPTY_DIFF", "Baseline equals candidate; there is no change to verify."));

  for (const item of report.items ?? []) {
    if (item.state === "VERIFIED" && !EXECUTED_LAYERS.includes(item.layer)) {
      findings.push(blocking("EVIDENCE_LAYER_NOT_EXECUTED",
        "VERIFIED item on stage " + item.stage + "/" + item.kind + " uses layer " + item.layer + ", which is not an executed layer."));
    }
  }
  if (!(report.items ?? []).length)
    findings.push(warning("EVIDENCE_NO_ITEMS", "The report contains no evidence items."));

  for (const file of changedFiles) {
    const path = normalizePath(file.path);
    const testAsset = file.isTestAsset === true || isTestAsset(path, protectedTestGlobs, platform);
    if (!testAsset) continue;
    if (file.status === "deleted") {
      findings.push(blocking("TEST_ASSET_DELETED", "Protected test asset was deleted: " + path));
      continue;
    }
    if (file.status === "added") continue;
    if ((file.skipMarkersAdded ?? 0) > 0) {
      findings.push(blocking("TEST_SKIP_ADDED", "Added skip/only/todo marker(s) in " + path + "; skipped checks cannot prove a pass."));
    }
    if (Number.isFinite(file.assertionsBefore) && Number.isFinite(file.assertionsAfter) &&
        file.assertionsAfter < file.assertionsBefore) {
      findings.push(blocking("TEST_ASSERTIONS_DECREASED",
        "Assertions decreased in " + path + ": " + file.assertionsBefore + " → " + file.assertionsAfter + ". Lowering coverage is not a pass."));
    }
    for (const drop of file.thresholdDrops ?? []) {
      findings.push(blocking("THRESHOLD_LOWERED",
        "Threshold " + drop.key + " decreased in " + path + ": " + drop.before + " → " + drop.after + "."));
    }
    findings.push(warning("TEST_ASSET_MODIFIED",
      "Protected test asset changed: " + path + ". Enablement is not proof; an independent reviewer must inspect the change."));
  }

  if (Array.isArray(artifactChecks)) {
    for (const artifact of artifactChecks) {
      const label = artifact.locator ?? "UNKNOWN";
      if (artifact.source === "worktree_unbound") {
        findings.push(blocking("ARTIFACT_NOT_IN_CANDIDATE",
          "Artifact " + label + " is not present in the candidate commit; a current-worktree file cannot bind it to this candidate. Commit the artifact or supply candidate-bound evidence."));
        continue;
      }
      if (artifact.source === "outside_target" || artifact.source === "missing") {
        findings.push(blocking("ARTIFACT_UNVERIFIABLE",
          "Artifact " + label + " is named by an identity record but cannot be read at the candidate or in the worktree; the claim is unverifiable."));
        continue;
      }
      if (!artifact.expectedDigest || !artifact.actualDigest) {
        findings.push(warning("ARTIFACT_UNVERIFIED",
          "Artifact " + label + " could not be re-hashed; its identity is a record only."));
        continue;
      }
      if (artifact.expectedDigest !== artifact.actualDigest) {
        findings.push(blocking("ARTIFACT_DIGEST_MISMATCH",
          "Artifact " + label + " digest differs from the recorded identity."));
      } else {
        findings.push(info("ARTIFACT_DIGEST_OK", "Artifact " + label + " matches its recorded sha256."));
      }
    }
  }

  const failures = findings.filter(f => f.severity === "BLOCKING");
  return {
    kind: EVIDENCE_AUDIT_KIND,
    verdict: failures.length ? "FAIL" : "PASS",
    findings,
    candidate: { sha: candSha, dirty: candidate?.dirty ?? null },
    baseline: { sha: baseline?.sha ?? "UNKNOWN" },
    sourceCommit,
    note: "PASS means the claim is internally consistent with this candidate and its protected assets; it does not prove execution or acceptance."
  };
}

// Count assertion-ish statements and skip markers in a test file. Bounded and
// textual: it is a downgrade detector, not a test runner.
export function testAssetSignals(text) {
  const src = String(text ?? "");
  const assertions = (src.match(/\b(?:test|it|assert|expect)\s*\(/g) ?? []).length;
  const skipMarkers = (src.match(/\b(?:test|it|describe)\s*\.\s*(?:skip|only|todo)\b|\bx(?:it|describe|test)\s*\(/g) ?? []).length;
  return { assertions, skipMarkers };
}

// Numeric thresholds in test and config text. The caller supplies the before/
// after text; only keys present in both are compared.
export function thresholdValues(text) {
  const values = {};
  const rx = /["']?\b(threshold|min|minimum|maxFailures|minCoverage|coverage)\b["']?\s*[:=]\s*(\d+(?:\.\d+)?)/gi;
  let m;
  while ((m = rx.exec(String(text ?? "")))) {
    const key = m[1].toLowerCase();
    if (!Object.hasOwn(values, key)) values[key] = Number(m[2]);
  }
  return values;
}
