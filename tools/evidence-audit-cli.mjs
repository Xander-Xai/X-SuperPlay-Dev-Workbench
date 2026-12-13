#!/usr/bin/env node
// `xander evidence audit`: bind an imported evidence report to a real Git
// candidate and check protected test assets. Read-only, offline.
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { normalizeEvidenceReport } from "../src/evidence.mjs";
import {
  DEFAULT_PROTECTED_TEST_GLOBS, evaluateEvidenceIntegrity, isTestAsset, testAssetSignals, thresholdValues
} from "../src/evidence-hardening.mjs";
import { git, gitBuffer, isInside, relPosix, sha256Buffer, sha256File } from "./harness-common.mjs";

const VALUE_FLAGS = new Set(["--target", "--evidence", "--baseline", "--candidate", "--protect"]);
const BOOL_FLAGS = new Set(["--json", "--help"]);

function parseArgs(argv) {
  const opts = { action: "audit", target: ".", evidence: null, baseline: null, candidate: null, protect: [], json: false, help: false };
  let i = 0;
  if (argv[0] && !argv[0].startsWith("--")) {
    if (argv[0] !== "audit") throw new Error("Unknown evidence action: " + argv[0]);
    i = 1;
  }
  for (; i < argv.length; i++) {
    const a = argv[i];
    if (BOOL_FLAGS.has(a)) {
      if (a === "--json") opts.json = true;
      if (a === "--help") opts.help = true;
      continue;
    }
    if (!VALUE_FLAGS.has(a)) throw new Error("Unknown option: " + a);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error("Missing value for " + a);
    i++;
    if (a === "--target") opts.target = value;
    else if (a === "--evidence") opts.evidence = value;
    else if (a === "--baseline") opts.baseline = value;
    else if (a === "--candidate") opts.candidate = value;
    else if (a === "--protect") opts.protect.push(value);
  }
  return opts;
}

function revParse(target, ref) {
  const r = git(target, "rev-parse", "--verify", ref + "^{commit}");
  return r.status === 0 ? r.stdout.trim() : null;
}

function readAt(target, sha, path) {
  const r = git(target, "show", sha + ":" + path);
  if (r.status !== 0) return null;
  return r.stdout.length > 2 * 1024 * 1024 ? null : r.stdout;
}

function parseNameStatus(output) {
  const files = [];
  for (const line of output.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = line.split("\t");
    const code = parts[0][0];
    if (code === "R" || code === "C") {
      files.push({ status: code === "R" ? "renamed" : "added", path: parts[2], from: parts[1] });
    } else {
      files.push({ status: code === "D" ? "deleted" : code === "A" ? "added" : "modified", path: parts[1] });
    }
  }
  return files;
}

