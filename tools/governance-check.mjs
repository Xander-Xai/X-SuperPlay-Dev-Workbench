#!/usr/bin/env node
// Independent governance check for a candidate. It never executes candidate
// code and never reads the candidate's copy of the manifest. Three input modes:
//
//   local:  --base <rev> --head <rev>
//           Changed set and content come from Git objects. The manifest is read
//           from <base>:<manifest>, never from the worktree.
//   tree:   --base-sha/--head-sha + recursive Git trees + a blob directory
//           + --base-tree-sha/--head-tree-sha. The remote mode: trees and blobs
//           are pinned to the candidate commit; blobs are addressed by object id,
//           so file names cannot escape the blob directory.
//   files:  --changed <PR files json> --head-dir <dir>   (advisory only)
//           Accepts real GitHub "list pull request files" output, including the
//           `previous_filename: null` that jq emits for ordinary files. It cannot
//           prove that the changed list is complete, so coverage is PARTIAL.
//
// The manifest is always the trusted-base copy. Capabilities are reported
// separately: protected-asset integrity, approved scope, evidence consistency,
// evidence authenticity and authorization are distinct claims.
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { git, isInside, sha256Buffer, sha256File } from "./harness-common.mjs";
import { matchGlob, normalizePath } from "../src/harness-guard.mjs";

const MANIFEST_KIND = "WB_PROTECTED_FILES";
const SCOPE_KIND = "WB_APPROVED_SCOPE";
const HEX40 = /^[0-9a-f]{40}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const MAX_PROTECTED_BLOBS = 2000;
// Statuses GitHub's "list pull request files" endpoint can return. `changed`
// means a file-type change; `unchanged` does not normally appear in a PR list.
const PR_FILE_STATUSES = new Set(["added", "modified", "removed", "renamed", "copied", "changed", "unchanged"]);
const VALUE_FLAGS = new Set([
  "--base", "--head", "--base-sha", "--head-sha", "--changed", "--head-dir",
  "--manifest", "--target", "--allowed", "--allowed-file", "--evidence",
  "--base-tree", "--head-tree", "--base-tree-sha", "--head-tree-sha", "--blob-dir", "--require"
]);
const BOOL_FLAGS = new Set(["--json", "--help", "--plan-blobs"]);

function parseArgs(argv) {
  const opts = {
    base: null, head: null, baseSha: null, headSha: null, changed: null, headDir: null,
    manifest: "governance/protected-files.json", target: ".", allowed: [], allowedFile: null,
    evidence: null, baseTree: null, headTree: null, baseTreeSha: null, headTreeSha: null,
    blobDir: null, required: [], json: false, help: false, plan: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (BOOL_FLAGS.has(a)) {
      if (a === "--json") opts.json = true;
      if (a === "--help") opts.help = true;
      if (a === "--plan-blobs") opts.plan = true;
      continue;
    }
    if (!VALUE_FLAGS.has(a)) throw new Error("Unknown option: " + a);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error("Missing value for " + a);
    i++;
    if (a === "--allowed") opts.allowed.push(value);
    else if (a === "--require") opts.required.push(...value.split(",").map(s => s.trim()).filter(Boolean));
    else opts[a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
  }
  return opts;
}

// A repository-relative path that can safely be joined and compared.
function pathProblem(p) {
  if (typeof p !== "string" || p === "") return "path is empty";
  if (p.includes("\\")) return "path contains a backslash";
  if (p.startsWith("/")) return "path is absolute";
  for (const segment of p.split("/")) {
    if (segment === "" || segment === "." || segment === "..") return "path contains an unsafe segment";
  }
  return null;
}

function sha256Lf(path) {
  try { return createHash("sha256").update(readFileSync(path, "utf8").replace(/\r\n/g, "\n"), "utf8").digest("hex"); }
  catch { return null; }
}

function readTreeDoc(path) {
  const raw = JSON.parse(readFileSync(resolve(path), "utf8"));
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.tree))
    throw new Error("tree JSON must be an object with a tree array: " + path);
  if (typeof raw.sha !== "string" || !HEX40.test(raw.sha))
    throw new Error("tree JSON sha must be a 40-hex git object id: " + path);
  if (raw.truncated) throw new Error("tree JSON is truncated (truncated=true); a complete verification is impossible: " + path);
  const blobs = new Map();
  const unsupported = [];
  const seen = new Set();
  for (const entry of raw.tree) {
    if (!entry || typeof entry !== "object" || typeof entry.path !== "string" || typeof entry.type !== "string")
      throw new Error("tree entry is malformed in " + path);
    const problem = pathProblem(entry.path);
    if (problem) throw new Error("tree entry path invalid (" + problem + "): " + entry.path);
    if (seen.has(entry.path)) throw new Error("duplicate tree path: " + entry.path);
    seen.add(entry.path);
    if (entry.type === "blob") {
      if (!HEX40.test(String(entry.sha))) throw new Error("blob entry sha invalid: " + entry.path);
      blobs.set(entry.path, entry.sha);
    } else if (entry.type === "commit") {
      unsupported.push(entry.path); // submodule: content is not a blob
    } else if (entry.type !== "tree") {
      throw new Error("unsupported tree entry type: " + entry.type + " (" + entry.path + ")");
    }
  }
  return { sha: raw.sha, blobs, unsupported };
}

