import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync,appendFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const cli=(...args)=>spawnSync(process.execPath,["tools/xander.mjs",...args],{cwd:ROOT,encoding:"utf8"});
// Built at runtime so this test file itself does not contain a secret-shaped literal.
const secretFixture="const "+["api","key"].join("_")+" = "+JSON.stringify("abcdefghijklmnopqrstuvwx")+";\n";

function withTemp(fn){
  const dir=mkdtempSync(join(tmpdir(),"workbench-xander-"));
  try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}
}

test("help and version are offline and non-destructive",()=>{
  const help=cli("--help");
  assert.equal(help.status,0);
  assert.match(help.stdout,/xander init/);
  const version=cli("version");
  assert.equal(version.status,0);
  assert.match(version.stdout,/0\.7\.1/);
});

test("init --dry-run writes nothing",()=>withTemp(dir=>{
  const target=join(dir,"dry-project");
  const r=cli("init",target,"--profile","saas,web","--tier","B","--dry-run");
  assert.equal(r.status,0,r.stderr);
  assert.match(r.stdout,/dry-run complete/);
  assert.equal(existsSync(target),false);
}));

test("init creates the expected baseline without overwriting",()=>withTemp(dir=>{
  const target=join(dir,"project");
  const r=cli("init",target,"--profile","saas,web","--tier","A","--task","feature","--mode","new");
  assert.equal(r.status,0,r.stderr);
  for(const file of ["ENGINEERING_PROFILE.yaml","README.md","AGENTS.md","CLAUDE.md",".github/pull_request_template.md","docs/current-state.md","docs/git-workflow.md",".gitignore"])
    assert.ok(existsSync(join(target,file)),file);
  assert.ok(existsSync(join(target,"tests")));
  assert.ok(existsSync(join(target,"migrations")));
  const profile=readFileSync(join(target,"ENGINEERING_PROFILE.yaml"),"utf8");
  assert.match(profile,/tier: A/);
  assert.match(profile,/profiles: \[saas, web\]/);
  assert.match(profile,/rollback_plan: required/);
  assert.match(readFileSync(join(target,"docs","current-state.md"),"utf8"),/last_verified: \d{4}-\d{2}-\d{2}/);
  const pr=readFileSync(join(target,".github","pull_request_template.md"),"utf8");
  assert.match(pr,/Base SHA/);assert.match(pr,/Unverified/);assert.match(pr,/Rollback/);
  assert.match(readFileSync(join(target,"docs","git-workflow.md"),"utf8"),/advisory/i);
  const gitGuide=readFileSync(join(target,"docs","git-workflow.md"),"utf8");
  assert.match(gitGuide,/治理边界/);
  assert.match(gitGuide,/Xander-Xai\/X-SuperPlay-OPC-Blueprint/);
  assert.match(gitGuide,/Agent 默认分工/);

  const before=readFileSync(join(target,"README.md"),"utf8");
  const again=cli("init",target,"--profile","saas","--tier","B");
  assert.equal(again.status,0,again.stderr);
  assert.equal(readFileSync(join(target,"README.md"),"utf8"),before);
  assert.ok(existsSync(join(target,"README.md.suggested.md")));
}));

test("init rejects unknown profiles and invalid tiers",()=>withTemp(dir=>{
  const target=join(dir,"p");
  const bad=cli("init",target,"--profile","nope","--tier","B","--dry-run");
  assert.equal(bad.status,2);
  assert.match(bad.stderr,/unknown profile/);
  const tier=cli("init",target,"--profile","saas","--tier","Z","--dry-run");
  assert.equal(tier.status,2);
}));

