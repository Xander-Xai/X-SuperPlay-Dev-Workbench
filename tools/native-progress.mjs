#!/usr/bin/env node
// Read-only native task progress (AI Hero .scratch/, Spec Kit specs/).
// Shared by `xander status` and `xander plan`. Never writes, never parses an
// arbitrary governance ledger: a custom ledger is read by the agent itself.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

export function readMaybe(file) { try { return readFileSync(file, "utf8"); } catch { return null; } }

export function samePath(a, b) {
  const ra = resolve(a);
  const rb = resolve(b);
  return process.platform === "win32" ? ra.toLowerCase() === rb.toLowerCase() : ra === rb;
}

export function targetRepoState(target) {
  const git = (args) => spawnSync("git", ["-C", target, ...args], { encoding: "utf8", windowsHide: true });
  const top = git(["rev-parse", "--show-toplevel"]);
  if (top.status !== 0) return { gitRoot: null, headSha: "UNKNOWN", dirty: null, isGitRoot: false, upstream: null };
  const head = git(["rev-parse", "HEAD"]);
  // Force untracked enumeration so a local status.showUntrackedFiles=no cannot
  // hide uncommitted work; a failed status stays null (unknown), never clean.
  const status = spawnSync("git", ["-C", target, "-c", "status.showUntrackedFiles=all", "status", "--porcelain"], { encoding: "utf8", windowsHide: true });
  return {
    gitRoot: resolve(top.stdout.trim()),
    isGitRoot: samePath(resolve(top.stdout.trim()), resolve(target)),
    headSha: head.status === 0 ? head.stdout.trim() : "UNKNOWN",
    dirty: status.status === 0 ? status.stdout.trim().length > 0 : null,
    upstream: knownUpstream(target)
  };
}

// Local remote-tracking knowledge only. Never fetch, pull, or treat the
// tracking ref as live GitHub state. A failed command is UNKNOWN, never 0.
export function knownUpstream(target) {
  const git = (args) => spawnSync("git", ["-C", target, ...args], { encoding: "utf8", windowsHide: true });
  const branch = git(["symbolic-ref", "--quiet", "--short", "HEAD"]);
  const detached = branch.status !== 0;
  const branchName = detached ? null : branch.stdout.trim();
  const configuredRemote = branchName ? git(["config", "--get", "branch." + branchName + ".remote"]) : { status: 1, stdout: "" };
  const configuredMerge = branchName ? git(["config", "--get", "branch." + branchName + ".merge"]) : { status: 1, stdout: "" };
  const upstream = git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"]);
  const base = {
    branch: branchName,
    detached,
    upstreamRef: null,
    upstreamSha: null,
    ahead: null,
    behind: null,
    diverged: null,
    upstreamConfigured: configuredRemote.status === 0 && configuredMerge.status === 0,
    trackingRefPresent: false,
    remoteFreshness: "UNKNOWN_LOCAL_REF_ONLY",
    source: "local-remote-tracking-ref"
  };
  if (upstream.status !== 0) return base;
  const upstreamRef = upstream.stdout.trim();
  const sha = git(["rev-parse", upstreamRef]);
  if (sha.status !== 0) {
    return { ...base, upstreamRef, upstreamConfigured: true, trackingRefPresent: false };
  }
  const counts = git(["rev-list", "--left-right", "--count", "HEAD...@{upstream}"]);
  if (counts.status !== 0) {
    return { ...base, upstreamRef, upstreamSha: sha.stdout.trim(), upstreamConfigured: true, trackingRefPresent: true };
  }
  const parts = counts.stdout.trim().split(/\s+/);
  if (parts.length !== 2 || parts.some(p => !/^\d+$/.test(p))) {
    return { ...base, upstreamRef, upstreamSha: sha.stdout.trim(), upstreamConfigured: true, trackingRefPresent: true };
  }
  const ahead = Number(parts[0]);
  const behind = Number(parts[1]);
  return {
    ...base,
    upstreamRef,
    upstreamSha: sha.stdout.trim(),
    ahead,
    behind,
    diverged: ahead > 0 && behind > 0,
    upstreamConfigured: true,
    trackingRefPresent: true
  };
}