function treeShas(target, rev) {
  const r = git(target, "ls-tree", "-r", "-z", rev);
  if (r.status !== 0) throw new Error("git ls-tree failed for " + rev + ": " + (r.stderr || "").trim());
  const blobs = new Map();
  const unsupported = [];
  for (const line of r.stdout.split("\0")) {
    if (!line) continue;
    const tab = line.indexOf("\t");
    if (tab < 0) throw new Error("malformed git ls-tree output at " + rev);
    const [mode, type, sha] = line.slice(0, tab).split(" ");
    const path = line.slice(tab + 1);
    const problem = pathProblem(path);
    if (problem) throw new Error("git path invalid (" + problem + "): " + path);
    if (type === "blob") blobs.set(path, sha);
    else if (type === "commit") unsupported.push(path);
  }
  return { blobs, unsupported };
}

function parseNameStatusZ(text) {
  const parts = String(text).split("\0");
  const changes = [];
  let i = 0;
  while (i < parts.length) {
    const code = parts[i++];
    if (!code) continue;
    const letter = code[0];
    if (letter === "R" || letter === "C") {
      const from = parts[i++];
      const to = parts[i++];
      if (!from || !to) throw new Error("malformed rename entry from git diff");
      changes.push({ path: to, previousPath: from, status: letter === "R" ? "renamed" : "copied" });
      continue;
    }
    const path = parts[i++];
    if (!path) continue;
    const status = letter === "A" ? "added"
      : letter === "D" ? "removed"
        : letter === "M" || letter === "T" ? "modified"
          : null;
    if (!status) throw new Error("unsupported git diff status " + JSON.stringify(code) + " for " + path);
    changes.push({ path, previousPath: null, status });
  }
  return changes;
}

// Accepts the exact shape `gh api --paginate` + jq produces, including
// `previous_filename: null`, and the extra fields the REST API returns.
function parseChangedFile(path) {
  const raw = JSON.parse(readFileSync(resolve(path), "utf8"));
  if (!Array.isArray(raw)) throw new Error("changed JSON must be an array of pull-request file objects");
  const seen = new Set();
  return raw.map((entry, index) => {
    const where = "changed entry " + index;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error(where + " is not an object");
    const problem = pathProblem(entry.filename);
    if (problem) throw new Error(where + " filename invalid: " + problem);
    if (typeof entry.status !== "string" || !PR_FILE_STATUSES.has(entry.status))
      throw new Error(where + " has an unsupported status: " + JSON.stringify(entry.status));
    const previous = entry.previous_filename;
    if (previous !== undefined && previous !== null && typeof previous !== "string")
      throw new Error(where + " previous_filename must be a string or null");
    const needsPrevious = entry.status === "renamed" || entry.status === "copied";
    if (needsPrevious && (typeof previous !== "string" || previous === ""))
      throw new Error(where + " (" + entry.status + ") needs a non-empty previous_filename");
    if (typeof previous === "string" && previous !== "") {
      const previousProblem = pathProblem(previous);
      if (previousProblem) throw new Error(where + " previous_filename invalid: " + previousProblem);
    }
    if (seen.has(entry.filename)) throw new Error(where + " duplicates filename " + entry.filename);
    seen.add(entry.filename);
    return {
      path: entry.filename,
      previousPath: previous ?? null,
      status: entry.status === "changed" || entry.status === "unchanged" ? "modified" : entry.status
    };
  });
}

