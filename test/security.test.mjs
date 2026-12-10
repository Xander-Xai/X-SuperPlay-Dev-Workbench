import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync,lstatSync,symlinkSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const cli=(...args)=>spawnSync(process.execPath,["tools/xander.mjs",...args],{cwd:ROOT,encoding:"utf8"});
const gate=target=>spawnSync(process.execPath,["tools/security-gate.mjs",target],{cwd:ROOT,encoding:"utf8"});
// Every synthetic value is assembled at runtime so this suite never contains a
// complete credential-shaped literal.
const block="A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8";
const fakeToken=prefix=>prefix+(block.repeat(4)).slice(0,prefix==="ghp_"?120:32);

function withTemp(fn){
  const dir=mkdtempSync(join(tmpdir(),"workbench-security-"));
  try{return fn(dir);}
  finally{
    for(const p of [join(dir,"repo","docs"),join(dir,"target","docs"),join(dir,"linked-target")]){
      try{if(lstatSync(p).isSymbolicLink())rmSync(p,{force:true});}catch{}
    }
    rmSync(dir,{recursive:true,force:true});
  }
}

function makeProject(dir){
  const target=join(dir,"repo");
  mkdirSync(target,{recursive:true});
  mkdirSync(join(target,".git"),{recursive:true});
  mkdirSync(join(target,"tests"),{recursive:true});
  mkdirSync(join(target,".github","workflows"),{recursive:true});
  writeFileSync(join(target,"README.md"),"# Fixture\n");
  writeFileSync(join(target,"AGENTS.md"),"# Agents\n");
  writeFileSync(join(target,"CLAUDE.md"),"# Claude\n");
  writeFileSync(join(target,".gitignore"),".env\n*.pem\n*.key\n*.p12\n*.pfx\n");
  writeFileSync(join(target,".env.example"),"# placeholders only\n");
  writeFileSync(join(target,"tests","smoke.test.mjs"),"import test from 'node:test';\n");
  writeFileSync(join(target,".github","workflows","ci.yml"),"name: ci\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ok\n");
  writeFileSync(join(target,"ENGINEERING_PROFILE.yaml"),"project:\n  name: fixture\n  tier: B\n  profiles: []\nexceptions: []\n");
  return target;
}

function assertNoLeak(result,secrets){
  for(const secret of secrets){
    assert.equal(result.stdout.includes(secret),false,"stdout leaked matched text");
    assert.equal(result.stderr.includes(secret),false,"stderr leaked matched text");
    assert.equal(result.stdout.includes(secret.slice(0,40)),false,"stdout leaked a partial fragment");
    assert.equal(result.stderr.includes(secret.slice(0,40)),false,"stderr leaked a partial fragment");
  }
}

function addException(target,yaml){
  const file=join(target,"ENGINEERING_PROFILE.yaml");
  writeFileSync(file,readFileSync(file,"utf8").replace("exceptions: []","exceptions:\n"+yaml));
}

test("clean project passes the secret gate",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const r=cli("audit",target,"--json");
  assert.equal(r.status,0,r.stderr);
  const report=JSON.parse(r.stdout);
  const check=report.checks.find(c=>c.name==="security.secret_scan");
  assert.equal(check.status,"PASS");
  assert.match(check.detail,/no secret-shaped findings/);
  assert.equal(report.checks.some(c=>c.status==="FAIL"),false);
}));

test("GitHub PAT is reported without printing it, in human and JSON output",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const secret=fakeToken("ghp_");
  writeFileSync(join(target,"config.js"),"const token = \""+secret+"\";\n");
  const human=cli("audit",target);
  assert.equal(human.status,2);
  assertNoLeak(human,[secret]);
  assert.match(human.stdout,/config\.js:1/);
  assert.match(human.stdout,/secret\.github-token/);
  assert.match(human.stdout,/match text withheld/);
  assert.doesNotMatch(human.stdout,new RegExp(secret.slice(0,12)));
  const json=cli("audit",target,"--json");
  assert.equal(json.status,2);
  assertNoLeak(json,[secret]);
  const report=JSON.parse(json.stdout);
  const check=report.checks.find(c=>c.name==="security.secret_scan");
  assert.equal(check.status,"FAIL");
  assert.equal(check.rule,"security.secret_scan");
  assert.equal(JSON.stringify(report).includes(secret),false,"JSON report leaked matched text");
}));

