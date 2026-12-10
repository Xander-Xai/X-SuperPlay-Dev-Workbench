import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { knownUpstream } from "../tools/native-progress.mjs";

function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(args.join(" ") + "\n" + r.stderr);
  return r.stdout.trim();
}

function repo() {
  const dir = mkdtempSync(join(tmpdir(), "wb-upstream-"));
  git(dir, ["init", "-b", "main"]);
  git(dir, ["config", "user.email", "test@example.invalid"]);
  git(dir, ["config", "user.name", "upstream-test"]);
  git(dir, ["commit", "--allow-empty", "-m", "base"]);
  return dir;
}

test("known upstream reports equal, ahead, behind and diverged without network", () => {
  const origin = repo();
  const local = mkdtempSync(join(tmpdir(), "wb-upstream-"));
  git(local, ["clone", origin, "."]);
  git(local, ["config", "user.email", "test@example.invalid"]);
  git(local, ["config", "user.name", "upstream-test"]);
  let state = knownUpstream(local);
  assert.equal(state.ahead, 0);
  assert.equal(state.behind, 0);
  assert.equal(state.diverged, false);
  assert.equal(state.remoteFreshness, "UNKNOWN_LOCAL_REF_ONLY");

  git(local, ["commit", "--allow-empty", "-m", "local"]);
  state = knownUpstream(local);
  assert.equal(state.ahead, 1);
  assert.equal(state.behind, 0);

  git(origin, ["commit", "--allow-empty", "-m", "remote"]);
  git(local, ["fetch", "origin"]);
  state = knownUpstream(local);
  assert.equal(state.ahead, 1);
  assert.equal(state.behind, 1);
  assert.equal(state.diverged, true);
  rmSync(origin, { recursive: true, force: true });
  rmSync(local, { recursive: true, force: true });
});

test("missing upstream and detached HEAD are unknown, never fake zeros", () => {
  const dir = repo();
  const none = knownUpstream(dir);
  assert.equal(none.upstreamConfigured, false);
  assert.equal(none.ahead, null);
  assert.equal(none.behind, null);

  const sha = git(dir, ["rev-parse", "HEAD"]);
  git(dir, ["checkout", "--detach", sha]);
  const detached = knownUpstream(dir);
  assert.equal(detached.detached, true);
  assert.equal(detached.branch, null);
  assert.equal(detached.ahead, null);
  rmSync(dir, { recursive: true, force: true });
});

test("a configured upstream whose tracking ref is missing stays unknown", () => {
  const dir = repo();
  git(dir, ["config", "branch.main.remote", "origin"]);
  git(dir, ["config", "branch.main.merge", "refs/heads/main"]);
  const state = knownUpstream(dir);
  assert.equal(state.upstreamConfigured, true);
  assert.equal(state.trackingRefPresent, false);
  assert.equal(state.ahead, null);
  assert.equal(state.behind, null);
  rmSync(dir, { recursive: true, force: true });
});
