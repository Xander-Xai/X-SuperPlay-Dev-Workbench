import {readFile,stat} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {resolve,dirname} from "node:path";
import {validateCatalog} from "../src/engine.mjs";
import {PROFILES,TASKS,STAGES} from "../src/catalog.mjs";
import {renderRouteDocs} from "./render-route-docs.mjs";
const base=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const failures=validateCatalog();
const html=await readFile(resolve(base,"index.html"),"utf-8");
const essential=[
  "route-grid","project-name","project-description","project-agent","project-stack","project-task",
  "addon-list","stage-list","stage-inspector","init-command","download-md","download-json",
  "oss-text","oss-task","oss-scope","oss-risk","oss-language","oss-recommend","oss-result","oss-command","copy-oss",
  "baseline-file","baseline-state","workflow-tabs","workflow-body",
  "methodology-entry","methodology-overview","methodology-sources","methodology-design","methodology-skills","methodology-pilot",
  "native-start",
  "playbook-tabs","playbook-body",
  "evidence-body","build-marker"
];
for(const id of essential) if(!html.includes('id="'+id+'"'))failures.push("missing DOM id "+id);
const required=[
  "styles.css","src/catalog.mjs","src/routing.mjs","src/engine.mjs","src/app.mjs",
  "src/baseline.mjs","src/handoff.mjs",
  "src/evidence.mjs","src/identity.mjs","src/evidence-identity.mjs",
  "src/playbooks.mjs","src/git-workflow.mjs","src/maturity.mjs","src/delivery.mjs",
  "src/collaboration.mjs","src/route-packs.mjs","src/oss-first.mjs","src/brownfield.mjs",
  "src/agent-contract.mjs",
  "src/harness-guard.mjs","src/evidence-hardening.mjs",
  "bin/xander.mjs","tools/project-probe.mjs","tools/xander.mjs","tools/oss-install.mjs","tools/security-gate.mjs",
  "tools/native-progress.mjs","tools/agent-cli.mjs",
  "tools/guard-cli.mjs","tools/guard-context.mjs","tools/connect-cli.mjs","tools/harness-hook.mjs",
  "tools/harness-common.mjs","tools/harness-doctor.mjs","tools/evidence-audit-cli.mjs","tools/governance-check.mjs",
  "governance/protected-files.json",".github/workflows/governance.yml",
  "docs/requirements/2026-12-11-wb-harness-001.md","docs/requirements/2026-12-12-wb-harness-001-freeze.json",
  "test/harness-guard.test.mjs","test/harness-connect.test.mjs","test/harness-hook.test.mjs",
  "test/evidence-hardening.test.mjs","test/governance-check.test.mjs",
  "tools/render-route-docs.mjs",
  "README.md","LICENSE","SECURITY.md","docs/ARCHITECTURE.md","docs/MIGRATION.md","docs/AGENT_SKILL_LOAD.md",
  "docs/AGENT_ENTRY.md",
  "docs/PLAYBOOKS.md","docs/GIT_WORKFLOW.md","docs/MATURITY.md","docs/METHOD.md",
  "docs/COLLABORATION.md","docs/ROUTE_COMPLIANCE.md",
  "docs/routes/saas.md","docs/routes/enterprise.md","docs/routes/mini-program.md","docs/routes/app.md",
  "docs/DEPLOYMENT.md","docs/CLI_REFERENCE.md","CONTRIBUTING.md",
  "docs/research/2026-11-01-skill-and-flow-audit.md",
  "docs/research/2026-11-30-oss-first.md",
  "docs/research/2026-12-01-catalog-migration.md",
  "docs/research/2026-11-01-ai-native-sdlc-alignment.md",
  "docs/requirements/2026-11-01-v0.4-gap-closure.md",
  "docs/requirements/2026-11-01-v0.5-route-packs.md",
  "docs/research/2026-10-31-ai-native-fullstack-synthesis.md",
  "docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md",
  "docs/methods/BROWNFIELD-ENGINEERING.md",
  "docs/research/2026-12-01-brownfield-capability.md",
  "docs/methods/UPSTREAM-SOURCES.md","docs/methods/PROJECT-PILOT.md",
  "test/oss-first.test.mjs","test/methodology.test.mjs","test/brownfield.test.mjs",
  "test/agent-contract.test.mjs","test/agent-plan.test.mjs",
  "docs/methods/AI-NATIVE-PRODUCT-AGENT-DESIGN.md",
  "docs/methods/SKILL-ENGINEERING-FACTORY.md",
  ".github/pull_request_template.md","migration/eng-os-split-20261031.json",
  "migration/eng-os-semantic-reconciliation-20261031.json",
  "migration/eng-os-post-freeze-increments-20261031.json",
  "docs/history/README.md",
  "docs/history/FINAL_ENGINEERING_MIGRATION_AUDIT.md",
  "docs/history/SECURITY_AND_MIGRATION_INDEPENDENT_ACCEPTANCE.md"];
for(const file of required){
  try{if(!(await stat(resolve(base,file))).isFile())failures.push("missing "+file);}
  catch{failures.push("missing "+file);}
}
for(const [file,expected] of Object.entries(renderRouteDocs())){
  try{
    const actual=(await readFile(resolve(base,file),"utf-8")).replace(/\r\n/g,"\n");
    if(actual!==expected)failures.push("route doc drift "+file+" (run npm run routes:docs)");
  }catch{failures.push("missing "+file);}
}
if(/(github_pat_|ghp_[A-Za-z0-9]{20}|sk-[a-zA-Z0-9]{20})/.test(html))failures.push("potential secret in HTML");
if(/python\s+tools\/xeng\.py/.test(html))failures.push("legacy Python CLI referenced in UI");
if(/tools\/xeng\.mjs|\bnpm run xeng\b/.test(html))failures.push("retired xeng CLI referenced in UI");
if(/--source\s+\.\.\/X-SuperPlay-AI-Engineering-OS/.test(html))failures.push("legacy private source flag referenced in UI");
if(failures.length){console.error(failures.join("\n"));process.exitCode=1;}
else console.log("CHECK PASS: "+STAGES.length+" stages, "+TASKS.length+" tasks, "+PROFILES.length+" profiles, capability map, expected UI");