test("known token, cloud key, JWT, private key and URL credential shapes are all redacted",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const aws="AKIA"+"ABCDEFGHIJKLMNOP";
  const gcp="AIza"+"a".repeat(35);
  const jwt="eyJ"+"a".repeat(12)+"."+"b".repeat(12)+"."+"c".repeat(12);
  const password="u5er"+"P4ss"+"w0rd"+"Zz9";
  const url="https"+"://"+"user"+":"+password+"@"+"example.test/path";
  const pemHeader="-----BEGIN "+"RSA PRIVATE KEY"+"-----";
  const pemBody="MIIE"+"Q".repeat(96);
  const openai="sk-"+"proj-"+"D".repeat(24);
  mkdirSync(join(target,"certs"));
  writeFileSync(join(target,"multi.txt"),[aws,gcp,jwt,url,pemHeader,pemBody,openai].join("\n")+"\n");
  writeFileSync(join(target,"certs","server.pem"),pemHeader+"\n"+pemBody+"\n");
  const r=cli("audit",target,"--json");
  assert.equal(r.status,2);
  assertNoLeak(r,[aws,gcp,jwt,password,pemBody,openai]);
  const report=JSON.parse(r.stdout);
  const check=report.checks.find(c=>c.name==="security.secret_scan");
  assert.equal(check.status,"FAIL");
  for(const rule of ["secret.aws-access-key","secret.gcp-api-key","secret.jwt","secret.private-key","secret.openai-token","secret.url-credential"]){
    assert.match(check.detail,new RegExp(rule.replace(/\./g,"\\.")));
  }
  assert.match(check.detail,/multi\.txt:1/);
  assert.match(check.detail,/certs\/server\.pem:1/);
  assert.doesNotMatch(check.detail,new RegExp(aws));
  assert.doesNotMatch(check.detail,new RegExp(password));
}));

test("long and repeated hits report counts only, never a prefix",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const one=fakeToken("ghp_");
  const two="ghp_"+"Z".repeat(90);
  writeFileSync(join(target,"secrets.txt"),one+"\nkeep\n"+two+"\n");
  const r=cli("audit",target);
  assert.equal(r.status,2);
  assertNoLeak(r,[one,two]);
  assert.match(r.stdout,/secrets\.txt:1/);
  assert.match(r.stdout,/secrets\.txt:3/);
  assert.match(r.stdout,/secret\.github-token=2/);
  assert.match(r.stdout,/2 finding\(s\)/);
}));

test("multiple files are counted and each path is relative",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const a=fakeToken("ghp_");
  const b="AKIA"+"QRSTUVWXYZABCDEF";
  mkdirSync(join(target,"nested"));
  writeFileSync(join(target,"nested","a.js"),"const token = \""+a+"\";\n");
  writeFileSync(join(target,"b.yaml"),"aws: "+b+"\n");
  const r=cli("audit",target,"--json");
  assert.equal(r.status,2);
  assertNoLeak(r,[a,b]);
  const report=JSON.parse(r.stdout);
  const check=report.checks.find(c=>c.name==="security.secret_scan");
  assert.match(check.detail,/nested\/a\.js:1/);
  assert.match(check.detail,/b\.yaml:1/);
  assert.match(check.detail,/2 file\(s\)/);
}));