// Pair a removed path with a content-identical added path. Deterministic and
// used only to label a move; protection does not depend on it.
function pairRenames(changes, baseShas, headShas) {
  const removed = changes.filter(c => c.status === "removed");
  const added = changes.filter(c => c.status === "added");
  const addedBySha = new Map();
  for (const c of added) {
    const sha = headShas.get(c.path);
    if (!sha) continue;
    if (!addedBySha.has(sha)) addedBySha.set(sha, []);
    addedBySha.get(sha).push(c);
  }
  const used = new Set();
  for (const gone of removed) {
    const sha = baseShas.get(gone.path);
    const candidates = (addedBySha.get(sha) ?? []).filter(c => !used.has(c.path));
    if (!candidates.length) continue;
    const match = candidates.sort((a, b) => a.path.localeCompare(b.path))[0];
    used.add(match.path);
    gone.status = "renamed";
    gone.previousPath = gone.path;
    gone.path = match.path;
    match.status = "renamed";
    match.previousPath = gone.previousPath;
    match.merged = true;
  }
  return changes.filter(c => !c.merged);
}

function diffTrees(baseShas, headShas) {
  const changes = [];
  for (const [path, sha] of [...baseShas.entries()].sort()) {
    if (!headShas.has(path)) changes.push({ path, previousPath: null, status: "removed" });
    else if (headShas.get(path) !== sha) changes.push({ path, previousPath: null, status: "modified" });
  }
  for (const path of [...headShas.keys()].sort()) {
    if (!baseShas.has(path)) changes.push({ path, previousPath: null, status: "added" });
  }
  return pairRenames(changes, baseShas, headShas);
}

function snapshotFor(mode, opts, target) {
  if (mode === "local") {
    const diff = git(target, "diff", "--name-status", "-M", "-z", opts.base, opts.head);
    if (diff.status !== 0) throw new Error("git diff failed: " + (diff.stderr || "").trim());
    const baseTree = treeShas(target, opts.base);
    const headTree = treeShas(target, opts.head);
    return {
      kind: "local", complete: true,
      changes: parseNameStatusZ(diff.stdout),
      baseShas: baseTree.blobs, headShas: headTree.blobs,
      unsupported: [...baseTree.unsupported, ...headTree.unsupported],
      headDigest(path) {
        const r = git(target, "show", opts.head + ":" + path);
        return r.status === 0 ? createHash("sha256").update(r.stdout, "utf8").digest("hex") : null;
      }
    };
  }
  if (mode === "tree") {
    const baseDoc = readTreeDoc(opts.baseTree);
    const headDoc = readTreeDoc(opts.headTree);
    if (opts.baseTreeSha && baseDoc.sha !== opts.baseTreeSha)
      throw new Error("base tree sha mismatch: JSON has " + baseDoc.sha + ", expected " + opts.baseTreeSha);
    if (opts.headTreeSha && headDoc.sha !== opts.headTreeSha)
      throw new Error("head tree sha mismatch: JSON has " + headDoc.sha + ", expected " + opts.headTreeSha);
    const blobDir = resolve(opts.blobDir);
    const readBlob = sha => {
      if (!HEX40.test(String(sha))) return null;
      const abs = join(blobDir, sha);
      if (!isInside(blobDir, abs) || !existsSync(abs)) return null;
      return readFileSync(abs);
    };
    return {
      kind: "tree", complete: true,
      changes: diffTrees(baseDoc.blobs, headDoc.blobs),
      baseShas: baseDoc.blobs, headShas: headDoc.blobs,
      unsupported: [...baseDoc.unsupported, ...headDoc.unsupported],
      headDigest(path) {
        const sha = headDoc.blobs.get(path);
        if (!sha) return null;
        const body = readBlob(sha);
        return body ? sha256Buffer(body) : null;
      }
    };
  }
  const headDir = resolve(opts.headDir);
  return {
    kind: "files", complete: false,
    changes: parseChangedFile(opts.changed),
    baseShas: null, headShas: null, unsupported: [],
    headDigest(path) {
      const abs = join(headDir, path);
      if (!isInside(headDir, abs)) return null;
      return existsSync(abs) ? sha256File(abs) : null;
    }
  };
}