test("audit reports checks as JSON and never fails on an uninitialized template",()=>withTemp(dir=>{
  const target=join(dir,"project");
  assert.equal(cli("init",target,"--profile","saas,web","--tier","A").status,0);
  const r=cli("audit",target,"--json");
  const report=JSON.parse(r.stdout);
  assert.ok(report.checks.some(c=>c.name==="security.secret_scan"));
  assert.ok(report.checks.every(c=>c.status!=="FAIL"),JSON.stringify(report.checks));
  assert.ok(["PASS","NOT_APPLICABLE"].includes(report.checks.find(c=>c.name==="security.secret_scan").status));
}));

test("audit fails on a secret-shaped assignment and names the rule",()=>withTemp(dir=>{
  const target=join(dir,"project");
  assert.equal(cli("init",target,"--profile","saas","--tier","B").status,0);
  writeFileSync(join(target,"src-config.js"),secretFixture);
  const r=cli("audit",target,"--json");
  const report=JSON.parse(r.stdout);
  const secret=report.checks.find(c=>c.name==="security.secret_scan");
  assert.equal(secret.status,"FAIL");
  assert.equal(secret.rule,"security.secret_scan");
  assert.equal(r.status,2);
}));

test("audit applies a non-security exception and rejects an expired one",()=>withTemp(dir=>{
  const target=join(dir,"project");
  assert.equal(cli("init",target,"--profile","saas","--tier","B").status,0);
  rmSync(join(target,"AGENTS.md"));
  const profile=readFileSync(join(target,"ENGINEERING_PROFILE.yaml"),"utf8")
    .replace("exceptions: []","exceptions:\n  - id: EX-1\n    rule: governance.agents\n    scope: /\n    reason: intentionally absent\n    until: 2999-01-01");
  writeFileSync(join(target,"ENGINEERING_PROFILE.yaml"),profile);
  const ok=JSON.parse(cli("audit",target,"--json").stdout);
  assert.equal(ok.checks.find(c=>c.name==="agents.md").status,"NOT_APPLICABLE");
  assert.ok(ok.checks.every(c=>c.status!=="FAIL"));

  writeFileSync(join(target,"ENGINEERING_PROFILE.yaml"),profile.replace("2999-01-01","2000-01-01"));
  const expired=JSON.parse(cli("audit",target,"--json").stdout);
  assert.ok(expired.checks.some(c=>c.status==="FAIL"&&c.name.startsWith("exception.")));
  assert.equal(expired.checks.find(c=>c.name==="agents.md").status,"WARN");
}));

test("doctor detects broken relative links and dead documented scripts",()=>withTemp(dir=>{
  const target=join(dir,"project");
  assert.equal(cli("init",target,"--profile","saas","--tier","B").status,0);
  appendFileSync(join(target,"README.md"),"\n[missing](./docs/does-not-exist.md)\n");
  appendFileSync(join(target,"CLAUDE.md"),"\n~~~bash\npython tools/missing.py\n~~~\n");
  const r=cli("doctor",target);
  assert.equal(r.status,1);
  assert.match(r.stdout,/broken-link/);
  assert.match(r.stdout,/dead-path/);
}));

test("validate-registry accepts the shipped catalog and bundles",()=>{
  const r=cli("validate-registry");
  assert.equal(r.status,0,r.stdout+r.stderr);
  assert.match(r.stdout,/validate-registry: PASS/);
});

test("task prints the route for a task type",()=>{
  const r=cli("task","bug","--type=saas","--tier=B","--mode=new");
  assert.equal(r.status,0,r.stderr);
  assert.match(r.stdout,/task=bug/);
  assert.match(r.stdout,/discovery/);
  assert.match(r.stdout,/skipped:/);
});

test("task --json returns a machine-readable route",()=>{
  const r=cli("task","bug","--type=saas","--tier=B","--mode=new","--json");
  assert.equal(r.status,0,r.stderr);
  const route=JSON.parse(r.stdout);
  assert.equal(route.task.id,"bug");
  assert.equal(route.type.id,"saas");
  assert.deepEqual(route.stages.map(s=>s.id),["discovery","implementation","verification","review"]);
  assert.ok(Array.isArray(route.skipped));
  assert.equal(route.routePack.id,"saas");
  assert.equal(route.routePack.stageFlow.length,11);
  assert.equal(route.impact,"unknown");
  const docs=JSON.parse(cli("task","bug","--type=saas","--tier=B","--mode=new","--impact=docs","--json").stdout);
  assert.equal(docs.impact,"docs");
});

