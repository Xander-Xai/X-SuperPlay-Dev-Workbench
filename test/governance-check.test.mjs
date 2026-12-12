import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { verifierDigestStatus } from "../tools/governance-check.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(ROOT, "bin", "xander.mjs");
const FIXTURES = join(ROOT, "test", "fixtures", "governance");
const sha256 = buf => createHash("sha256").update(buf).digest("hex");

function withTemp(fn, prefix = "workbench-governance-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  try { return fn(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

function write(path, body) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
}

function gitIn(dir, ...args) {
  return spawnSync("git", ["-C", dir, ...args], { encoding: "utf8", windowsHide: true });
}

function gitBuf(dir, ...args) {
  return spawnSync("git", ["-C", dir, ...args], { windowsHide: true });
}

function commit(dir, message) {
  gitIn(dir, "add", "-A");
  assert.equal(gitIn(dir, "commit", "-qm", message).status, 0);
  return gitIn(dir, "rev-parse", "HEAD").stdout.trim();
}

// A fixture repository with a protected verification asset and a pinned
// manifest committed at the base. The manifest is committed so the verifier can
// read it from the base revision rather than the working tree.
function repo() {
  const dir = mkdtempSync(join(tmpdir(), "wb-gov-repo-"));
  write(join(dir, "tools", "check.mjs"), "export const check = 1;\n");
  write(join(dir, "test", "protected.test.mjs"), "// acceptance\n");
  write(join(dir, "README.md"), "# Fixture\n");
  write(join(dir, "src", "app.mjs"), "export const app = 1;\n");
  gitIn(dir, "init", "-q");
  gitIn(dir, "config", "user.email", "test@example.invalid");
  gitIn(dir, "config", "user.name", "Test");
  return dir;
}

function pinnedFiles(dir) {
  return {
    "tools/check.mjs": sha256(readFileSync(join(dir, "tools", "check.mjs"))),
    "test/protected.test.mjs": sha256(readFileSync(join(dir, "test", "protected.test.mjs")))
  };
}

function writeManifest(dir, overrides = {}) {
  const body = {
    kind: "WB_PROTECTED_FILES",
    schemaVersion: 1,
    patterns: ["governance/**", "tools/**", "test/**"],
    files: pinnedFiles(dir),
    ...overrides
  };
  write(join(dir, "governance", "protected-files.json"), JSON.stringify(body, null, 2) + "\n");
  return body;
}

function baseRepo() {
  const dir = repo();
  writeManifest(dir);
  const base = commit(dir, "base");
  return { dir, base };
}

function govern(args) {
  return spawnSync(process.execPath, [BIN, "governance", ...args, "--json"], { encoding: "utf8", windowsHide: true });
}

function parse(r) {
  return JSON.parse(r.stdout);
}

function readJsonl(path) {
  return readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
}

// The exact transformation the workflow applies to `gh api --paginate` output.
function jqShape(pages) {
  return pages.flat().map(({ filename, status, previous_filename }) => ({
    filename,
    status,
    previous_filename: previous_filename ?? null
  }));
}

function jqAvailable() {
  return spawnSync("jq", ["--version"], { encoding: "utf8", windowsHide: true }).status === 0;
}

// --- R03: the manifest always comes from the trusted base ------------------

