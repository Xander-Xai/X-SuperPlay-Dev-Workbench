import test from "node:test";
import assert from "node:assert/strict";
import {TYPES,STAGES,SKILLS,TASKS,PROFILES,OWNER,PROVENANCE,SOURCE,GOVERNANCE,ROUTE_SOPS} from "../src/catalog.mjs";
import {slugify,normalizeConfig,assemble,xengDryRun,xanderDryRun,toMarkdown,toManifest,validateCatalog,clampStageIndex} from "../src/engine.mjs";
import {PLAYBOOKS,playbookById,playbookMarkdown,validatePlaybooks} from "../src/playbooks.mjs";
import {GIT_WORKFLOW,validateGitWorkflow} from "../src/git-workflow.mjs";
import {MATURITY_LEVELS,maturityReport} from "../src/maturity.mjs";

test("catalog contains the preserved routes, stages, tasks, profiles and capability map",()=>{
  assert.equal(Object.keys(TYPES).length,4);
  assert.equal(STAGES.length,11);
  assert.equal(new Set(STAGES.map(s=>s.id)).size,11);
  assert.equal(TASKS.length,13);
  assert.equal(PROFILES.length,17);
  assert.equal(new Set(SKILLS.map(x=>x.id)).size,SKILLS.length);
  assert.ok(SKILLS.every(x=>x.status==="TAXONOMY" && !("bundle" in x) && !("installMethod" in x)));
  assert.deepEqual(validateCatalog(),[]);
});
test("profile overlay metadata is explicit and does not change base routes",()=>{
  const overlays=PROFILES.filter(p=>p.overlay).map(p=>p.id).sort();
  assert.deepEqual(overlays,["agent","ai-application","payments","rag"]);
  assert.equal(PROFILES.filter(p=>!p.overlay).length,13);
  assert.ok(PROFILES.every(p=>typeof p.overlay==="boolean"));
  // A base route must not silently gain an overlay profile.
  assert.deepEqual(assemble({type:"saas"}).profiles,["saas","web","backend"]);
  assert.deepEqual(assemble({type:"mini-program"}).profiles,["mini-program","backend"]);
  // Explicit addons still add the AI profiles exactly once.
  const ai=assemble({type:"saas",addons:["rag","agent"]});
  assert.deepEqual(ai.profiles,["saas","web","backend","ai-application","rag","agent"]);
  assert.ok(PROFILES.find(p=>p.id==="rag").required.tests.length>0);
  assert.ok(PROFILES.find(p=>p.id==="agent").required.tests.length>0);
});
test("governance reference is pinned to the merged contract and is not a runtime dependency",()=>{
  assert.equal(GOVERNANCE.repository,"Xander-Xai/AI-Native-Work-Learning-OS");
  assert.equal(GOVERNANCE.commit,"15beebf955d1f2a515e2791dc8b375806598d36a");
  assert.equal(GOVERNANCE.contract,"ai-native-governance-contract/v1");
  assert.equal(GOVERNANCE.contractPr,57);
  assert.equal(GOVERNANCE.adoption,"PARTIAL");
  assert.equal(GOVERNANCE.status,"REFERENCE_ONLY_NOT_BUNDLED");
  assert.match(GOVERNANCE.contractMergedAt,/^\d{4}-\d{2}-\d{2}T/);
  assert.match(GOVERNANCE.observedHead,/^[0-9a-f]{40}$/);
});
test("every product route resolves its base profiles",()=>{
  assert.deepEqual(assemble({type:"saas"}).profiles,["saas","web","backend"]);
  assert.deepEqual(assemble({type:"enterprise"}).profiles,["enterprise","web","backend"]);
  assert.deepEqual(assemble({type:"mini-program"}).profiles,["mini-program","backend"]);
  assert.deepEqual(assemble({type:"app"}).profiles,["mobile","flutter","backend"]);
});
test("all APP technology stacks compose correctly",()=>{
  assert.deepEqual(assemble({type:"app",stack:"react-native"}).profiles,["mobile","react-native","backend"]);
  assert.deepEqual(assemble({type:"app",stack:"android"}).profiles,["mobile","android","backend"]);
  assert.deepEqual(assemble({type:"app",stack:"ios"}).profiles,["mobile","ios","backend"]);
});
test("mini-program stacks compose correctly",()=>{
  assert.deepEqual(assemble({type:"mini-program",stack:"mini-taro"}).profiles,["mini-program","web","backend"]);
  assert.deepEqual(assemble({type:"mini-program",stack:"mini-cloud"}).profiles,["mini-program"]);
});
test("RAG and Agent add AI application exactly once",()=>{
  const p=assemble({type:"saas",addons:["rag","agent","rag","unknown"]});
  assert.deepEqual(p.profiles,["saas","web","backend","ai-application","rag","agent"]);
  assert.deepEqual(p.config.addons,["rag","agent"]);
});
test("invalid inputs do not create shell injection",()=>{
  const p=assemble({type:"../../x",tier:"Z",agent:"$(boom)",name:"; rm -rf / && hi"});
  assert.equal(p.config.type,"mini-program");
  assert.equal(p.config.tier,"B");
  assert.equal(p.config.agent,"claude-code");
  assert.equal(xanderDryRun,xengDryRun);
  assert.match(xengDryRun(p),/^xander init \.\.\/[a-z0-9-]+ --profile mini-program,backend --tier B --task feature --mode new --dry-run$/);
  assert.ok(!xengDryRun(p).includes("rm -rf"));
});
test("filenames are sanitized",()=>{
  assert.equal(slugify("../x\\bye"),"xbye");
  assert.equal(slugify("!@#$%^&*"),"new-project");
  assert.equal(slugify("我的 SaaS 产品"),"我的-saas-产品");
});
test("manifest separates ownership and does not claim verification or installation",()=>{
  const m=toManifest(assemble({name:"Demo",description:"Business task"}));
  assert.equal(m.status,"GENERATED_NOT_EXECUTED");
  assert.equal(m.ownership.currentEngineeringOwner.repository,OWNER.repository);
  assert.equal(m.ownership.historicalProvenance.commit,PROVENANCE.commit);
  assert.equal(m.ownership.historicalProvenance.status,"HISTORICAL_PROVENANCE");
  assert.ok(m.route.stages.every(s=>s.state==="NOT_RUN"));
  assert.ok(m.skills.every(s=>s.status==="TAXONOMY" && !("installed" in s)));
  assert.equal(m.ownership.historicalProvenance.commit,SOURCE.commit);
  assert.equal(m.commands.workflow,"ai-hero");
  assert.match(m.commands.installWorkflow,/--agent claude-code/);
  assert.equal(toManifest(assemble({task:"bug"})).commands.installWorkflow,null);
  assert.equal(toManifest(assemble({agent:"opencode"})).commands.installWorkflow,null);
});
test("Markdown outputs the task route and safety caveats",()=>{
  const plan=assemble({type:"enterprise",name:"Test",description:"hello\nworld"});
  const md=toMarkdown(plan);
  assert.match(md,/# Test · 开发方案/);
  assert.match(md,/> hello\n> world/);
  assert.equal((md.match(/^### \d{2} /gm)||[]).length,plan.stages.length);
  assert.match(md,/NOT_RUN/);
  assert.match(md,/--dry-run/);
  assert.match(md,/RBAC/);
});
test("task choice changes the route without inventing stages",()=>{
  const bug=assemble({task:"bug"});
  assert.deepEqual(bug.stages.map(s=>s.id),["discovery","implementation","verification","review"]);
  assert.deepEqual(bug.skipped.map(s=>s.id).sort(),["architecture","intake","operation","planning","postmortem","release","specification"].sort());
  const doc=assemble({task:"documentation"});
  assert.deepEqual(doc.stages.map(s=>s.id),["verification","implementation","review"]);
});
test("stage index is clamped to the active route",()=>{
  assert.equal(clampStageIndex(11,0),0);
  assert.equal(clampStageIndex(11,10),10);
  assert.equal(clampStageIndex(11,11),10);
  assert.equal(clampStageIndex(11,-1),0);
  assert.equal(clampStageIndex(4,10),3);
  assert.equal(clampStageIndex(0,3),0);
  assert.equal(clampStageIndex(4,Number.NaN),0);
});
test("input lengths are bounded",()=>{
  const cfg=normalizeConfig({name:"a".repeat(400),description:"b".repeat(5000)});
  assert.equal(cfg.name.length,100);assert.equal(cfg.description.length,2000);
});
test("every product route owns a distinct, complete SOP",()=>{
  assert.equal(Object.keys(ROUTE_SOPS).length,4);
  const cases={
    saas:/租户 B/,
    enterprise:/越权/,
    "mini-program":/非法域名/,
    app:/权限被拒绝/
  };
  for(const [id,sop] of Object.entries(ROUTE_SOPS)){
    assert.equal(sop.id,id);
    assert.ok(sop.prerequisites.length>0);
    assert.ok(sop.platformConstraints.length>0);
    assert.ok(sop.preInstallChecks.length>0);
    assert.ok(sop.gates.length>0);
    assert.ok(sop.failureHandling.length>0);
    assert.ok(sop.rollback.length>0);
    assert.ok(sop.optionalBranches.length>0);
    assert.match(sop.negativeCase,cases[id]);
    assert.match(sop.platformConstraints.join(" "),/.+/);
    for(const key of ["prerequisites","platformConstraints","deliverables","gates","failureHandling","rollback"])
      for(const text of sop[key]) assert.ok(text.trim().length>10,id+"."+key);
  }
  const app=assemble({type:"app",stack:"flutter"});
  assert.equal(app.routeSop.id,"app");
  assert.ok(app.routeSop.platformConstraints.join(" ").includes("签名"));
});
test("route SOPs carry the 2026 platform and compliance gates",()=>{
  const text=id=>JSON.stringify(ROUTE_SOPS[id]);
  assert.match(text("saas"),/OIDC/);
  assert.match(text("saas"),/SCIM/);
  assert.match(text("saas"),/DPA/);
  assert.match(text("enterprise"),/SAML/);
  assert.match(text("enterprise"),/职责分离/);
  assert.match(text("mini-program"),/ICP 备案/);
  assert.match(text("mini-program"),/requirePrivacyAuthorize/);
  assert.match(text("mini-program"),/内容安全/);
  assert.match(text("app"),/API 36/);
  assert.match(text("app"),/Xcode 26/);
  assert.match(text("app"),/Data Safety/);
});

test("capability map is navigation only and carries no installer metadata",()=>{
  for(const skill of SKILLS){
    for(const key of ["id","name","stages","lifecycle_stage","prerequisites","dependencies","status"])
      assert.ok(Object.hasOwn(skill,key),"missing "+key+" for "+skill.id);
    assert.equal(skill.status,"TAXONOMY");
    assert.ok(skill.lifecycle_stage);
    for(const forbidden of ["bundle","installMethod","tests","owner","license","supportedAgents"])
      assert.equal(forbidden in skill,false,skill.id+" still has "+forbidden);
  }
});

test("engineering playbooks exist and bind to real profiles or the brownfield navigation",()=>{
  assert.deepEqual(PLAYBOOKS.map(p=>p.id),["ai-application","rag","agent","brownfield"]);
  for(const p of PLAYBOOKS){
    if(p.taskOriented===true)assert.equal(p.profile,"brownfield",p.id);
    else assert.ok(PROFILES.some(x=>x.id===p.profile),p.id);
    assert.equal(p.status,"ADVISORY_PLAYBOOK_NOT_VERIFIED");
    assert.ok(p.phases.length>=5);
    assert.ok(p.triage.length>=3);
    assert.ok(p.acceptanceExamples.length>=5);
    assert.ok(p.negativeCases.length>=4);
    assert.ok(p.stopConditions.length>=4);
    assert.ok(p.antiClaims.length>=3);
    assert.ok(p.exercises.length>=3);
    assert.ok(playbookById(p.id)===p);
  }
  assert.deepEqual(validatePlaybooks(),[]);
  assert.match(playbookMarkdown(PLAYBOOKS.find(p=>p.id==="ai-application")),/汇报句式/);
  assert.match(playbookMarkdown(PLAYBOOKS.find(p=>p.id==="rag")),/Rerank 决策/);
  assert.match(playbookMarkdown(PLAYBOOKS.find(p=>p.id==="agent")),/状态契约/);
  assert.match(playbookMarkdown(PLAYBOOKS.find(p=>p.id==="brownfield")),/NO_CHANGE_RECOMMENDED/);
});

test("git workflow covers base SHA, worktrees, PR evidence and agent operating notes",()=>{
  assert.deepEqual(validateGitWorkflow(),[]);
  assert.equal(GIT_WORKFLOW.status,"ADVISORY_PROJECT_GUIDANCE");
  const all=JSON.stringify(GIT_WORKFLOW);
  for(const token of ["base SHA","worktree","命令 + 结果","UNKNOWN","Claude Code","Codex","OpenCode","force-push","OPC","组织级","项目级","写者不单独批准"])
    assert.ok(all.toLowerCase().includes(token.toLowerCase()),token);
  assert.ok(GIT_WORKFLOW.governanceBoundary.precedence.length>=3);
  assert.ok(GIT_WORKFLOW.agentRoleSplit.some(x=>x.defaultAgent==="禁止"));
});

test("maturity starts at L0 without controls and never auto-claims L6",()=>{
  assert.equal(MATURITY_LEVELS.length,7);
  const report=maturityReport([], {tier:"B",profiles:["saas"]});
  assert.equal(report.level,"L0");
  assert.equal(report.target,"L2");
  assert.equal(report.target_met,false);
  assert.equal(report.l6.status,"NOT_VERIFIABLE");
  assert.ok(report.missing_controls.some(x=>x.startsWith("L1.reproducible")));
});

test("maturity records a higher met control as out-of-band without inflating the level",()=>{
  const checks=["readme","engineering_profile","config.env_example","tests.present","docs.freshness",
    "security.secret_scan","git.gitignore","ops.rollback","release.changelog","config.env_pairing"]
    .map(name=>({name,status:"PASS"}));
  checks.push({name:"ci.present",status:"FAIL"});
  const report=maturityReport(checks,{tier:"B",profiles:[]});
  assert.equal(report.level,"L1");
  assert.ok(report.out_of_band_controls.includes("L4.production"));
  assert.equal(report.out_of_band_controls.includes("L1.reproducible"),false);
  assert.ok(report.missing_controls.some(x=>x.startsWith("L2.structured")));
});