test("route-pack lists four packs and returns a validated pack",()=>{
  const list=cli("route-pack","--json");
  assert.equal(list.status,0,list.stderr);
  assert.deepEqual(JSON.parse(list.stdout).packs.map(p=>p.id),["saas","enterprise","mini-program","app"]);
  const one=cli("route-pack","saas","--json");
  assert.equal(one.status,0,one.stderr);
  const pack=JSON.parse(one.stdout);
  assert.equal(pack.status,"GENERATED_NOT_EXECUTED");
  assert.equal(pack.id,"saas");
  assert.equal(pack.gatePlan.length,5);
  assert.ok(pack.readiness.every(r=>typeof r.blocking==="boolean"));
  const bad=cli("route-pack","unknown");
  assert.equal(bad.status,2);
  assert.match(bad.stderr,/Unknown route pack/);
});

test("unknown command exits non-zero",()=>{
  const r=cli("nope");
  assert.equal(r.status,2);
  assert.match(r.stderr,/Unknown command/);
});

test("maturity reports a gap level from real audit checks and never claims L6",()=>withTemp(dir=>{
  const target=join(dir,"project");
  assert.equal(cli("init",target,"--profile","saas,web","--tier","A").status,0);
  const r=cli("maturity",target,"--json");
  const report=JSON.parse(r.stdout);
  assert.equal(report.status,"MATURITY_ASSESSED_FROM_AUDIT");
  assert.ok(["L0","L1","L2","L3","L4","L5"].includes(report.level));
  assert.equal(report.target,"L4");
  assert.equal(report.l6.status,"NOT_VERIFIABLE");
  assert.ok(Array.isArray(report.missing_controls));
  const human=cli("maturity",target);
  assert.match(human.stdout,/MATURITY L\d/);
  assert.match(human.stdout,/gap indicator/);
}));

test("playbook lists four manuals and prints an advisory one",()=>{
  const list=cli("playbook");
  assert.equal(list.status,0,list.stderr);
  assert.match(list.stdout,/ai-application/);
  assert.match(list.stdout,/rag/);
  assert.match(list.stdout,/agent/);
  const one=cli("playbook","rag");
  assert.equal(one.status,0,one.stderr);
  assert.match(one.stdout,/企业 RAG 从零构建手册/);
  assert.match(one.stdout,/ADVISORY_PLAYBOOK_NOT_VERIFIED/);
  assert.match(one.stdout,/Golden Set/);
  const unknown=cli("playbook","nope");
  assert.equal(unknown.status,2);
});

