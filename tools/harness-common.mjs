// Shared Node-only helpers for the harness commands (guard, connect, hook,
// evidence audit, governance). Zero dependencies, no network.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { normalizePath } from "../src/harness-guard.mjs";

export const WORKBENCH_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const GUARD_SCRIPT = join(WORKBENCH_ROOT, "tools", "harness-hook.mjs");
export const GUARD_CORE = join(WORKBENCH_ROOT, "src", "harness-guard.mjs");
export const CONNECT_VERSION = "xander-harness-connect/v1";
export const MAX_JSON_BYTES = 2 * 1024 * 1024;

// Harness control assets are protected for every connected project: changing
// them is L2 and never silently allowed by a scoped write.
export const DEFAULT_PROTECTED_PATHS = Object.freeze([
  ".git/**",
  ".claude/settings.json",
  ".claude/settings.local.json",
  ".xander/harness/**",
  ".github/workflows/**",
  "tools/check.mjs",
  "tools/harness-hook.mjs",
  "tools/governance-check.mjs",
  "governance/**",
  "package.json"
]);

export const MAX_PROTECTED_PATHS = 100;

function normalizeProtectedPaths(values) {
  if (!Array.isArray(values)) throw new Error("protected paths must be an array of strings");
  const normalized = [];
  for (const raw of values) {
    if (typeof raw !== "string" || !raw.trim())
      throw new Error("protected path entries must be non-empty strings");
    const path = normalizePath(raw);
    if (!path) throw new Error("protected path is empty after normalization: " + raw);
    if (path.startsWith("/") || /^[A-Za-z]:\//.test(path))
      throw new Error("protected path must be relative to the project root: " + raw);
    if (path.split("/").includes(".."))
      throw new Error("protected path must not escape the project root: " + raw);
    normalized.push(path);
  }
  return normalized;
}

// The default control assets are a floor, never a replacement. Custom entries
// are normalized, appended and deduplicated; oversized input fails rather than
// letting the cap truncate a default.
export function mergeProtectedPaths(...lists) {
  const combined = [...DEFAULT_PROTECTED_PATHS];
  for (const list of lists) {
    if (list === undefined || list === null) continue;
    if (!Array.isArray(list)) throw new Error("protected paths must be an array of strings");
    combined.push(...list);
  }
  const seen = new Set();
  const merged = [];
  for (const path of normalizeProtectedPaths(combined)) {
    const key = process.platform === "win32" ? path.toLowerCase() : path;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(path);
  }
  if (merged.length > MAX_PROTECTED_PATHS)
    throw new Error("protected paths exceed " + MAX_PROTECTED_PATHS + " entries (" + merged.length +
      "); default control assets are always retained, so remove custom entries instead");
  return merged;
}

export function sha256Text(text) {
  return createHash("sha256").update(String(text), "utf8").digest("hex");
}
export function sha256File(path) {
  try { return createHash("sha256").update(readFileSync(path)).digest("hex"); } catch { return null; }
}
export function sha256Buffer(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

// Configuration that this tool owns. The filesystem policy places relocatable
// tool configuration under D:\Config on Windows; XANDER_HOME overrides both.
export function xanderHome() {
  if (process.env.XANDER_HOME && process.env.XANDER_HOME.trim()) return resolve(process.env.XANDER_HOME.trim());
  return process.platform === "win32" ? "D:\\Config\\xander" : join(homedir(), ".config", "xander");
}

export function projectId(gitRoot) {
  const normalized = process.platform === "win32" ? resolve(gitRoot).toLowerCase() : resolve(gitRoot);
  return sha256Text(normalized).slice(0, 16);
}

export function projectDir(gitRoot) {
  return join(xanderHome(), "projects", projectId(gitRoot));
}

export function backupDir(gitRoot) {
  return join(xanderHome(), "backups", projectId(gitRoot));
}

export function ensureDir(dir) {
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function readJson(path) {
  try {
    const st = statSync(path);
    if (!st.isFile() || st.size > MAX_JSON_BYTES) return null;
    return JSON.parse(readFileSync(path, "utf8"));
  } catch { return null; }
}

// Atomic-ish write: write a sibling temp file, then rename over the target.
export function writeJsonAtomic(path, value) {
  ensureDir(dirname(path));
  const tmp = path + ".tmp-" + process.pid;
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n", "utf8");
  try { renameSync(tmp, path); }
  catch {
    try { unlinkSync(tmp); } catch { /* ignore */ }
    throw new Error("Cannot write " + path);
  }
  return path;
}

export function writeTextAtomic(path, text) {
  ensureDir(dirname(path));
  const tmp = path + ".tmp-" + process.pid;
  writeFileSync(tmp, text, "utf8");
  try { renameSync(tmp, path); }
  catch {
    try { unlinkSync(tmp); } catch { /* ignore */ }
    throw new Error("Cannot write " + path);
  }
  return path;
}

export function isInside(parent, child) {
  const rel = relative(resolve(parent), resolve(child));
  return rel === "" || (!rel.startsWith(".." + sep) && rel !== ".." && !isAbsolute(rel));
}

export function relPosix(from, to) {
  return relative(from, to).split(sep).join("/");
}

export function git(target, ...args) {
  return spawnSync("git", ["-C", target, ...args], { encoding: "utf8", windowsHide: true });
}

// Binary-safe Git reads (e.g. `show <sha>:<path>`) for digesting committed
// blobs; `git()` decodes as UTF-8 and must not be used for artifacts.
export function gitBuffer(target, ...args) {
  return spawnSync("git", ["-C", target, ...args], { windowsHide: true });
}

export function workbenchIdentity() {
  const head = git(WORKBENCH_ROOT, "rev-parse", "HEAD");
  return {
    root: WORKBENCH_ROOT,
    sha: head.status === 0 ? head.stdout.trim() : "UNKNOWN",
    version: readPackageVersion(),
    guardCoreSha256: sha256File(GUARD_CORE),
    hookScriptSha256: sha256File(GUARD_SCRIPT)
  };
}

function readPackageVersion() {
  try { return JSON.parse(readFileSync(join(WORKBENCH_ROOT, "package.json"), "utf8")).version ?? "UNKNOWN"; }
  catch { return "UNKNOWN"; }
}

export function detectHost(host = "claude-code") {
  if (host !== "claude-code") {
    return { host, status: "BLOCKED", version: null, note: "Phase 1 only adapts Claude Code; " + host + " is not wired." };
  }
  // On Windows the CLI is a .cmd shim. Use one command string so no arguments
  // are concatenated into a shell command.
  const r = process.platform === "win32"
    ? spawnSync("claude --version", { encoding: "utf8", windowsHide: true, shell: true })
    : spawnSync("claude", ["--version"], { encoding: "utf8", windowsHide: true });
  const version = r.status === 0 ? (r.stdout.trim().split(/\s+/)[0] || null) : null;
  return {
    host,
    status: version ? "READY" : "BLOCKED",
    version,
    note: version ? "claude CLI reports " + version : "claude --version failed: " + (r.stderr || "no output")
  };
}

export function specDigest(target, specPath) {
  if (!specPath) return null;
  const abs = resolve(target, specPath);
  if (!isInside(target, abs)) return { path: specPath, sha256: null, note: "Spec path is outside the target." };
  const digest = sha256File(abs);
  return { path: specPath, sha256: digest, note: digest ? null : "Spec file is missing or unreadable." };
}