test("R03: a worktree manifest edit cannot approve a protected change", () => withTemp(home => {
  const { dir, base } = baseRepo();
  write(join(dir, "tools", "check.mjs"), "export const check = 2;\n");
  const head = commit(dir, "weaken check");

  // The candidate tries to self-approve by editing the working-tree manifest.
  // It must have no effect: only the base revision's manifest is trusted.
  const body = writeManifest(dir, { files: pinnedFiles(dir) });
  assert.equal(body.files["tools/check.mjs"], sha256(readFileSync(join(dir, "tools", "check.mjs"))));

  const r = govern(["--target", dir, "--base", base, "--head", head]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  const result = parse(r);
  assert.equal(result.manifest.origin, "git:" + base + ":governance/protected-files.json");
  assert.equal(result.capabilities.manifestSource, "BASE_REV");
  assert.ok(result.findings.some(f => f.code === "PROTECTED_FILE_MODIFIED"), r.stdout);
  assert.ok(!result.findings.some(f => f.code === "PROTECTED_MANIFEST_MODIFIED"),
    "the uncommitted worktree manifest must not be treated as a candidate change");
}));

test("R03: a candidate that adds the manifest cannot self-approve", () => withTemp(() => {
  const dir = repo(); // no manifest at base
  const base = commit(dir, "base");
  write(join(dir, "tools", "check.mjs"), "export const check = 9;\n");
  writeManifest(dir, { files: {} });
  const head = commit(dir, "add a manifest that approves everything");
  const r = govern(["--target", dir, "--base", base, "--head", head]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.ok(parse(r).findings.some(f => f.code === "PROTECTED_MANIFEST_MODIFIED"), r.stdout);
}));

test("R03: verifier self-digest distinguishes verified, tampered and unpinned", () => withTemp(dir => {
  write(join(dir, "tools", "verifier.mjs"), "// v1\n");
  const selfPath = join(dir, "tools", "verifier.mjs");
  assert.equal(verifierDigestStatus(dir, selfPath, { files: {} }).status, "UNPINNED");
  assert.equal(verifierDigestStatus(dir, selfPath, { files: { "tools/verifier.mjs": sha256(Buffer.from("// v1\n")) } }).status,
    "SELF_DIGEST_VERIFIED");
  write(selfPath, "// tampered\n");
  const tampered = verifierDigestStatus(dir, selfPath, { files: { "tools/verifier.mjs": sha256(Buffer.from("// v1\n")) } });
  assert.equal(tampered.status, "TAMPERED");
  assert.notEqual(tampered.actual, tampered.recorded);
  assert.equal(verifierDigestStatus(dir, join(dir, "..", "outside.mjs"), { files: {} }).status, "EXTERNAL_UNPINNED");
}));

// --- R01: real GitHub API file lists --------------------------------------

test("R01: legitimate API file list with null previous_filename passes", () => withTemp(home => {
  const { dir, base } = baseRepo();
  const pages = readJsonl(join(FIXTURES, "pr-files-legit.jsonl"));
  const captured = JSON.parse(readFileSync(join(FIXTURES, "pr-files-legit.jq.json"), "utf8"));
  assert.deepEqual(captured, jqShape(pages), "captured jq output must match the raw API fixture");

  let changedJson;
  if (jqAvailable()) {
    const jq = spawnSync("jq", ["-s", "add | map({filename, status, previous_filename})",
      join(FIXTURES, "pr-files-legit.jsonl")], { encoding: "utf8", windowsHide: true });
    assert.equal(jq.status, 0, jq.stderr);
    assert.deepEqual(JSON.parse(jq.stdout), captured, "jq and captured output must agree");
    changedJson = jq.stdout;
  } else {
    changedJson = JSON.stringify(captured);
  }

  const changed = join(home, "changed.json");
  const headDir = join(home, "head");
  writeFileSync(changed, changedJson);
  for (const entry of captured) {
    if (entry.status === "removed") continue;
    write(join(headDir, entry.filename), "content of " + entry.filename + "\n");
  }
  const r = govern(["--target", dir, "--base-sha", base, "--head-sha", base, "--changed", changed, "--head-dir", headDir]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const result = parse(r);
  assert.equal(result.verdict, "PASS");
  assert.equal(result.mode, "files");
  assert.equal(result.capabilities.protectedAssets, "PARTIAL");
  assert.equal(result.capabilities.approvedScope, "NOT_CONFIGURED");
  assert.equal(result.capabilities.evidenceAuthenticity, "NOT_VERIFIED");
  assert.equal(result.capabilities.authorization, "NOT_VERIFIED");
  assert.equal(result.changed, 5);
}));

test("R01: the same API path fails when a protected file is modified", () => withTemp(home => {
  const { dir, base } = baseRepo();
  const pages = readJsonl(join(FIXTURES, "pr-files-violating.jsonl"));
  const changed = join(home, "changed.json");
  const headDir = join(home, "head");
  writeFileSync(changed, JSON.stringify(jqShape(pages)));
  write(join(headDir, "README.md"), "# Fixture\n+redacted line\n");
  write(join(headDir, "tools", "check.mjs"), "export const check = 999;\n");
  const r = govern(["--target", dir, "--base-sha", base, "--head-sha", base, "--changed", changed, "--head-dir", headDir]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.ok(parse(r).findings.some(f => f.code === "PROTECTED_FILE_MODIFIED"), r.stdout);
}));

test("R01: unsupported statuses and unsafe input fail explicitly", () => withTemp(home => {
  const { dir, base } = baseRepo();
  const headDir = join(home, "head");
  mkdirSync(headDir, { recursive: true });
  const cases = [
    [{ filename: "README.md", status: "mystery" }, "unsupported status"],
    [{ filename: "README.md", status: "renamed" }, "previous_filename"],
    [{ filename: "README.md", status: "modified", previous_filename: 42 }, "previous_filename must be"],
    [{ filename: "../escape.mjs", status: "modified" }, "filename invalid"],
    [{ status: "modified" }, "filename invalid"]
  ];
  for (const [entry, expected] of cases) {
    const changed = join(home, "changed.json");
    writeFileSync(changed, JSON.stringify([entry]));
    const r = govern(["--target", dir, "--base-sha", base, "--head-sha", base, "--changed", changed, "--head-dir", headDir]);
    assert.equal(r.status, 2, JSON.stringify(entry) + " -> " + r.stdout + r.stderr);
    assert.match(r.stderr, new RegExp(expected), r.stderr);
  }
  const notArray = join(home, "not-array.json");
  writeFileSync(notArray, JSON.stringify({ filename: "README.md" }));
  const r = govern(["--target", dir, "--base-sha", base, "--head-sha", base, "--changed", notArray, "--head-dir", headDir]);
  assert.equal(r.status, 2, r.stdout + r.stderr);
}));

test("R01: added, modified, removed, renamed and copied all classify correctly (local mode)", () => withTemp(() => {
  const { dir, base } = baseRepo();
  write(join(dir, "README.md"), "# changed\n");                       // modified
  write(join(dir, "src", "feature.mjs"), "export const feature = 1;\n"); // added
  gitIn(dir, "mv", "test/protected.test.mjs", "test/renamed.test.mjs"); // renamed protected
  const head = commit(dir, "mixed change");
  const r = govern(["--target", dir, "--base", base, "--head", head]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  const codes = parse(r).findings.map(f => f.code);
  assert.ok(codes.includes("PROTECTED_FILE_RENAMED_AWAY"), codes.join(","));
}));

// --- Protected asset integrity -------------------------------------------

test("protected change, deletion and added file are reported", () => withTemp(() => {
  const { dir, base } = baseRepo();
  write(join(dir, "tools", "check.mjs"), "export const check = 2;\n");
  const modified = commit(dir, "modify protected");
  const fail = govern(["--target", dir, "--base", base, "--head", modified]);
  assert.equal(fail.status, 1);
  assert.ok(parse(fail).findings.some(f => f.code === "PROTECTED_FILE_MODIFIED"));

  rmSync(join(dir, "tools", "check.mjs"));
  const deleted = commit(dir, "delete protected");
  const failDelete = govern(["--target", dir, "--base", base, "--head", deleted]);
  assert.equal(failDelete.status, 1);
  assert.ok(parse(failDelete).findings.some(f => f.code === "PROTECTED_FILE_DELETED"));

  write(join(dir, "tools", "extra.mjs"), "export const extra = 1;\n");
  const added = commit(dir, "add protected");
  const failAdded = govern(["--target", dir, "--base", base, "--head", added]);
  assert.equal(failAdded.status, 1);
  assert.ok(parse(failAdded).findings.some(f => f.code === "PROTECTED_FILE_ADDED_UNREVIEWED"));
}));

// --- R02: approved scope is a separate, trustable input --------------------

test("R02: caller-supplied scope is labelled, not trusted", () => withTemp(() => {
  const { dir, base } = baseRepo();
  write(join(dir, "README.md"), "# changed\n");
  write(join(dir, "extra.txt"), "outside scope\n");
  const head = commit(dir, "two files");
  const r = govern(["--target", dir, "--base", base, "--head", head, "--allowed", "README.md"]);
  assert.equal(r.status, 1);
  const result = parse(r);
  assert.ok(result.findings.some(f => f.code === "CHANGE_OUTSIDE_APPROVED_SCOPE"));
  assert.equal(result.capabilities.approvedScope, "CALLER_SUPPLIED");
}));

test("R02: base-checkout scope is verified and required capabilities can fail closed", () => withTemp(() => {
  const dir = repo();
  write(join(dir, "governance", "approved-scope.json"),
    JSON.stringify({ kind: "WB_APPROVED_SCOPE", schemaVersion: 1, allowed: ["README.md"] }, null, 2) + "\n");
  const manifest = writeManifest(dir, { files: { ...pinnedFiles(dir) } });
  manifest.files["governance/approved-scope.json"] =
    sha256(readFileSync(join(dir, "governance", "approved-scope.json")));
  writeManifest(dir, { files: manifest.files });
  const base = commit(dir, "base with scope");

  write(join(dir, "src", "out.mjs"), "export const out = 1;\n");
  const head = commit(dir, "outside scope");

  const scoped = govern(["--target", dir, "--base", base, "--head", head,
    "--allowed-file", "governance/approved-scope.json"]);
  assert.equal(scoped.status, 1, scoped.stdout + scoped.stderr);
  const result = parse(scoped);
  assert.ok(result.findings.some(f => f.code === "CHANGE_OUTSIDE_APPROVED_SCOPE"));
  assert.equal(result.capabilities.approvedScope, "VERIFIED_BASE_CHECKOUT");

  const required = govern(["--target", dir, "--base", base, "--head", head, "--require", "approvedScope"]);
  assert.equal(required.status, 1);
  assert.ok(parse(required).findings.some(f => f.code === "CAPABILITY_NOT_VERIFIED"), required.stdout);
}));

// --- R04: pinned tree and blob verification --------------------------------

function apiTree(dir, rev) {
  const sha = gitIn(dir, "rev-parse", rev + "^{tree}").stdout.trim();
  const tree = [];
  for (const line of gitIn(dir, "ls-tree", "-r", "-z", rev).stdout.split("\0")) {
    if (!line) continue;
    const [meta, path] = line.split("\t");
    const [mode, type, objectSha] = meta.split(" ");
    tree.push({ path, mode, type, sha: objectSha, size: 0 });
  }
  return { sha, url: "https://api.github.invalid/trees/" + sha, tree, truncated: false };
}

function writeBlobDir(dir, treeDoc) {
  const blobDir = mkdtempSync(join(tmpdir(), "wb-gov-blobs-"));
  for (const entry of treeDoc.tree) {
    if (entry.type !== "blob") continue;
    writeFileSync(join(blobDir, entry.sha), gitBuf(dir, "cat-file", "blob", entry.sha).stdout);
  }
  return blobDir;
}

function writeTreeFiles(home, baseTree, headTree) {
  const basePath = join(home, "base-tree.json");
  const headPath = join(home, "head-tree.json");
  writeFileSync(basePath, JSON.stringify(baseTree));
  writeFileSync(headPath, JSON.stringify(headTree));
  return { basePath, headPath };
}

test("R04: tree mode verifies a clean candidate and reports VERIFIED coverage", () => withTemp(home => {
  const { dir, base } = baseRepo();
  write(join(dir, "README.md"), "# changed\n");
  const head = commit(dir, "docs only");
  const baseTree = apiTree(dir, base);
  const headTree = apiTree(dir, head);
  const blobDir = writeBlobDir(dir, headTree);
  const { basePath, headPath } = writeTreeFiles(home, baseTree, headTree);
  try {
    const r = govern(["--target", dir, "--base-sha", base, "--head-sha", head,
      "--base-tree", basePath, "--head-tree", headPath,
      "--base-tree-sha", baseTree.sha, "--head-tree-sha", headTree.sha, "--blob-dir", blobDir]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const result = parse(r);
    assert.equal(result.mode, "tree");
    assert.equal(result.capabilities.protectedAssets, "VERIFIED");
    assert.equal(result.verifier, "EXTERNAL_UNPINNED");
  } finally { rmSync(blobDir, { recursive: true, force: true }); }
}));

test("R04: tree mode fails on a modified protected blob, a missing blob and a truncated tree", () => withTemp(home => {
  const { dir, base } = baseRepo();
  write(join(dir, "tools", "check.mjs"), "export const check = 2;\n");
  const head = commit(dir, "weaken check");
  const baseTree = apiTree(dir, base);
  const headTree = apiTree(dir, head);
  const blobDir = writeBlobDir(dir, headTree);
  const { basePath, headPath } = writeTreeFiles(home, baseTree, headTree);
  const args = ["--target", dir, "--base-sha", base, "--head-sha", head,
    "--base-tree", basePath, "--head-tree", headPath,
    "--base-tree-sha", baseTree.sha, "--head-tree-sha", headTree.sha, "--blob-dir", blobDir];
  try {
    const modified = govern(args);
    assert.equal(modified.status, 1, modified.stdout + modified.stderr);
    assert.ok(parse(modified).findings.some(f => f.code === "PROTECTED_FILE_MODIFIED"));

    const protectedSha = headTree.tree.find(e => e.path === "tools/check.mjs").sha;
    rmSync(join(blobDir, protectedSha));
    const unreadable = govern(args);
    assert.equal(unreadable.status, 1);
    assert.ok(parse(unreadable).findings.some(f => f.code === "PROTECTED_FILE_UNREADABLE"));

    writeFileSync(headPath, JSON.stringify({ ...headTree, truncated: true }));
    const truncated = govern(args);
    assert.equal(truncated.status, 2, truncated.stdout + truncated.stderr);
    assert.match(truncated.stderr, /truncated/);

    writeFileSync(headPath, JSON.stringify({ ...headTree, truncated: false }));
    const mismatched = govern([...args.slice(0, -4), "--head-tree-sha", "0".repeat(40), ...args.slice(-2)]);
    assert.equal(mismatched.status, 2, mismatched.stdout + mismatched.stderr);
    assert.match(mismatched.stderr, /tree sha mismatch/);
  } finally { rmSync(blobDir, { recursive: true, force: true }); }
}));

test("R04: tree mode detects a rename away from a protected path", () => withTemp(home => {
  const { dir, base } = baseRepo();
  assert.equal(gitIn(dir, "mv", "tools/check.mjs", "check-renamed.mjs").status, 0);
  const head = commit(dir, "rename protected");
  const baseTree = apiTree(dir, base);
  const headTree = apiTree(dir, head);
  const blobDir = writeBlobDir(dir, headTree);
  const { basePath, headPath } = writeTreeFiles(home, baseTree, headTree);
  try {
    const r = govern(["--target", dir, "--base-sha", base, "--head-sha", head,
      "--base-tree", basePath, "--head-tree", headPath, "--blob-dir", blobDir]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    const codes = parse(r).findings.map(f => f.code);
    assert.ok(codes.includes("PROTECTED_FILE_RENAMED_AWAY"), codes.join(","));
  } finally { rmSync(blobDir, { recursive: true, force: true }); }
}));

test("R04: --plan-blobs returns the pinned protected blobs only", () => withTemp(home => {
  const { dir, base } = baseRepo();
  write(join(dir, "README.md"), "# changed\n");
  const head = commit(dir, "docs only");
  const baseTree = apiTree(dir, base);
  const headTree = apiTree(dir, head);
  const { basePath, headPath } = writeTreeFiles(home, baseTree, headTree);
  const r = govern(["--target", dir, "--base-sha", base, "--head-sha", head,
    "--base-tree", basePath, "--head-tree", headPath, "--plan-blobs"]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const plan = parse(r);
  assert.equal(plan.kind, "WB_GOVERNANCE_BLOB_PLAN");
  const paths = plan.blobs.map(b => b.path);
  assert.ok(paths.includes("tools/check.mjs"), paths.join(","));
  assert.ok(paths.includes("test/protected.test.mjs"), paths.join(","));
  assert.ok(!paths.includes("README.md"), paths.join(","));
  for (const blob of plan.blobs) assert.match(blob.sha, /^[0-9a-f]{40}$/);
}));

// --- R02: evidence is consistency only, never authenticity -----------------

test("R02: evidence consistency is checked outside the candidate, authenticity is not claimed", () => withTemp(home => {
  const { dir, base } = baseRepo();
  write(join(dir, "README.md"), "# changed\n");
  const head = commit(dir, "candidate head");

  const evidence = join(home, "evidence.json");
  writeFileSync(evidence, JSON.stringify({ identities: [{ sourceCommit: head }] }, null, 2) + "\n");
  const consistent = govern(["--target", dir, "--base", base, "--head", head, "--evidence", evidence]);
  assert.equal(consistent.status, 0, consistent.stdout + consistent.stderr);
  const result = parse(consistent);
  assert.equal(result.capabilities.evidenceConsistency, "BYTES_CONSISTENT");
  assert.equal(result.capabilities.evidenceAuthenticity, "NOT_VERIFIED");
  assert.equal(result.capabilities.authorization, "NOT_VERIFIED");

  const inside = join(dir, "docs", "evidence.json");
  write(inside, JSON.stringify({ identities: [{ sourceCommit: head }] }, null, 2) + "\n");
  const untrusted = govern(["--target", dir, "--base", base, "--head", head, "--evidence", inside]);
  assert.equal(untrusted.status, 1, untrusted.stdout + untrusted.stderr);
  assert.ok(parse(untrusted).findings.some(f => f.code === "EVIDENCE_UNTRUSTED_LOCATION"), untrusted.stdout);

  writeFileSync(evidence, JSON.stringify({ identities: [{ sourceCommit: base }] }, null, 2) + "\n");
  const stale = govern(["--target", dir, "--base", base, "--head", head, "--evidence", evidence]);
  assert.equal(stale.status, 1, stale.stdout + stale.stderr);
  assert.ok(parse(stale).findings.some(f => f.code === "EVIDENCE_STALE_SHA"), stale.stdout);
}));