test("audit and doctor recognize git worktrees and respect .gitignore boundaries",()=>withTemp(dir=>{
  const mainRepo=join(dir,"main-repo");
  const wtRepo=join(dir,"wt-repo");
  mkdirSync(mainRepo,{recursive:true});
  const git=(cwd,...args)=>spawnSync("git",args,{cwd,encoding:"utf8"});
  assert.equal(git(mainRepo,"init","-q").status,0);
  git(mainRepo,"config","user.email","test@example.invalid");
  git(mainRepo,"config","user.name","Test");
  assert.equal(cli("init",mainRepo,"--profile","saas","--tier","B").status,0);
  writeFileSync(join(mainRepo,".gitignore"),".env\ndata/\n.venv_custom/\n");
  writeFileSync(join(mainRepo,".env.example"),"APP_MODE=local\n");
  writeFileSync(join(mainRepo,"tests","smoke.test.mjs"),"import test from 'node:test';\n");
  mkdirSync(join(mainRepo,".github","workflows"),{recursive:true});
  writeFileSync(join(mainRepo,".github","workflows","ci.yml"),"name: ci\non: push\n");
  assert.equal(git(mainRepo,"add",".").status,0);
  assert.equal(git(mainRepo,"commit","-qm","init").status,0);
  assert.equal(git(mainRepo,"worktree","add","-q","-b","wt-branch",wtRepo).status,0);

  // Plant ignored runtime directories, fake tests, env reads, broken links and an oversized file in the worktree.
  const ignoredBackup=join(wtRepo,"data","backups");
  const ignoredVenv=join(wtRepo,".venv_custom","lib");
  mkdirSync(ignoredBackup,{recursive:true});
  mkdirSync(ignoredVenv,{recursive:true});
  writeFileSync(join(ignoredBackup,"broken.md"),"[missing](./does-not-exist.md)\n");
  writeFileSync(join(ignoredBackup,"test_ignored.py"),"def test_ok(): pass\n");
  writeFileSync(join(ignoredBackup,"huge.json"),"{\"pad\":\""+"x".repeat(2500000)+"\"}\n");
  writeFileSync(join(ignoredVenv,"pkg.py"),"import os\nos.environ.get('IGNORED_VENV_SECRET_VAR')\n");

  const doc=cli("doctor",wtRepo);
  assert.equal(doc.status,0,doc.stdout+doc.stderr);
  assert.match(doc.stdout,/DOCTOR: no drift findings/);

  const res=cli("audit",wtRepo,"--json");
  assert.equal(res.status,0,res.stdout+res.stderr);
  const report=JSON.parse(res.stdout);
  const gitCheck=report.checks.find(c=>c.name==="git.repo");
  assert.equal(gitCheck.status,"PASS");
  assert.match(gitCheck.detail,/worktree/i);
  assert.equal(report.checks.find(c=>c.name==="tests.present").detail,"1 test files found");
  assert.equal(report.checks.find(c=>c.name==="config.env_pairing").status,"PASS");

  // A broken .git file pointer should not be misreported as a valid repository.
  const broken=join(dir,"broken-gitdir");
  mkdirSync(broken,{recursive:true});
  writeFileSync(join(broken,".git"),"gitdir: ./does-not-exist\n");
  const brokenReport=JSON.parse(cli("audit",broken,"--json").stdout);
  assert.equal(brokenReport.checks.find(c=>c.name==="git.repo").status,"WARN");

  // Non-git directories also respect .gitignore for quality scans (doctor / tests / env pairing).
  const nonGit=join(dir,"non-git");
  assert.equal(cli("init",nonGit,"--profile","saas","--tier","B").status,0);
  writeFileSync(join(nonGit,".gitignore"),".env\nruntime/\n");
  mkdirSync(join(nonGit,"runtime"),{recursive:true});
  writeFileSync(join(nonGit,"runtime","notes.md"),"[broken](./missing.md)\n");
  writeFileSync(join(nonGit,"runtime","test_ignored.py"),"def test_x(): pass\n");
  assert.equal(cli("doctor",nonGit).status,0);
  const nonGitReport=JSON.parse(cli("audit",nonGit,"--json").stdout);
  assert.equal(nonGitReport.checks.find(c=>c.name==="tests.present").detail,"0 test files found");
}));

test("parseSimpleYaml ignores prototype-pollution keys and status requires --target value",async()=>{
  const {parseSimpleYaml}=await import("../tools/xander.mjs");
  const parsed=parseSimpleYaml("__proto__:\n  polluted: true\nconstructor:\n  bad: 1\nproject:\n  tier: A\n");
  assert.equal(({}).polluted,undefined);
  assert.equal(parsed.project.tier,"A");
  const missingTarget=cli("status","--target");
  assert.equal(missingTarget.status,2);
});