// Read a repository-relative file from the trusted base: the base revision's
// Git object in local mode, the trusted checkout in API modes. A candidate
// working-tree edit can never supply the manifest, the approved scope or the
// evidence report.
function readTrustedBaseFile(mode, target, opts, rel, label) {
  const problem = pathProblem(rel);
  if (problem) throw new Error(label + " path invalid: " + problem);
  if (mode === "local") {
    const r = git(target, "show", opts.base + ":" + rel);
    if (r.status !== 0) throw new Error(label + " is absent at the base revision " + opts.base + ":" + rel);
    return { text: r.stdout, origin: "git:" + opts.base + ":" + rel };
  }
  const abs = resolve(target, rel);
  if (!isInside(target, abs)) throw new Error(label + " is outside the trusted target checkout");
  if (!existsSync(abs)) throw new Error(label + " not found at " + abs);
  return { text: readFileSync(abs, "utf8"), origin: "checkout:" + rel };
}

function readTrustedManifest(mode, target, opts) {
  const rel = normalizePath(opts.manifest);
  const { text, origin } = readTrustedBaseFile(mode, target, opts, rel, "manifest");
  const raw = JSON.parse(text);
  if (!raw || raw.kind !== MANIFEST_KIND || raw.schemaVersion !== 1)
    throw new Error("protected-files manifest kind/schemaVersion invalid");
  if (!Array.isArray(raw.patterns) || raw.patterns.some(p => typeof p !== "string"))
    throw new Error("manifest patterns must be strings");
  if (!raw.files || typeof raw.files !== "object" || Array.isArray(raw.files))
    throw new Error("manifest files must be an object of path -> sha256");
  for (const [path, digest] of Object.entries(raw.files)) {
    const entryProblem = pathProblem(path);
    if (entryProblem) throw new Error("manifest path invalid (" + entryProblem + "): " + path);
    if (typeof digest !== "string" || !HEX64.test(digest)) throw new Error("manifest digest invalid for " + path);
  }
  return { manifest: raw, origin, path: rel };
}

function readScope(opts, target, mode) {
  if (opts.allowedFile) {
    const rel = normalizePath(opts.allowedFile);
    const { text, origin } = readTrustedBaseFile(mode, target, opts, rel, "approved-scope file");
    const raw = JSON.parse(text);
    if (!raw || raw.kind !== SCOPE_KIND || raw.schemaVersion !== 1 || !Array.isArray(raw.allowed) ||
        raw.allowed.some(g => typeof g !== "string"))
      throw new Error("approved-scope file must be " + SCOPE_KIND + " schemaVersion 1 with a string array `allowed`");
    return { globs: raw.allowed, source: "VERIFIED_BASE_CHECKOUT", origin };
  }
  if (opts.allowed.length) return { globs: opts.allowed, source: "CALLER_SUPPLIED", origin: "--allowed" };
  return { globs: null, source: "NOT_CONFIGURED", origin: null };
}

// The running verifier is only trustworthy if it is the file pinned in the
// trusted-base manifest. Exported so the boundary can be tested directly.
export function verifierDigestStatus(target, selfPath, manifest) {
  if (!isInside(target, selfPath)) return { status: "EXTERNAL_UNPINNED", rel: null, recorded: null, actual: null };
  const rel = normalizePath(relative(target, selfPath));
  const recorded = manifest.files[rel] ?? null;
  const actual = sha256Lf(selfPath);
  if (!recorded) return { status: "UNPINNED", rel, recorded, actual };
  if (recorded !== actual) return { status: "TAMPERED", rel, recorded, actual };
  return { status: "SELF_DIGEST_VERIFIED", rel, recorded, actual };
}

function verifierSelfCheck(target, manifestInfo, add) {
  const result = verifierDigestStatus(target, fileURLToPath(import.meta.url), manifestInfo.manifest);
  if (result.status === "UNPINNED")
    add("VERIFIER_NOT_PINNED", "The running governance verifier is not pinned in the trusted manifest: " + result.rel);
  if (result.status === "TAMPERED")
    add("VERIFIER_TAMPERED", "The running governance verifier differs from the trusted manifest digest: " + result.rel,
      { recorded: result.recorded, actual: result.actual });
  return result.status;
}

