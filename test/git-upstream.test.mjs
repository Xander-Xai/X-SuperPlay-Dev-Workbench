import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { knownUpstream } from "../tools/native-progress.mjs";

const workbench = fileURLToPath(new URL("..", import.meta.url));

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

function withCleanup(dirs, fn) {
  try { return fn(); }
  finally { for (const dir of dirs) rmSync(dir, { recursive: true, force: true }); }
}

function runXander(args) {
  return spawnSync(process.execPath, [join(workbench, "tools", "xander.mjs"), ...args], {
    cwd: workbench, encoding: "utf8", windowsHide: true
  });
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

test("behind-only is 0/1 and a failed rev-list stays unknown", () => {
  const origin = repo();
  const local = mkdtempSync(join(tmpdir(), "wb-upstream-"));
  withCleanup([origin, local], () => {
    git(local, ["clone", origin, "."]);
    git(local, ["config", "user.email", "test@example.invalid"]);
    git(local, ["config", "user.name", "upstream-test"]);
    writeFileSync(join(origin, "README.md"), "# upstream only\n");
    git(origin, ["add", "README.md"]);
    git(origin, ["commit", "-m", "add readme"]);
    git(local, ["fetch", "origin"]);
    const state = knownUpstream(local);
    assert.equal(state.ahead, 0);
    assert.equal(state.behind, 1);
    assert.equal(state.diverged, false);
    assert.equal(state.remoteFreshness, "UNKNOWN_LOCAL_REF_ONLY");

    writeFileSync(join(local, "blob.txt"), "not a commit\n");
    const blob = git(local, ["hash-object", "-w", "blob.txt"]);
    git(local, ["update-ref", "refs/remotes/origin/main", blob]);
    const failed = knownUpstream(local);
    assert.equal(failed.upstreamConfigured, true);
    assert.equal(failed.ahead, null);
    assert.equal(failed.behind, null);
    assert.notEqual(failed.ahead, 0);
  });
});

test("audit and plan share behind-only diagnosis, stay offline, and do not treat a stale missing file as upstream absence", () => {
  const origin = repo();
  const local = mkdtempSync(join(tmpdir(), "wb-upstream-"));
  withCleanup([origin, local], () => {
    git(local, ["clone", origin, "."]);
    git(local, ["config", "user.email", "test@example.invalid"]);
    git(local, ["config", "user.name", "upstream-test"]);
    writeFileSync(join(origin, "README.md"), "# ledger\n\nstill upstream\n");
    git(origin, ["add", "README.md"]);
    git(origin, ["commit", "-m", "add readme"]);
    git(local, ["fetch", "origin"]);
    const tracked = git(local, ["rev-parse", "origin/main"]);
    const before = git(local, ["status", "--porcelain"]);

    const audit = runXander(["audit", local, "--json"]);
    assert.equal(audit.status, 1, audit.stderr);
    const auditJson = JSON.parse(audit.stdout);
    const upstreamCheck = auditJson.checks.find(c => c.name === "git.upstream");
    assert.match(upstreamCheck.detail, /ahead=0 behind=1/);
    assert.match(upstreamCheck.detail, /UNKNOWN_LOCAL_REF_ONLY/);
    assert.match(upstreamCheck.detail, /not live GitHub/);
    assert.doesNotMatch(upstreamCheck.detail, /up to date with GitHub|live remote/i);
    const readme = auditJson.checks.find(c => c.name === "readme");
    assert.equal(readme.status, "WARN");
    assert.match(readme.detail, /not proof the file is absent upstream/);
    assert.match(readme.detail, /Do not create a replacement/);

    const plan = runXander([
      "plan", "--target", local, "--requirement", "approved", "--requirement-ref", "SPEC-1",
      "--ledger", "README.md", "--json"
    ]);
    assert.equal(plan.status, 0, plan.stderr);
    const planJson = JSON.parse(plan.stdout);
    assert.equal(planJson.target.upstream.ahead, 0);
    assert.equal(planJson.target.upstream.behind, 1);
    assert.equal(planJson.target.upstream.remoteFreshness, "UNKNOWN_LOCAL_REF_ONLY");
    assert.equal(planJson.decision.type, "EXTERNAL_BLOCKED");
    const missing = planJson.decision.reasons.find(r => r.code === "LEDGER_MISSING");
    assert.match(missing.message, /不能证明上游没有该文件/);
    assert.match(missing.message, /不等于实时 GitHub/);
    assert.equal(git(local, ["rev-parse", "origin/main"]), tracked);
    assert.equal(git(local, ["status", "--porcelain"]), before);
  });
});

test("an equal known ref is not reported as live remote equality", () => {
  const origin = repo();
  const local = mkdtempSync(join(tmpdir(), "wb-upstream-"));
  withCleanup([origin, local], () => {
    git(local, ["clone", origin, "."]);
    writeFileSync(join(origin, "UNFETCHED.md"), "not fetched\n");
    git(origin, ["add", "UNFETCHED.md"]);
    git(origin, ["commit", "-m", "unfetched"]);
    const state = knownUpstream(local);
    assert.equal(state.ahead, 0);
    assert.equal(state.behind, 0);
    assert.equal(state.remoteFreshness, "UNKNOWN_LOCAL_REF_ONLY");
    const audit = runXander(["audit", local, "--json"]);
    const detail = JSON.parse(audit.stdout).checks.find(c => c.name === "git.upstream").detail;
    assert.match(detail, /ahead=0 behind=0/);
    assert.match(detail, /UNKNOWN_LOCAL_REF_ONLY/);
    assert.doesNotMatch(detail, /live GitHub|up to date with GitHub/i);
    assert.equal(git(local, ["rev-parse", "origin/main"]), git(origin, ["rev-parse", "HEAD~1"]));
  });
});

test("doctor qualifies missing links and scripts only when behind the known upstream", () => {
  const origin = repo();
  const local = mkdtempSync(join(tmpdir(), "wb-upstream-"));
  withCleanup([origin, local], () => {
    writeFileSync(join(origin, "README.md"), "# Fixture\n\n[Guide](guide.md)\n\n```bash\ncheck.sh\n```\n");
    git(origin, ["add", "README.md"]);
    git(origin, ["commit", "-m", "document paths"]);
    git(local, ["clone", origin, "."]);
    const qualifier = "local absence only; checkout is behind the known upstream ref, not proof the file is absent upstream";
    const equal = runXander(["doctor", local]);
    assert.equal(equal.status, 1, equal.stderr);
    assert.match(equal.stdout, /link target missing: guide\.md/);
    assert.match(equal.stdout, /documented script does not exist: check\.sh/);
    assert.ok(!equal.stdout.includes(qualifier), equal.stdout);

    writeFileSync(join(origin, "guide.md"), "# Guide\n");
    writeFileSync(join(origin, "check.sh"), "#!/bin/sh\nexit 0\n");
    git(origin, ["add", "guide.md", "check.sh"]);
    git(origin, ["commit", "-m", "supply documented paths"]);
    git(local, ["fetch", "origin"]);
    const tracked = git(local, ["rev-parse", "origin/main"]);
    const head = git(local, ["rev-parse", "HEAD"]);
    const before = git(local, ["status", "--porcelain"]);
    assert.equal(knownUpstream(local).behind, 1);
    const behind = runXander(["doctor", local]);
    assert.equal(behind.status, 1, behind.stderr);
    assert.ok(behind.stdout.includes("link target missing: guide.md (" + qualifier + ")"), behind.stdout);
    assert.ok(behind.stdout.includes("documented script does not exist: check.sh (" + qualifier + ")"), behind.stdout);
    assert.equal(git(local, ["rev-parse", "HEAD"]), head);
    assert.equal(git(local, ["rev-parse", "origin/main"]), tracked);
    assert.equal(git(local, ["status", "--porcelain"]), before);
  });
});

test("doctor scans fenced script paths with explicit LF and CRLF Markdown", () => {
  for (const newline of ["\\n", "\\r\\n"]) {
    const dir = repo();
    withCleanup([dir], () => {
      git(dir, ["config", "core.autocrlf", "false"]);
      const readme = ["# Fixture", "", "```bash", "check.sh", "```", ""].join(newline);
      writeFileSync(join(dir, "README.md"), readme, "utf8");
      git(dir, ["add", "README.md"]);
      git(dir, ["commit", "-m", "document a script path"]);

      const missing = runXander(["doctor", dir]);
      assert.equal(missing.status, 1, missing.stderr + missing.stdout);
      assert.match(missing.stdout, /dead-path/);
      assert.match(missing.stdout, /documented script does not exist: check\\.sh/);

      writeFileSync(join(dir, "check.sh"), "#!/bin/sh\\nexit 0\\n", "utf8");
      const present = runXander(["doctor", dir]);
      assert.equal(present.status, 0, present.stderr + present.stdout);
      assert.doesNotMatch(present.stdout, /documented script does not exist: check\\.sh/);
    });
  }
});