test("config.env_pairing skips test fixtures and names runtime env vars when .env.example is missing",()=>withTemp(dir=>{
  const target=join(dir,"repo");
  mkdirSync(join(target,"src"),{recursive:true});
  mkdirSync(join(target,"test"),{recursive:true});
  writeFileSync(join(target,"README.md"),"# Repo\n");
  writeFileSync(join(target,"test","fixture.test.mjs"),"const s = \"process.env.FAKE_TEST_ENV_VAR\";\nconst p = \"os.environ.get('IGNORED_TEST_ENV')\";\n");
  const clean=JSON.parse(cli("audit",target,"--json").stdout);
  assert.equal(clean.checks.find(c=>c.name==="config.env_pairing"),undefined);

  writeFileSync(join(target,"src","server.mjs"),"export const port = Number(process.env.PORT || 3000);\n");
  const flagged=JSON.parse(cli("audit",target,"--json").stdout);
  const pairing=flagged.checks.find(c=>c.name==="config.env_pairing");
  assert.equal(pairing.status,"UNKNOWN");
  assert.match(pairing.detail,/1 env vars read \(PORT\)/);
}));

test("audit detects brownfield eval artifacts, status docs, and DB usage with honest UNKNOWN when unrecognized",()=>withTemp(dir=>{
  const target=join(dir,"py-brownfield");
  mkdirSync(join(target,"scripts"),{recursive:true});
  mkdirSync(join(target,"docs","implementation"),{recursive:true});
  mkdirSync(join(target,"docs","evidence"),{recursive:true});
  mkdirSync(join(target,"app"),{recursive:true});
  writeFileSync(join(target,"README.md"),"# PyApp\n");
  writeFileSync(join(target,"scripts","eval-replay.py"),"print('eval')\n");
  writeFileSync(join(target,"docs","evidence","eval-replay-samples-v1.json"),"[]\n");
  writeFileSync(join(target,"docs","implementation","STATUS.md"),"# Status\n\nNo verified header\n");
  writeFileSync(join(target,"app","store.py"),"import sqlite3\n# CREATE TABLE tasks(id INT)\n");

  // Missing ENGINEERING_PROFILE.yaml: evals.present still detects eval artifacts (PASS),
  // docs.freshness detects STATUS.md without last_verified (UNKNOWN),
  // db.migrations detects sqlite3 without migrations dir (UNKNOWN).
  const r1=JSON.parse(cli("audit",target,"--json").stdout);
  assert.equal(r1.checks.find(c=>c.name==="evals.present").status,"PASS");
  assert.equal(r1.checks.find(c=>c.name==="docs.freshness").status,"UNKNOWN");
  assert.equal(r1.checks.find(c=>c.name==="db.migrations").status,"UNKNOWN");

  // Missing ENGINEERING_PROFILE.yaml without eval artifacts -> evals.present is UNKNOWN.
  const noEval=join(dir,"no-ep-no-eval");
  mkdirSync(noEval,{recursive:true});
  writeFileSync(join(noEval,"README.md"),"# Bare\n");
  const r2=JSON.parse(cli("audit",noEval,"--json").stdout);
  assert.equal(r2.checks.find(c=>c.name==="evals.present").status,"UNKNOWN");
  assert.equal(r2.checks.find(c=>c.name==="db.migrations").status,"NOT_APPLICABLE");

  // Adding explicit last_verified + migrations/ turns docs.freshness & db.migrations to PASS.
  const today=new Date().toISOString().slice(0,10);
  writeFileSync(join(target,"docs","implementation","STATUS.md"),`# Status\n\nlast_verified: ${today}\n`);
  mkdirSync(join(target,"migrations"),{recursive:true});
  const r3=JSON.parse(cli("audit",target,"--json").stdout);
  assert.equal(r3.checks.find(c=>c.name==="docs.freshness").status,"PASS");
  assert.equal(r3.checks.find(c=>c.name==="db.migrations").status,"PASS");
}));