test("agent configuration files are scanned",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const secret=fakeToken("ghp_");
  mkdirSync(join(target,".claude"));
  writeFileSync(join(target,".claude","settings.json"),"{\"api_key\":\""+secret+"\"}\n");
  const r=cli("audit",target,"--json");
  assert.equal(r.status,2);
  assertNoLeak(r,[secret]);
  const check=JSON.parse(r.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(check.status,"FAIL");
  assert.match(check.detail,/\.claude\/settings\.json:1/);
}));

test("nested agent worktree state is excluded",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const secret=fakeToken("ghp_");
  mkdirSync(join(target,".claude","worktrees","wt"),{recursive:true});
  writeFileSync(join(target,".claude","worktrees","wt","config.js"),"const token = \""+secret+"\";\n");
  const r=cli("audit",target,"--json");
  assert.equal(r.status,0,r.stderr);
  assertNoLeak(r,[secret]);
  assert.equal(JSON.parse(r.stdout).checks.find(c=>c.name==="security.secret_scan").status,"PASS");
}));

test("fixture placeholders do not trigger a false positive",()=>withTemp(dir=>{
  const target=makeProject(dir);
  writeFileSync(join(target,"placeholder.js"),"const api_key = \"${API_KEY}\";\nconst token = \"short\";\nconst password = \"changeme\";\n");
  writeFileSync(join(target,".env.example"),"API_KEY=${API_KEY}\nPASSWORD=changeme\n");
  const r=cli("audit",target,"--json");
  assert.equal(r.status,0,r.stderr);
  assert.equal(JSON.parse(r.stdout).checks.find(c=>c.name==="security.secret_scan").status,"PASS");
}));

test("CRLF input reports the correct line and a forward-slash path",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const secret=fakeToken("ghp_");
  mkdirSync(join(target,"nested"));
  writeFileSync(join(target,"nested","config.js"),"first\r\nsecond\r\nconst token = \""+secret+"\";\r\n");
  const r=cli("audit",target,"--json");
  assert.equal(r.status,2);
  assertNoLeak(r,[secret]);
  const check=JSON.parse(r.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.match(check.detail,/nested\/config\.js:3/);
}));

test("a project exception cannot waive the security gate",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const secret=fakeToken("ghp_");
  writeFileSync(join(target,"config.js"),"const token = \""+secret+"\";\n");
  addException(target,"  - id: EX-SEC\n    rule: security.secret_scan\n    scope: /\n    reason: synthetic fixture\n    until: 2999-01-01\n");
  const r=cli("audit",target,"--json");
  assert.equal(r.status,2);
  assertNoLeak(r,[secret]);
  const report=JSON.parse(r.stdout);
  assert.equal(report.checks.find(c=>c.name==="security.secret_scan").status,"FAIL");
  assert.equal(report.checks.find(c=>c.name==="security.secret_scan_exception").status,"FAIL");
  assert.notEqual(report.checks.find(c=>c.name==="security.secret_scan").status,"NOT_APPLICABLE");
  assert.equal(JSON.stringify(report).includes("synthetic fixture"),false,"exception reason was echoed");
}));

test("an expired security exception still fails closed",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const secret=fakeToken("ghp_");
  writeFileSync(join(target,"config.js"),"const token = \""+secret+"\";\n");
  addException(target,"  - id: EX-OLD\n    rule: security.secret_scan\n    scope: config.js\n    until: 2000-01-01\n");
  const r=cli("audit",target);
  assert.equal(r.status,2);
  assertNoLeak(r,[secret]);
  assert.match(r.stdout,/FAIL\s+security\.secret_scan\b/);
  assert.match(r.stdout,/FAIL\s+exception\.EX-OLD\b/);
}));

test("ordinary non-security exceptions still apply",()=>withTemp(dir=>{
  const target=makeProject(dir);
  rmSync(join(target,"AGENTS.md"));
  addException(target,"  - id: EX-AGENTS\n    rule: governance.agents\n    scope: /\n    until: 2999-01-01\n");
  const r=cli("audit",target,"--json");
  assert.equal(r.status,0,r.stderr);
  const report=JSON.parse(r.stdout);
  assert.equal(report.checks.find(c=>c.name==="agents.md").status,"NOT_APPLICABLE");
  assert.equal(report.checks.some(c=>c.status==="FAIL"),false);
}));