export function parseNativeMarkdown(text) {
  const title = (text.match(/^#\s+(.+)$/m) ?? [])[1]?.trim() ?? null;
  const status = (text.match(/^\*\*Status:\*\*\s*(\S+)/m) ?? text.match(/^Status:\s*(\S+)/m) ?? [])[1] ?? null;
  const done = [...text.matchAll(/^\s*- \[[xX]\]\s*(.+)$/gm)].map(m => m[1].trim());
  const pending = [...text.matchAll(/^\s*- \[ \]\s*(.+)$/gm)].map(m => m[1].trim());
  const blockedBy = (text.match(/^\*\*Blocked by:\*\*\s*(.+)$/m) ?? text.match(/^Blocked by:\s*(.+)$/m) ?? [])[1]?.trim() ?? null;
  return { title, status, done, pending, blockedBy };
}

export function listDirs(dir) {
  try { return readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort(); }
  catch { return []; }
}

export function aiHeroProgress(target) {
  const root = join(target, ".scratch");
  return listDirs(root)
    .filter(name => existsSync(join(root, name, "spec.md")) || existsSync(join(root, name, "issues")))
    .map(name => {
      const spec = parseNativeMarkdown(readMaybe(join(root, name, "spec.md")) ?? "");
      const issuesDir = join(root, name, "issues");
      const issueFiles = (() => { try { return readdirSync(issuesDir).filter(f => f.endsWith(".md")).sort(); } catch { return []; } })();
      const issues = issueFiles.map(file => ({ file, ...parseNativeMarkdown(readMaybe(join(issuesDir, file)) ?? "") }));
      const completed = issues.filter(i => i.status === "done" || (i.pending.length === 0 && i.done.length > 0));
      const pending = issues.filter(i => !completed.includes(i));
      const blocked = pending.filter(i => {
        if (!i.blockedBy || /^none/i.test(i.blockedBy)) return false;
        const id = (i.blockedBy.match(/^(\d+)/) ?? [])[1];
        return !(id && completed.some(c => c.file.startsWith(id)));
      });
      const next = pending.find(i => !blocked.includes(i)) ?? null;
      return {
        workflow: "ai-hero", feature: name, goal: spec.title, specStatus: spec.status,
        done: completed.map(i => ({ file: i.file, title: i.title, items: i.done })),
        pending: pending.map(i => ({ file: i.file, title: i.title, items: i.pending })),
        blocked: blocked.map(i => ({ file: i.file, title: i.title, blockedBy: i.blockedBy })),
        next: next
          ? { file: next.file, title: next.title }
          : issues.length
            ? (pending.length
                ? { file: null, title: "all remaining tickets are blocked by unmet dependencies" }
                : { file: null, title: "all tickets complete; run code review and human acceptance" })
            : { file: null, title: "write or import a spec and tickets" }
      };
    });
}

// Remote issue trackers are read through a local, read-only export. `plan`
// never authenticates or calls the network; the agent or human exports first.
// A specified export must exist and be readable: a typo is an error, not a
// silent "no tracker".
export function issueTrackerProgress(file) {
  let stat;
  try { stat = statSync(file); } catch { throw new Error("issue export not found or unreadable: " + file); }
  if (!stat.isFile()) throw new Error("issue export is not a file: " + file);
  if (stat.size > 2 * 1024 * 1024) throw new Error("issue export exceeds 2 MiB");
  const raw = readMaybe(file);
  if (raw === null) throw new Error("issue export not readable: " + file);
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error("issue export must be JSON"); }
  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.issues) ? parsed.issues : null;
  if (!list || list.length > 500) throw new Error("issue export must be an array (max 500) or {issues:[...]}");
  const issues = list.map((issue, index) => {
    if (!issue || typeof issue !== "object") throw new Error("invalid issue at index " + index);
    const rawId = issue.id ?? issue.number ?? "";
    const rawTitle = issue.title ?? "";
    if (!["string", "number"].includes(typeof rawId) || !["string", "number"].includes(typeof rawTitle))
      throw new Error("issue at index " + index + " needs string id/title");
    const id = String(rawId).trim().slice(0, 200);
    const title = String(rawTitle).trim().slice(0, 200);
    if (!id && !title) throw new Error("issue at index " + index + " needs an id or title");
    const state = String(issue.state ?? issue.status ?? "open").toLowerCase();
    const closed = ["closed", "done", "completed", "resolved"].includes(state);
    const blockedBy = issue.blockedBy ?? issue.blocked_by ?? [];
    if (!Array.isArray(blockedBy) || blockedBy.some(v => !["string", "number"].includes(typeof v)))
      throw new Error("issue " + (id || index) + " blockedBy must be an array of ids");
    return {
      id: id || "issue-" + index,
      title: title || id,
      closed,
      blockedBy: blockedBy.map(v => String(v).trim().slice(0, 100)).filter(Boolean)
    };
  });
  const ids = issues.map(i => i.id);
  if (new Set(ids).size !== ids.length) throw new Error("issue export contains duplicate ids");
  const closedIds = new Set(issues.filter(i => i.closed).map(i => i.id));
  const open = issues.filter(i => !i.closed);
  const blocked = open.filter(i => i.blockedBy.some(id => !closedIds.has(id)));
  const pending = open.filter(i => !blocked.includes(i));
  const next = pending[0] ?? null;
  return [{
    workflow: "issue-tracker",
    feature: parsed?.tracker ?? parsed?.name ?? "issue-export",
    goal: parsed?.title ?? null,
    specStatus: null,
    done: issues.filter(i => i.closed).map(i => ({ id: i.id, title: i.title })),
    pending: pending.map(i => ({ id: i.id, title: i.title })),
    blocked: blocked.map(i => ({ id: i.id, title: i.title, blockedBy: i.blockedBy.join(", ") })),
    next: next
      ? { id: next.id, title: next.title }
      : issues.length
        ? { id: null, title: "all tracked issues are closed or blocked" }
        : { id: null, title: "export contains no issues" }
  }];
}

export function specKitProgress(target) {
  const featureJson = readMaybe(join(target, ".specify", "feature.json"));
  let featureDir = null;
  if (featureJson) {
    try { const j = JSON.parse(featureJson); if (j.feature_directory) featureDir = join(target, j.feature_directory); } catch { /* ignore */ }
  }
  if (!featureDir) {
    const dirs = listDirs(join(target, "specs"));
    if (dirs.length) featureDir = join(target, "specs", dirs.sort().at(-1));
  }
  if (!featureDir || !existsSync(featureDir)) return [];
  const tasksText = readMaybe(join(featureDir, "tasks.md")) ?? "";
  const tasks = parseNativeMarkdown(tasksText);
  const spec = parseNativeMarkdown(readMaybe(join(featureDir, "spec.md")) ?? "");
  const title = (tasksText.match(/^#\s*Tasks:\s*(.+)$/m) ?? [])[1]?.trim() ?? null;
  return [{
    workflow: "spec-kit", feature: featureDir.split(/[\\/]/).filter(Boolean).at(-1), goal: spec.title ?? title,
    specStatus: spec.status,
    done: tasks.done.map(x => ({ title: x })),
    pending: tasks.pending.map(x => ({ title: x })),
    blocked: [],
    next: tasks.pending.length ? { title: tasks.pending[0] } : { title: "tasks complete; run /speckit-converge and review" }
  }];
}