function evaluate(snap, manifestInfo, opts, target, add) {
  const manifest = manifestInfo.manifest;
  const manifestPath = manifestInfo.path;
  const isProtected = path => manifest.patterns.some(pattern => matchGlob(pattern, path, process.platform));
  const notes = [];

  if (snap.unsupported.some(isProtected))
    add("PROTECTED_ENTRY_UNSUPPORTED", "A protected path is a submodule, whose content cannot be verified as a blob: " +
      snap.unsupported.filter(isProtected).join(", "));

  const manifestChange = snap.changes.find(c => c.path === manifestPath || c.previousPath === manifestPath);
  if (manifestChange)
    add("PROTECTED_MANIFEST_MODIFIED",
      "The protected-files manifest changed; only an Owner-approved update may replace it: " + manifestChange.path);

  for (const change of snap.changes) {
    if (change.previousPath && change.previousPath !== change.path && change.previousPath !== manifestPath &&
        isProtected(change.previousPath) && manifest.files[change.previousPath])
      add("PROTECTED_FILE_RENAMED_AWAY", "Protected file was renamed away from its approved path: " +
        change.previousPath + " → " + change.path);
    if (change.status === "removed" && change.path !== manifestPath &&
        isProtected(change.path) && manifest.files[change.path])
      add("PROTECTED_FILE_DELETED", "Protected file was deleted: " + change.path);
  }

  let protectedPaths;
  if (snap.complete) {
    protectedPaths = [...snap.headShas.keys()].filter(p => isProtected(p) && p !== manifestPath);
    // A manifest entry that is absent at the candidate can only be a deletion,
    // with or without a matching entry in the diff.
    for (const path of Object.keys(manifest.files)) {
      if (path === manifestPath) continue;
      if (!snap.headShas.has(path) && !snap.changes.some(c => c.path === path || c.previousPath === path))
        add("PROTECTED_FILE_DELETED", "Protected file is absent at the candidate: " + path);
    }
  } else {
    // Only the changed list is available; scope verification is complete but
    // protected-asset coverage is not (reported as PARTIAL below).
    protectedPaths = [...new Set(snap.changes.map(c => c.path))]
      .filter(p => isProtected(p) && p !== manifestPath);
  }

  for (const path of protectedPaths.sort()) {
    if (snap.changes.some(c => c.path === path && c.status === "removed")) continue;
    const recorded = manifest.files[path];
    if (!recorded) {
      const change = snap.changes.find(c => c.path === path);
      const existedBefore = snap.baseShas ? snap.baseShas.has(path) : change?.status !== "added";
      add(existedBefore ? "PROTECTED_FILE_UNPINNED" : "PROTECTED_FILE_ADDED_UNREVIEWED",
        (existedBefore
          ? "A protected file exists but is not pinned in the manifest: "
          : "New file inside a protected pattern is not in the manifest: ") + path);
      continue;
    }
    const actual = snap.headDigest(path);
    if (actual === null) {
      add("PROTECTED_FILE_UNREADABLE", "Could not read candidate content for " + path);
      continue;
    }
    if (actual !== recorded)
      add("PROTECTED_FILE_MODIFIED", "Protected file differs from the approved manifest: " + path,
        { recorded, actual });
  }

  let scope = { globs: null, source: "NOT_CONFIGURED", origin: null };
  if (opts.allowedFile || opts.allowed.length) {
    scope = readScope(opts, target, snap.kind);
    for (const change of snap.changes) {
      if (manifest.files[change.path] || change.path === manifestPath) continue;
      if (!scope.globs.some(glob => matchGlob(glob, change.path, process.platform)))
        add("CHANGE_OUTSIDE_APPROVED_SCOPE", "Changed file is outside the approved scope: " + change.path);
    }
  }

  let evidenceConsistency = "NOT_PROVIDED";
  let evidenceSource = null;
  if (opts.evidence) {
    // Evidence inside the candidate checkout is candidate-controlled. A CI job
    // may pass an artifact it downloaded into RUNNER_TEMP; that proves byte
    // consistency with the reported commit, never that the command really ran.
    const abs = resolve(opts.evidence);
    if (isInside(target, abs)) {
      add("EVIDENCE_UNTRUSTED_LOCATION",
        "Evidence inside the candidate checkout is candidate-controlled: " + opts.evidence);
    } else if (!existsSync(abs)) {
      add("EVIDENCE_UNREADABLE", "Evidence file does not exist: " + opts.evidence);
    } else {
      evidenceSource = normalizePath(abs);
      let headSha = opts.headSha;
      if (snap.kind === "local") headSha = git(target, "rev-parse", opts.head).stdout.trim() || null;
      try {
        const report = JSON.parse(readFileSync(abs, "utf8"));
        const source = report?.identities?.[0]?.sourceCommit ?? null;
        if (!headSha) add("EVIDENCE_HEAD_UNKNOWN", "Evidence consistency cannot be checked without the candidate SHA.");
        else if (!source) add("EVIDENCE_IDENTITY_MISSING", "Evidence has no sourceCommit identity.");
        else if (source !== headSha) add("EVIDENCE_STALE_SHA", "Evidence sourceCommit does not match the candidate head.");
        else evidenceConsistency = "BYTES_CONSISTENT";
      } catch (e) {
        add("EVIDENCE_UNREADABLE", "Evidence file is not readable JSON: " + e.message);
      }
    }
  }

  const capabilities = {
    protectedAssets: snap.complete ? "VERIFIED" : "PARTIAL",
    approvedScope: scope.source,
    evidenceConsistency,
    evidenceAuthenticity: "NOT_VERIFIED",
    authorization: "NOT_VERIFIED",
    evidenceSource
  };
  const verified = new Set(["VERIFIED", "VERIFIED_BASE_CHECKOUT"]);
  for (const required of opts.required) {
    if (!(required in capabilities)) add("CAPABILITY_UNKNOWN", "Unknown required capability: " + required);
    else if (!verified.has(capabilities[required]))
      add("CAPABILITY_NOT_VERIFIED", "Required capability is not verified: " + required + " = " + capabilities[required]);
  }
  notes.push("Protected-asset integrity is checked against the trusted-base manifest. " +
    "Approved scope, evidence authenticity and authorization are separate claims and may be unverified.");
  return { capabilities, scope, notes };
}