test("init refuses a symlinked target and a symlinked generated path",()=>withTemp(dir=>{
  const real=join(dir,"real-target");
  mkdirSync(real);
  const targetLink=join(dir,"linked-target");
  symlinkSync(real,targetLink,process.platform==="win32"?"junction":"dir");
  const viaTarget=cli("init",targetLink,"--profile","saas","--tier","B");
  assert.equal(viaTarget.status,2);
  assert.match(viaTarget.stderr,/symlink/i);
  assert.equal(readdirSync(real).length,0);

  const target=join(dir,"target");
  mkdirSync(target);
  const outside=join(dir,"outside");
  mkdirSync(outside);
  symlinkSync(outside,join(target,"docs"),process.platform==="win32"?"junction":"dir");
  const viaChild=cli("init",target,"--profile","saas","--tier","B");
  assert.equal(viaChild.status,2);
  assert.match(viaChild.stderr,/symlink/i);
  assert.equal(readdirSync(outside).length,0);
}));

test("standalone security gate passes a clean project and fails a planted secret without printing it",()=>withTemp(dir=>{
  const clean=makeProject(dir);
  const ok=gate(clean);
  assert.equal(ok.status,0,ok.stderr);
  assert.match(ok.stdout,/SECURITY GATE PASS/);

  const dirty=join(dir,"dirty");
  mkdirSync(dirty);
  const secret=fakeToken("ghp_");
  writeFileSync(join(dirty,"README.md"),"# Dirty\n");
  writeFileSync(join(dirty,"config.js"),"const token = \""+secret+"\";\n");
  const bad=gate(dirty);
  assert.equal(bad.status,2);
  assertNoLeak(bad,[secret]);
  assert.match(bad.stdout+bad.stderr,/security\.secret_scan: FAIL/);
  assert.doesNotMatch(bad.stdout+bad.stderr,/NOT_APPLICABLE/);
}));