export function runEvidenceAudit(opts, io = {}) {
  const log = io.log || console.log;
  const error = io.error || console.error;
  if (opts.help) { log(evidenceUsage()); return 0; }
  const target = resolve(opts.target);
  if (!existsSync(target) || !lstatSync(target).isDirectory()) {
    error("EVIDENCE AUDIT: target is not a directory");
    return 2;
  }
  if (!opts.evidence) { error("EVIDENCE AUDIT: --evidence is required"); return 2; }
  if (!opts.baseline) { error("EVIDENCE AUDIT: --baseline is required (explicit baseline commit)"); return 2; }

  const candidateSha = revParse(target, opts.candidate ?? "HEAD");
  const baselineSha = revParse(target, opts.baseline);
  if (!candidateSha || !baselineSha) {
    error("EVIDENCE AUDIT: baseline or candidate is not a commit in the target");
    return 2;
  }
  const ancestor = git(target, "merge-base", "--is-ancestor", baselineSha, candidateSha);
  if (ancestor.status !== 0) {
    error("EVIDENCE AUDIT: baseline " + baselineSha + " is not an ancestor of candidate " + candidateSha);
    return 2;
  }
  let report;
  try {
    report = normalizeEvidenceReport(JSON.parse(readFileSync(resolve(target, opts.evidence), "utf8")));
  } catch (e) {
    error("EVIDENCE AUDIT: cannot read a valid LOCAL_EVIDENCE_REPORT: " + e.message);
    return 2;
  }
  const status = git(target, "-c", "status.showUntrackedFiles=all", "status", "--porcelain");
  const changed = parseNameStatus(git(target, "diff", "--name-status", baselineSha, candidateSha).stdout ?? "");
  const protectedGlobs = [...DEFAULT_PROTECTED_TEST_GLOBS, ...opts.protect];
  const changedFiles = changed.map(file => {
    if (!isTestAsset(file.path, protectedGlobs, process.platform)) {
      return { path: file.path, status: file.status, isTestAsset: false };
    }
    const before = file.status === "added" ? "" : readAt(target, baselineSha, file.from ?? file.path) ?? "";
    const after = file.status === "deleted" ? "" : readAt(target, candidateSha, file.path) ?? "";
    const b = testAssetSignals(before);
    const a = testAssetSignals(after);
    const bt = thresholdValues(before);
    const at = thresholdValues(after);
    const thresholdDrops = Object.keys(bt)
      .filter(key => Object.hasOwn(at, key) && at[key] < bt[key])
      .map(key => ({ key, before: bt[key], after: at[key] }));
    return {
      path: file.path,
      status: file.status,
      isTestAsset: true,
      assertionsBefore: b.assertions,
      assertionsAfter: a.assertions,
      skipMarkersAdded: Math.max(0, a.skipMarkers - b.skipMarkers),
      thresholdDrops
    };
  });

  const toplevel = git(target, "rev-parse", "--show-toplevel");
  const gitRoot = toplevel.status === 0 ? resolve(toplevel.stdout.trim()) : target;
  const artifactChecks = (report.identities ?? [])
    .filter(identity => ["built_artifact", "reviewed_candidate"].includes(identity.kind))
    .map(identity => {
      const abs = resolve(target, identity.locator);
      if (!isInside(target, abs)) {
        return {
          kind: identity.kind, locator: identity.locator, expectedDigest: identity.digest,
          actualDigest: null, source: "outside_target", candidateBound: false
        };
      }
      // A Git-tracked artifact is read from the candidate commit itself. The
      // worktree may be at a different commit or carry local edits, so it is
      // never used to claim candidate identity.
      const blob = gitBuffer(target, "show", candidateSha + ":" + relPosix(gitRoot, abs));
      if (blob.status === 0) {
        return {
          kind: identity.kind, locator: identity.locator, expectedDigest: identity.digest,
          actualDigest: sha256Buffer(blob.stdout), source: "candidate_git_object", candidateBound: true
        };
      }
      const onDisk = existsSync(abs) && lstatSync(abs).isFile();
      return {
        kind: identity.kind, locator: identity.locator, expectedDigest: identity.digest,
        actualDigest: null,
        worktreeDigest: onDisk ? sha256File(abs) : null,
        source: onDisk ? "worktree_unbound" : "missing",
        candidateBound: false
      };
    });

  const result = evaluateEvidenceIntegrity({
    report,
    candidate: { sha: candidateSha, dirty: status.status === 0 ? status.stdout.trim().length > 0 : null },
    baseline: { sha: baselineSha },
    changedFiles,
    artifactChecks,
    protectedTestGlobs: protectedGlobs,
    platform: process.platform
  });
  result.target = target;
  log(JSON.stringify(result, null, 2));
  return result.verdict === "PASS" ? 0 : 1;
}

export function runEvidenceCli(argv, io = {}) {
  let opts;
  try { opts = parseArgs(argv); }
  catch (e) { (io.error || console.error)("EVIDENCE AUDIT INVALID INPUT: " + e.message); return 2; }
  return runEvidenceAudit(opts, io);
}

export function evidenceUsage() {
  return [
    "xander evidence audit --target <dir> --evidence <file> --baseline <sha> [--candidate <sha>] [--json]",
    "",
    "Binds an imported LOCAL_EVIDENCE_REPORT to a real Git candidate and checks",
    "protected test assets for deletions, added skips, assertion/threshold drops",
    "and artifact digests. Artifact bytes are read from the candidate commit; an",
    "untracked worktree file cannot bind to a candidate and fails the audit.",
    "Read-only.",
    "",
    "  --protect <glob>   extra protected test/config glob (repeatable)",
    "Exit: 0 PASS · 1 FAIL · 2 INVALID_INPUT",
    "PASS is internal consistency only; it is not execution or acceptance proof."
  ].join("\n");
}
