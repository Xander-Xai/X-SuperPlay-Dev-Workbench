import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("status reads native AI Hero and Spec Kit progress without a task database", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-status-"));
  try {
    mkdirSync(join(dir, ".scratch", "demo", "issues"), { recursive: true });
    writeFileSync(join(dir, ".scratch", "demo", "spec.md"), "# Quote totals\n\n**Status:** ready-for-human\n");
    writeFileSync(join(dir, ".scratch", "demo", "issues", "01-a.md"),
      "# 01: A\n\n**Blocked by:** None\n\n**Status:** ready-for-human\n\n- [x] one\n");
    writeFileSync(join(dir, ".scratch", "demo", "issues", "02-b.md"),
      "# 02: B\n\n**Blocked by:** 01: A\n\n**Status:** ready-for-agent\n\n- [ ] two\n");
    writeFileSync(join(dir, ".scratch", "demo", "issues", "03-c.md"),
      "# 03: C\n\n**Blocked by:** 02: B\n\n**Status:** ready-for-agent\n\n- [ ] three\n");

    mkdirSync(join(dir, ".specify"), { recursive: true });
    writeFileSync(join(dir, ".specify", "feature.json"), JSON.stringify({ feature_directory: "specs/001-foo" }));
    mkdirSync(join(dir, "specs", "001-foo"), { recursive: true });
    writeFileSync(join(dir, "specs", "001-foo", "spec.md"), "# Foo Feature\n\n**Status**: Draft\n");
    writeFileSync(join(dir, "specs", "001-foo", "tasks.md"), "# Tasks: Foo\n\n- [x] T001 done\n- [ ] T002 open\n");

    const r = spawnSync(process.execPath, ["tools/xander.mjs", "status", "--target", dir, "--json"], { cwd: ROOT, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.equal(out.kind, "NATIVE_PROGRESS");
    const ai = out.workflows.find(w => w.workflow === "ai-hero");
    assert.equal(ai.goal, "Quote totals");
    assert.equal(ai.done.length, 1);
    assert.equal(ai.pending.length, 2);
    assert.equal(ai.blocked.length, 1);
    assert.equal(ai.blocked[0].file, "03-c.md");
    assert.equal(ai.next.title, "02: B");
    const spec = out.workflows.find(w => w.workflow === "spec-kit");
    assert.equal(spec.goal, "Foo Feature");
    assert.equal(spec.done.length, 1);
    assert.equal(spec.pending.length, 1);
    assert.equal(spec.next.title, "T002 open");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("status reports a clean git worktree as clean and a changed one as dirty", () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-status-git-"));
  try {
    const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(git("init", "-q").status, 0);
    git("config", "user.email", "test@example.invalid");
    git("config", "user.name", "Test");
    writeFileSync(join(dir, "README.md"), "# x\n");
    git("add", "README.md");
    assert.equal(git("commit", "-qm", "init").status, 0);
    const read = () => JSON.parse(spawnSync(process.execPath, ["tools/xander.mjs", "status", "--target", dir, "--json"], { cwd: ROOT, encoding: "utf8" }).stdout);
    assert.equal(read().git.isGitRoot, true);
    assert.equal(read().git.clean, true);
    writeFileSync(join(dir, "README.md"), "# changed\n");
    assert.equal(read().git.clean, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("status treats a Windows drive-letter case difference as the same repository", { skip: process.platform !== "win32" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "workbench-status-case-"));
  try {
    const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(git("init", "-q").status, 0);
    git("config", "user.email", "test@example.invalid");
    git("config", "user.name", "Test");
    writeFileSync(join(dir, "README.md"), "# x\n");
    git("add", "README.md");
    assert.equal(git("commit", "-qm", "init").status, 0);
    const lowerDrive = dir.replace(/^([A-Za-z]):/, (_, d) => d.toLowerCase() + ":");
    const out = JSON.parse(spawnSync(process.execPath, ["tools/xander.mjs", "status", "--target", lowerDrive, "--json"], { cwd: ROOT, encoding: "utf8" }).stdout);
    assert.equal(out.git.isGitRoot, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