function runBlobPlan(opts, io) {
  const log = io.log || console.log;
  if (!opts.baseTree || !opts.headTree) throw new Error("--plan-blobs needs --base-tree and --head-tree");
  const target = resolve(opts.target);
  const manifestInfo = readTrustedManifest("tree", target, opts);
  const baseDoc = readTreeDoc(opts.baseTree);
  const headDoc = readTreeDoc(opts.headTree);
  if (opts.baseTreeSha && baseDoc.sha !== opts.baseTreeSha)
    throw new Error("base tree sha mismatch: JSON has " + baseDoc.sha + ", expected " + opts.baseTreeSha);
  if (opts.headTreeSha && headDoc.sha !== opts.headTreeSha)
    throw new Error("head tree sha mismatch: JSON has " + headDoc.sha + ", expected " + opts.headTreeSha);
  const isProtected = path => manifestInfo.manifest.patterns.some(p => matchGlob(p, path, process.platform));
  const blobs = [...headDoc.blobs.entries()]
    .filter(([path]) => isProtected(path))
    .map(([path, sha]) => ({ path, sha }))
    .sort((a, b) => a.path.localeCompare(b.path));
  if (blobs.length > MAX_PROTECTED_BLOBS)
    throw new Error("too many protected blobs (" + blobs.length + " > " + MAX_PROTECTED_BLOBS + "); refusing an unbounded fetch");
  log(JSON.stringify({ kind: "WB_GOVERNANCE_BLOB_PLAN", head: opts.headSha ?? null, blobs }, null, 2));
  return 0;
}