test("empty placeholders in .env.example do not false-positive while real values still fail",()=>withTemp(dir=>{
  const target=makeProject(dir);
  writeFileSync(join(target,".env.example"),[
    "VIKUNJA_PASSWORD=",
    "VIKUNJA_PROJECT_ID=",
    "FEISHU_APP_SECRET=",
    "FEISHU_DOMAIN=feishu",
    "MINIMAX_CN_API_KEY=",
    "DAILY_OS_ACTORS=owner",
    "VIKUNJA_TOKEN=",
    "DAILY_OS_EXIT_AFTER_SENT=0",
    "EMPTY_DOUBLE_QUOTES=\"\"",
    "EMPTY_SINGLE_QUOTES=''",
    "SPACE_ONLY_TOKEN=   ",
    "COMMENTED_PWD=   # some_long_comment_identifier_12345"
  ].join("\n")+"\n");
  const ok=cli("audit",target,"--json");
  assert.equal(ok.status,0,ok.stdout+ok.stderr);
  assert.equal(JSON.parse(ok.stdout).checks.find(c=>c.name==="security.secret_scan").status,"PASS");

  const realSecret="Real"+"SecretValue"+"987654321";
  writeFileSync(join(target,".env.example"),"VIKUNJA_PASSWORD="+realSecret+"\n");
  const bad=cli("audit",target,"--json");
  assert.equal(bad.status,2);
  assertNoLeak(bad,[realSecret]);
  const scan=JSON.parse(bad.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(scan.status,"FAIL");
  assert.match(scan.detail,/\.env\.example:1 \[secret\.generic-assignment\]/);
}));

test("gitignored untracked runtime files are excluded but secrets committed to git still fail",()=>withTemp(dir=>{
  const repo=join(dir,"git-repo");
  mkdirSync(join(repo,"tests"),{recursive:true});
  mkdirSync(join(repo,".github","workflows"),{recursive:true});
  mkdirSync(join(repo,"data","secrets"),{recursive:true});
  const git=(...args)=>spawnSync("git",args,{cwd:repo,encoding:"utf8"});
  assert.equal(git("init","-q").status,0);
  git("config","user.email","test@example.invalid");
  git("config","user.name","Test");
  writeFileSync(join(repo,"README.md"),"# Fixture\n");
  writeFileSync(join(repo,"AGENTS.md"),"# Agents\n");
  writeFileSync(join(repo,"CLAUDE.md"),"# Claude\n");
  writeFileSync(join(repo,".gitignore"),".env\ndata/\n");
  writeFileSync(join(repo,".env.example"),"API_TOKEN=\n");
  writeFileSync(join(repo,"tests","smoke.test.mjs"),"import test from 'node:test';\n");
  writeFileSync(join(repo,".github","workflows","ci.yml"),"name: ci\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ok\n");
  writeFileSync(join(repo,"ENGINEERING_PROFILE.yaml"),"project:\n  name: fixture\n  tier: B\n  profiles: []\nexceptions: []\n");
  assert.equal(git("add",".").status,0);
  assert.equal(git("commit","-qm","init").status,0);

  const localToken=fakeToken("ghp_");
  writeFileSync(join(repo,".env"),"API_TOKEN="+localToken+"\n");
  writeFileSync(join(repo,"data","secrets","runtime.txt"),localToken+"\n");
  const clean=cli("audit",repo,"--json");
  assert.equal(clean.status,0,clean.stdout+clean.stderr);
  const cleanScan=JSON.parse(clean.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(cleanScan.status,"PASS");
  assert.match(cleanScan.detail,/gitignored untracked excluded/);

  // Accidentally force-adding an ignored .env into Git must still be caught.
  assert.equal(git("add","-f",".env").status,0);
  assert.equal(git("commit","-qm","accidental env commit").status,0);
  const leaked=cli("audit",repo,"--json");
  assert.equal(leaked.status,2);
  assertNoLeak(leaked,[localToken]);
  const leakedScan=JSON.parse(leaked.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(leakedScan.status,"FAIL");
  assert.match(leakedScan.detail,/\.env:1/);
}));

function makeGitFixture(dir,name="git-fixture"){
  const repo=join(dir,name);
  mkdirSync(join(repo,"tests"),{recursive:true});
  mkdirSync(join(repo,".github","workflows"),{recursive:true});
  const git=(...args)=>spawnSync("git",args,{cwd:repo,encoding:"utf8"});
  assert.equal(git("init","-q").status,0);
  git("config","user.email","test@example.invalid");
  git("config","user.name","Test");
  writeFileSync(join(repo,"README.md"),"# Fixture\n");
  writeFileSync(join(repo,"AGENTS.md"),"# Agents\n");
  writeFileSync(join(repo,"CLAUDE.md"),"# Claude\n");
  writeFileSync(join(repo,".gitignore"),".env\n");
  writeFileSync(join(repo,".env.example"),"APP_MODE=local\n");
  writeFileSync(join(repo,"tests","smoke.test.mjs"),"import test from 'node:test';\n");
  writeFileSync(join(repo,".github","workflows","ci.yml"),"name: ci\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ok\n");
  writeFileSync(join(repo,"ENGINEERING_PROFILE.yaml"),"project:\n  name: fixture\n  tier: B\n  profiles: []\nexceptions: []\n");
  assert.equal(git("add",".").status,0);
  assert.equal(git("commit","-qm","init").status,0);
  return {repo,git};
}

test("tracked secrets in build/dist fail security scan while untracked build/dist remain excluded",()=>withTemp(dir=>{
  const {repo,git}=makeGitFixture(dir,"tracked-ignored-dirs");
  const untrackedToken=fakeToken("ghp_");
  mkdirSync(join(repo,"build"),{recursive:true});
  mkdirSync(join(repo,"dist"),{recursive:true});
  writeFileSync(join(repo,"build","untracked.js"),"const t=\""+untrackedToken+"\";\n");
  writeFileSync(join(repo,"dist","untracked.js"),"const t=\""+untrackedToken+"\";\n");
  const clean=cli("audit",repo,"--json");
  assert.equal(clean.status,0,clean.stdout+clean.stderr);
  assert.equal(JSON.parse(clean.stdout).checks.find(c=>c.name==="security.secret_scan").status,"PASS");

  const committedToken="ghp_"+"TrackedBuildSecret1234567890";
  writeFileSync(join(repo,"build","committed.js"),"const t=\""+committedToken+"\";\n");
  writeFileSync(join(repo,"dist","committed.js"),"const t=\""+committedToken+"\";\n");
  assert.equal(git("add","-f","build/committed.js","dist/committed.js").status,0);
  assert.equal(git("commit","-qm","commit build and dist").status,0);
  const bad=cli("audit",repo,"--json");
  assert.equal(bad.status,2);
  assertNoLeak(bad,[committedToken]);
  const scan=JSON.parse(bad.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(scan.status,"FAIL");
  assert.match(scan.detail,/build\/committed\.js:1/);
  assert.match(scan.detail,/dist\/committed\.js:1/);
}));

test("oversized candidate files downgrade security scan from PASS to UNKNOWN and fail security gate",()=>withTemp(dir=>{
  const {repo,git}=makeGitFixture(dir,"oversized");
  writeFileSync(join(repo,"big.json"),"{\"pad\":\""+"a".repeat(2*1024*1024+128)+"\"}\n");
  assert.equal(git("add","big.json").status,0);
  assert.equal(git("commit","-qm","add oversized json").status,0);
  const res=cli("audit",repo,"--json");
  assert.equal(res.status,1,res.stdout+res.stderr);
  const scan=JSON.parse(res.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(scan.status,"UNKNOWN");
  assert.match(scan.detail,/bounded scan:/);
  assert.match(scan.detail,/skipped 1 oversized file\(s\)/);
  assert.match(scan.detail,/unscanned content not verified/);

  const g=gate(repo);
  assert.equal(g.status,2);
  assert.doesNotMatch(g.stdout,/SECURITY GATE PASS/);
  assert.match(g.stderr,/security\.secret_scan: UNKNOWN/);
}));

test("staged secrets in git index fail even when working tree file is cleaned or deleted",()=>withTemp(dir=>{
  const {repo,git}=makeGitFixture(dir,"staged-secrets");
  const stagedToken=fakeToken("ghp_");
  const deletedToken="ghp_"+"StagedDeletedSecret1234567890";
  writeFileSync(join(repo,"staged.js"),"const t=\""+stagedToken+"\";\n");
  assert.equal(git("add","staged.js").status,0);
  writeFileSync(join(repo,"staged.js"),"const t=\"\";\n");

  writeFileSync(join(repo,"staged-deleted.js"),"const t=\""+deletedToken+"\";\n");
  assert.equal(git("add","staged-deleted.js").status,0);
  rmSync(join(repo,"staged-deleted.js"));

  const res=cli("audit",repo,"--json");
  assert.equal(res.status,2);
  assertNoLeak(res,[stagedToken,deletedToken]);
  const scan=JSON.parse(res.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(scan.status,"FAIL");
  assert.match(scan.detail,/staged\.js \(staged\):1/);
  assert.match(scan.detail,/staged-deleted\.js \(staged\):1/);
}));

test("doctor env-drift reports only variable names and never leaks secret values",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const secretA="SecretValueOne1234567890";
  const secretB="SecretValueTwo1234567890";
  writeFileSync(join(target,".env.example"),"MISSING_API_KEY="+secretA+"\nPRESENT_KEY=placeholder\n");
  writeFileSync(join(target,".env"),"PRESENT_KEY="+secretB+"\n");
  const doc=cli("doctor",target);
  assert.equal(doc.status,1);
  assertNoLeak(doc,[secretA,secretB]);
  assert.match(doc.stdout,/env-drift/);
  assert.match(doc.stdout,/MISSING_API_KEY/);
}));

test("synthetic-fixture marker is accepted only in test/doc paths and never hides planted test negatives or prod secrets",()=>withTemp(dir=>{
  const target=makeProject(dir);
  const openai="sk-"+"live-"+"AbCdEf1234567890Secret";
  const planted="sk-"+"proj-"+"X".repeat(24);
  const pemHeader="-----BEGIN "+"RSA PRIVATE KEY"+"-----";

  // Annotated synthetic fixture in tests/ passes and reports transparent count.
  writeFileSync(join(target,"tests","fixture_test.py"),"api_key = \""+openai+"\"  # xander-ignore: synthetic-fixture\n");
  const ok=cli("audit",target,"--json");
  assert.equal(ok.status,0,ok.stdout+ok.stderr);
  const okScan=JSON.parse(ok.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(okScan.status,"PASS");
  assert.match(okScan.detail,/1 annotated synthetic fixture line\(s\) in test\/doc paths/);

  // Unannotated planted synthetic secret-like negative in tests/ MUST still trigger FAIL.
  writeFileSync(join(target,"tests","planted_test.py"),"api_key = \""+planted+"\"\n");
  const plantedRes=cli("audit",target,"--json");
  assert.equal(plantedRes.status,2);
  assertNoLeak(plantedRes,[planted]);
  const plantedScan=JSON.parse(plantedRes.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(plantedScan.status,"FAIL");
  assert.match(plantedScan.detail,/tests\/planted_test\.py:1/);
  rmSync(join(target,"tests","planted_test.py"));

  // Private keys are never suppressed even in tests/ with the synthetic marker.
  writeFileSync(join(target,"tests","key_test.py"),"k = \""+pemHeader+"\"  # xander-ignore: synthetic-fixture\n");
  assert.equal(cli("audit",target,"--json").status,2);
  rmSync(join(target,"tests","key_test.py"));

  // Production/runtime paths MUST ignore the marker and fail closed.
  mkdirSync(join(target,"src"),{recursive:true});
  writeFileSync(join(target,"src","config.js"),"const api_key = \""+openai+"\"; // xander-ignore: synthetic-fixture\n");
  const prodRes=cli("audit",target,"--json");
  assert.equal(prodRes.status,2);
  assertNoLeak(prodRes,[openai]);
  const prodScan=JSON.parse(prodRes.stdout).checks.find(c=>c.name==="security.secret_scan");
  assert.equal(prodScan.status,"FAIL");
  assert.match(prodScan.detail,/src\/config\.js:1/);
  rmSync(join(target,"src","config.js"));

  // .env* and config/key paths MUST ignore the synthetic marker even inside tests/ or docs/ or .test. filenames.
  mkdirSync(join(target,"docs"),{recursive:true});
  for(const [rel,label] of [
    [join("tests",".env"),"tests/.env"],
    [join("docs","prod.env"),"docs/prod.env"],
    [".env.test.local",".env.test.local"],
    [join("tests","settings.ini"),"tests/settings.ini"],
    [join("tests","secret.key"),"tests/secret.key"],
    [join("tests",".npmrc"),"tests/.npmrc"]
  ]){
    const fp=join(target,rel);
    writeFileSync(fp,"API_KEY="+planted+" # xander-ignore: synthetic-fixture\n");
    const envRes=cli("audit",target,"--json");
    assert.equal(envRes.status,2,label+" must still fail");
    assertNoLeak(envRes,[planted]);
    const envScan=JSON.parse(envRes.stdout).checks.find(c=>c.name==="security.secret_scan");
    assert.equal(envScan.status,"FAIL",label);
    assert.ok(envScan.detail.includes(label+":1"),envScan.detail);
    rmSync(fp);
  }
}));
