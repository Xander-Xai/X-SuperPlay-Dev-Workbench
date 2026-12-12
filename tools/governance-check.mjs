#!/usr/bin/env node
// Independent governance check for a candidate. It never executes candidate
// code: it compares content digests against a manifest that is read from the
// trusted base. Two modes:
//   local:  --base <sha> --head <sha>                    (git checkout)
//   CI:     --base-sha <sha> --head-sha <sha> --changed <json> --head-dir <dir>
//           (files fetched through the API, never checked out or executed)
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { git, isInside, sha256File } from "./harness-common.mjs";
import { matchGlob, normalizePath } from "../src/harness-guard.mjs";

const VALUE_FLAGS = new Set([
  "--base", "--head", "--base-sha", "--head-sha", "--changed", "--head-dir",
  "--manifest", "--target", "--allowed", "--evidence"
]);
const BOOL_FLAGS = new Set(["--json", "--help"]);

function parseArgs(argv) {
  const opts = {
    base: null, head: null, baseSha: null, headSha: null, changed: null, headDir: null,
    manifest: "governance/protected-files.json", target: ".", allowed: [], evidence: null,
    json: false, help: false
  };
  for (let i = 0; i < argv.length; i++) {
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
    if (a === "--allowed") opts.allowed.push(value);
    else opts[a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
  }
  return opts;
}

function loadManifest(target, path) {
  const raw = JSON.parse(readFileSync(resolve(target, path), "utf8"));
  if (!raw || raw.kind !== "WB_PROTECTED_FILES" || raw.schemaVersion !== 1)
    throw new Error("protected-files manifest kind/schemaVersion invalid");
  if (!Array.isArray(raw.patterns) || raw.patterns.some(p => typeof p !== "string"))
    throw new Error("manifest patterns must be strings");
  if (!raw.files || typeof raw.files !== "object" || Array.isArray(raw.files))
    throw new Error("manifest files must be an object of path → sha256");
  for (const [path, digest] of Object.entries(raw.files)) {
    if (!/^[0-9a-f]{64}$/.test(digest)) throw new Error("manifest digest invalid for " + path);
  }
  return raw;
}

// Hash a committed blob exactly as git stores it (no working-tree conversion).
function sha256TextGit(target, rev, path) {
  const r = git(target, "show", rev + ":" + path);
  if (r.status !== 0) return null;
  return createHash("sha256").update(r.stdout, "utf8").digest("hex");
}

function digestsFromDir(dir, changed) {
  const map = {};
  for (const file of changed) {
    const abs = join(dir, file.filename);
    if (!isInside(dir, abs)) { map[file.filename] = null; continue; }
    map[file.filename] = existsSync(abs) ? sha256File(abs) : null;
  }
  return map;
}

function parseChangedFile(path) {
  const raw = JSON.parse(readFileSync(resolve(path), "utf8"));
  if (!Array.isArray(raw)) throw new Error("changed JSON must be an array");
  return raw.map(entry => {
    if (!entry || typeof entry.filename !== "string" || typeof entry.status !== "string")
      throw new Error("changed JSON entries need filename and status");
    if (entry.previous_filename !== undefined && typeof entry.previous_filename !== "string")
      throw new Error("changed JSON previous_filename must be a string");
    return { filename: entry.filename, status: entry.status, previousFilename: entry.previous_filename ?? null };
  });
}

function parseNameStatusLine(line) {
  const parts = line.split("\t");
  const code = parts[0] ?? "";
  if ((code.startsWith("R") || code.startsWith("C")) && parts.length >= 3) {
    return {
      previousFilename: parts[1],
      filename: parts[2],
      status: code.startsWith("R") ? "renamed" : "copied"
    };
  }
  return {
    filename: parts[parts.length - 1],
    status: code[0] === "D" ? "removed" : code[0] === "A" ? "added" : "modified"
  };
}

export function runGovernanceCheck(opts, io = {}) {
  const log = io.log || console.log;
  const error = io.error || console.error;
  if (opts.help) { log(governanceUsage()); return 0; }
  const target = resolve(opts.target);
  const findings = [];
  const add = (code, message, extra = {}) => findings.push({ code, message, ...extra });
  let manifest;
  try { manifest = loadManifest(target, opts.manifest); }
  catch (e) { error("GOVERNANCE: cannot read manifest: " + e.message); return 2; }

  const isLocal = !!(opts.base && opts.head);
  const isApi = !!(opts.baseSha && opts.headSha && opts.changed && opts.headDir);
  if (!isLocal && !isApi) {
    error("GOVERNANCE: provide --base/--head or --base-sha/--head-sha/--changed/--head-dir");
    return 2;
  }
  let changed;
  let headDigest;
  if (isLocal) {
    const diff = git(target, "diff", "--name-status", opts.base, opts.head);
    if (diff.status !== 0) { error("GOVERNANCE: git diff failed: " + diff.stderr); return 2; }
    changed = diff.stdout.split(/\r?\n/).filter(Boolean).map(parseNameStatusLine);
    headDigest = path => sha256TextGit(target, opts.head, path);
  } else {
    try { changed = parseChangedFile(opts.changed); }
    catch (e) { error("GOVERNANCE: cannot read changed file list: " + e.message); return 2; }
    const dirMap = digestsFromDir(resolve(opts.headDir), changed);
    headDigest = path => dirMap[path] ?? null;
  }

  const isProtected = path => manifest.patterns.some(pattern => matchGlob(pattern, path, process.platform));
  const samePath = (a, b) => {
    const na = normalizePath(resolve(target, a));
    const nb = normalizePath(resolve(target, b));
    return process.platform === "win32" ? na.toLowerCase() === nb.toLowerCase() : na === nb;
  };
  for (const file of changed) {
    if (file.previousFilename && file.previousFilename !== file.filename) {
      if (samePath(file.previousFilename, opts.manifest)) {
        add("PROTECTED_MANIFEST_MODIFIED", "The protected-files manifest was renamed or replaced; only an Owner-approved update may replace it: " + file.filename);
      } else if (isProtected(file.previousFilename) && manifest.files[file.previousFilename]) {
        add("PROTECTED_FILE_RENAMED_AWAY", "Protected file was renamed away from its approved path: " +
          file.previousFilename + " → " + file.filename);
      }
    }
    if (!isProtected(file.filename)) continue;
    // The manifest can never approve its own replacement. A candidate that
    // edits it is always reported; only an Owner-approved update may replace it.
    if (samePath(file.filename, opts.manifest)) {
      add("PROTECTED_MANIFEST_MODIFIED", "The protected-files manifest changed; only an Owner-approved update may replace it: " + file.filename);
      continue;
    }
    const recorded = manifest.files[file.filename];
    if (file.status === "removed") {
      if (recorded) add("PROTECTED_FILE_DELETED", "Protected file was deleted: " + file.filename);
      continue;
    }
    const actual = headDigest(file.filename);
    if (!recorded) {
      add("PROTECTED_FILE_ADDED_UNREVIEWED", "New file inside a protected pattern is not in the manifest: " + file.filename);
      continue;
    }
    if (actual === null) {
      add("PROTECTED_FILE_UNREADABLE", "Could not read candidate content for " + file.filename);
      continue;
    }
    if (actual !== recorded) {
      add("PROTECTED_FILE_MODIFIED", "Protected file differs from the approved manifest: " + file.filename,
        { recorded, actual });
    }
  }
  // A protected file that disappeared without appearing in the diff cannot
  // happen in git; the manifest check below covers base-side removals.
  for (const path of Object.keys(manifest.files)) {
    const inChanged = changed.find(f => f.filename === path);
    if (inChanged?.status === "removed") continue;
    if (isLocal) {
      const present = git(target, "cat-file", "-e", opts.head + ":" + path);
      if (present.status !== 0) add("PROTECTED_FILE_DELETED", "Protected file is absent at the candidate: " + path);
    }
  }

  if (opts.allowed.length) {
    for (const file of changed) {
      if (manifest.files[file.filename]) continue;
      if (!opts.allowed.some(glob => matchGlob(glob, file.filename, process.platform)))
        add("CHANGE_OUTSIDE_APPROVED_SCOPE", "Changed file is outside the approved scope: " + file.filename);
    }
  }

  if (opts.evidence) {
    try {
      const report = JSON.parse(readFileSync(resolve(target, opts.evidence), "utf8"));
      const source = report?.identities?.[0]?.sourceCommit ?? null;
      const headSha = isLocal
        ? git(target, "rev-parse", opts.head).stdout.trim()
        : opts.headSha;
      if (!source) add("EVIDENCE_IDENTITY_MISSING", "Evidence has no sourceCommit identity.");
      else if (source !== headSha) add("EVIDENCE_STALE_SHA", "Evidence sourceCommit does not match the candidate head.");
    } catch (e) {
      add("EVIDENCE_UNREADABLE", "Evidence file is not readable JSON: " + e.message);
    }
  }

  const verdict = findings.length ? "FAIL" : "PASS";
  const result = {
    kind: "WB_GOVERNANCE_CHECK",
    verdict,
    mode: isLocal ? "local" : "api",
    base: isLocal ? opts.base : opts.baseSha,
    head: isLocal ? opts.head : opts.headSha,
    manifest: opts.manifest,
    changed: changed.length,
    findings,
    note: "Verifies candidate content and protected assets only. It does not execute the candidate, prove honesty of the manifest source, or replace independent review."
  };
  log(JSON.stringify(result, null, 2));
  return verdict === "PASS" ? 0 : 1;
}

export function runGovernanceCli(argv, io = {}) {
  let opts;
  try { opts = parseArgs(argv); }
  catch (e) { (io.error || console.error)("GOVERNANCE INVALID INPUT: " + e.message); return 2; }
  return runGovernanceCheck(opts, io);
}

export function governanceUsage() {
  return [
    "xander governance --base <sha> --head <sha> [--manifest governance/protected-files.json] [--json]",
    "xander governance --base-sha <sha> --head-sha <sha> --changed <pr-files.json> --head-dir <dir>",
    "",
    "Compares candidate content against the protected-files manifest without",
    "executing candidate code. Never checks out a pull request.",
    "  --allowed <glob>   optional approved-scope glob (repeatable)",
    "  --evidence <file>  optional evidence report; its sourceCommit must equal the head",
    "Exit: 0 PASS · 1 FAIL · 2 INVALID_INPUT"
  ].join("\n");
}

function isDirectExecution(metaUrl) {
  if (!process.argv[1]) return false;
  const self = fileURLToPath(metaUrl);
  try { return realpathSync(process.argv[1]) === realpathSync(self); }
  catch { return resolve(process.argv[1]) === self; }
}

if (isDirectExecution(import.meta.url)) {
  try { process.exitCode = runGovernanceCli(process.argv.slice(2)); }
  catch (e) { console.error("GOVERNANCE ERROR: " + e.message); process.exitCode = 2; }
}