export function runGovernanceCheck(opts, io = {}) {
  const log = io.log || console.log;
  const error = io.error || console.error;
  if (opts.help) { log(governanceUsage()); return 0; }
  const target = resolve(opts.target);
  const findings = [];
  const add = (code, message, extra = {}) => findings.push({ code, message, ...extra });

  const mode = !opts.plan && opts.baseSha && opts.headSha && opts.baseTree && opts.headTree && opts.blobDir ? "tree"
    : opts.base && opts.head ? "local"
      : opts.changed && opts.headDir ? "files"
        : null;
  if (opts.plan || mode) {
    try {
      if (opts.plan) return runBlobPlan(opts, io);
      const snap = snapshotFor(mode, opts, target);
      let manifestInfo = null;
      try {
        manifestInfo = readTrustedManifest(mode, target, opts);
      } catch (e) {
        const manifestPath = normalizePath(opts.manifest);
        const touched = snap.changes.some(c => c.path === manifestPath || c.previousPath === manifestPath);
        if (!touched) { error("GOVERNANCE: cannot read the manifest from the trusted base: " + e.message); return 2; }
        add("PROTECTED_MANIFEST_MODIFIED",
          "The protected-files manifest is absent from the trusted base; a candidate-supplied manifest cannot self-approve: " +
          opts.manifest);
      }
      let evaluation = { capabilities: null, scope: null, notes: [] };
      let verifier = "NOT_APPLICABLE";
      if (manifestInfo) {
        evaluation = evaluate(snap, manifestInfo, opts, target, add);
        verifier = verifierSelfCheck(target, manifestInfo, add);
      }
      const verdict = findings.length ? "FAIL" : "PASS";
      const result = {
        kind: "WB_GOVERNANCE_CHECK",
        schemaVersion: 2,
        verdict,
        mode,
        base: mode === "local" ? opts.base : opts.baseSha,
        head: mode === "local" ? opts.head : opts.headSha,
        manifest: manifestInfo
          ? { path: manifestInfo.path, origin: manifestInfo.origin }
          : { path: normalizePath(opts.manifest), origin: "UNREADABLE_AT_BASE" },
        verifier,
        changed: snap.changes.length,
        capabilities: {
          ...(evaluation.capabilities ?? {
            protectedAssets: "NOT_RUN", approvedScope: "NOT_CONFIGURED",
            evidenceConsistency: "NOT_PROVIDED", evidenceAuthenticity: "NOT_VERIFIED", authorization: "NOT_VERIFIED"
          }),
          manifestSource: mode === "local" ? "BASE_REV" : "TRUSTED_CHECKOUT"
        },
        findings,
        notes: evaluation.notes,
        note: "Verifies candidate content and protected assets only. It does not execute the candidate, " +
          "prove honesty of the manifest source, verify approved task scope unless configured, or replace independent review."
      };
      log(JSON.stringify(result, null, 2));
      return verdict === "PASS" ? 0 : 1;
    } catch (e) {
      error("GOVERNANCE INVALID INPUT: " + e.message);
      return 2;
    }
  }
  error("GOVERNANCE: provide --base/--head, --base-sha/--head-sha/--base-tree/--head-tree/--blob-dir, " +
    "or --changed/--head-dir");
  return 2;
}

export function runGovernanceCli(argv, io = {}) {
  let opts;
  try { opts = parseArgs(argv); }
  catch (e) { (io.error || console.error)("GOVERNANCE INVALID INPUT: " + e.message); return 2; }
  return runGovernanceCheck(opts, io);
}

export function governanceUsage() {
  return [
    "xander governance --base <rev> --head <rev> [--manifest <path>] [--json]",
    "xander governance --base-sha <sha> --head-sha <sha> --base-tree <json> --head-tree <json>",
    "                  --base-tree-sha <sha> --head-tree-sha <sha> --blob-dir <dir> [--json]",
    "xander governance --base-sha <sha> --head-sha <sha> --changed <pr-files.json> --head-dir <dir>",
    "xander governance --plan-blobs --base-tree <json> --head-tree <json> [--json]",
    "",
    "Compares candidate content against the protected-files manifest read from the",
    "trusted base. Never checks out or executes a pull request. In tree mode each",
    "blob is read from <blob-dir>/<git-object-id>, so file names cannot escape.",
    "  --manifest <path>       base-relative manifest path (default governance/protected-files.json)",
    "  --allowed <glob>        caller-supplied approved scope (repeatable)",
    "  --allowed-file <path>   approved scope read from the trusted base checkout",
    "  --evidence <path>       evidence report inside the trusted checkout; consistency only",
    "  --require <cap,...>     fail unless each named capability is verified",
    "Capabilities: protectedAssets, approvedScope, evidenceConsistency,",
    "              evidenceAuthenticity, authorization.",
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
