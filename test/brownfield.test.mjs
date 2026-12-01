import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CAPABILITIES, CAPABILITY_IDS, CHANGE_CLASSES, TOOLING, TOOL_IDS, LANGUAGES,
  BROWNFIELD_SOP, FITNESS_FUNCTIONS, BROWNFIELD_STATUS, capabilityFor,
  brownfieldGuidance, toolingFor, fitnessFor, normalizeLanguage, validateBrownfield
} from "../src/brownfield.mjs";
import { validateCatalog } from "../src/engine.mjs";
import { recommend } from "../src/oss-first.mjs";
import { PLAYBOOKS, playbookById, playbookMarkdown, validatePlaybooks } from "../src/playbooks.mjs";
import { STAGE_IDS } from "../src/catalog.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cli = (...args) => spawnSync(process.execPath, ["tools/xander.mjs", ...args], { cwd: ROOT, encoding: "utf8" });

test("brownfield catalogue is internally consistent", () => {
  assert.deepEqual(validateBrownfield(), []);
  assert.equal(BROWNFIELD_STATUS, "BROWNFIELD_NAVIGATION_NOT_EXECUTED");
  assert.equal(CAPABILITIES.length, 10);
  assert.equal(new Set(CAPABILITY_IDS).size, 10);
  assert.deepEqual(CHANGE_CLASSES.map(c => c.id), [
    "behavior-preserving", "bug-fix", "security-correction", "feature-change", "config-data-migration", "repo-cleanup"
  ]);
  for (const c of CAPABILITIES) {
    assert.ok(c.upstreamSkills.length > 0, c.id);
    assert.ok(c.stopConditions.length > 0, c.id);
  }
});

test("capability selection distinguishes scope and traceability", () => {
  assert.equal(capabilityFor({ task: "investigation", scope: "small" }), "onboarding");
  assert.equal(capabilityFor({ task: "investigation" }), "reverse-engineering");
  assert.equal(capabilityFor({ task: "architecture" }), "architecture-review");
  assert.equal(capabilityFor({ task: "architecture", scope: "large" }), "architecture-migration");
  assert.equal(capabilityFor({ task: "refactor", scope: "small" }), "refactoring");
  assert.equal(capabilityFor({ task: "refactor", scope: "feature" }), "tech-debt");
  assert.equal(capabilityFor({ task: "refactor", scope: "large" }), "legacy-modernization");
  assert.equal(capabilityFor({ task: "migration" }), "architecture-migration");
  assert.equal(capabilityFor({ task: "bug" }), "characterization-testing");
  assert.equal(capabilityFor({ task: "documentation" }), "repo-cleanup");
  assert.equal(capabilityFor({ task: "feature" }), null);
});

test("recommend attaches one brownfield capability and never downgrades risk", () => {
  const smallLow = recommend({ task: "refactor", scope: "small", risk: "low" });
  assert.equal(smallLow.workflow, "direct");
  assert.equal(smallLow.brownfield.capability.id, "refactoring");
  assert.match(smallLow.brownfield.nativeEntry, /不安装任何 Skill/);

  for (const risk of ["medium", "high", undefined]) {
    const r = recommend({ task: "refactor", scope: "small", risk });
    assert.equal(r.workflow, "ai-hero", String(risk));
    assert.equal(r.brownfield.capability.id, "refactoring");
  }
  assert.ok(recommend({ task: "refactor", scope: "small", risk: "high" }).brownfield.riskNote);

  const feature = recommend({ task: "refactor", scope: "feature" });
  assert.equal(feature.workflow, "ai-hero");
  assert.equal(feature.brownfield.capability.id, "tech-debt");

  const large = recommend({ task: "refactor", scope: "large" });
  assert.equal(large.workflow, "spec-kit");
  assert.equal(large.brownfield.capability.id, "legacy-modernization");

  const audit = recommend({ task: "architecture" });
  assert.equal(audit.workflow, "ai-hero");
  assert.equal(audit.brownfield.capability.id, "architecture-review");
  assert.match(audit.brownfield.nativeEntry, /improve-codebase-architecture/);
  assert.ok(audit.brownfield.readOnlyBoundary);
  assert.match(audit.brownfield.nativeEntry, /只读审计/);
  assert.match(audit.brownfield.installationNote, /不重复安装/);

  const bug = recommend({ task: "bug", risk: "high" });
  assert.equal(bug.workflow, "ai-hero");
  assert.match(bug.brownfield.nativeEntry, /diagnosing-bugs/);

  const migration = recommend({ task: "migration" });
  assert.equal(migration.workflow, "specialist");
  assert.equal(migration.brownfield.capability.id, "architecture-migration");

  assert.equal(recommend({ task: "feature" }).brownfield, null);
});

test("an explicit workflow override states why it differs from the rules", () => {
  const pinned = recommend({ task: "refactor", scope: "small", risk: "low", workflow: "direct" });
  assert.equal(pinned.override, false);
  assert.equal(pinned.confidence, "pinned");
  const override = recommend({ task: "refactor", scope: "feature", workflow: "direct" });
  assert.equal(override.override, true);
  assert.match(override.reason, /user override/);
  assert.match(override.reason, /rules would select ai-hero/);
});

test("guidance carries baseline, change classes and stop conditions", () => {
  const g = brownfieldGuidance({ task: "refactor", scope: "feature", risk: "medium", language: "python", workflow: "ai-hero" });
  assert.equal(g.status, BROWNFIELD_STATUS);
  assert.ok(g.baselineRequirements.some(x => x.includes("base SHA")));
  assert.ok(g.changeClasses.some(c => c.id === "behavior-preserving"));
  assert.ok(g.helperTools.some(t => t.id === "ruff"));
  assert.ok(!g.helperTools.some(t => t.id === "dependency-cruiser"));
  assert.ok(g.fitnessFunctions.some(f => f.tool === "import-linter"));
  assert.ok(g.doNotInstall.some(x => x.includes("不并行启动")));
});

test("tooling catalogue is licensed, adoptable and never pinned to latest", () => {
  assert.equal(new Set(TOOL_IDS).size, TOOLING.length);
  const expected = ["ast-grep", "import-linter", "dependency-cruiser", "archunit", "staticcheck"];
  for (const id of expected) assert.ok(TOOL_IDS.includes(id), id);
  for (const t of TOOLING) {
    assert.ok(["ADOPT", "CANDIDATE", "REJECT"].includes(t.adoption), t.id);
    assert.ok(t.license && t.source.startsWith("https://"), t.id);
    assert.equal(/@latest\b/i.test(JSON.stringify(t)), false, t.id);
  }
  assert.equal(normalizeLanguage("typescript"), "javascript");
  assert.equal(normalizeLanguage("golang"), "go");
  assert.equal(normalizeLanguage("cobol"), null);
  const py = toolingFor("python").map(t => t.id);
  assert.ok(py.includes("ruff") && py.includes("ast-grep"));
  assert.ok(!py.includes("dependency-cruiser"));
  const ts = toolingFor("typescript").map(t => t.id);
  assert.ok(ts.includes("dependency-cruiser"));
});

test("fitness functions exist for the four primary language families", () => {
  for (const lang of ["python", "javascript", "java", "go"])
    assert.ok(fitnessFor(lang).some(f => f.lang === lang), lang);
  assert.ok(FITNESS_FUNCTIONS.some(f => f.lang === "common"));
});

test("the SOP maps onto the 11 canonical stages and covers all of them", () => {
  const covered = new Set();
  for (const step of BROWNFIELD_SOP) {
    for (const stage of step.mapsTo) {
      assert.ok(STAGE_IDS.includes(stage), step.id + " -> " + stage);
      covered.add(stage);
    }
  }
  for (const stage of STAGE_IDS) assert.ok(covered.has(stage), "uncovered stage " + stage);
});

test("the brownfield playbook is advisory and mapped to the 11-stage lifecycle", () => {
  assert.deepEqual(PLAYBOOKS.map(p => p.id), ["ai-application", "rag", "agent", "brownfield"]);
  assert.deepEqual(validatePlaybooks(), []);
  const p = playbookById("brownfield");
  assert.ok(p);
  assert.equal(p.taskOriented, true);
  assert.equal(p.profile, "brownfield");
  assert.equal(p.status, "ADVISORY_PLAYBOOK_NOT_VERIFIED");
  assert.ok(p.phases.length >= 5);
  const md = playbookMarkdown(p);
  assert.match(md, /存量工程治理手册/);
  assert.match(md, /NO_CHANGE_RECOMMENDED/);
  assert.match(md, /ADVISORY_PLAYBOOK_NOT_VERIFIED/);
});

test("CLI and library return the same brownfield decision", () => {
  const cases = [
    ["--task", "architecture"],
    ["--task", "refactor", "--scope", "small", "--risk", "low"],
    ["--task", "bug", "--risk", "high"]
  ];
  for (const args of cases) {
    const lib = recommend(parseArgs(args));
    const r = cli("recommend", ...args, "--json");
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.equal(out.workflow, lib.workflow, args.join(" "));
    assert.equal(out.brownfield.nativeEntry, lib.brownfield.nativeEntry, args.join(" "));
    assert.equal(out.brownfield.readOnlyBoundary, lib.brownfield.readOnlyBoundary, args.join(" "));
  }
});

function parseArgs(args) {
  const input = {};
  for (let i = 0; i < args.length; i += 2) input[args[i].replace(/^--/, "")] = args[i + 1];
  return input;
}

test("CLI brownfield is read-only navigation and filters by language", () => {
  const all = cli("brownfield", "--json");
  assert.equal(all.status, 0, all.stderr);
  const data = JSON.parse(all.stdout);
  assert.equal(data.status, BROWNFIELD_STATUS);
  assert.equal(data.capabilities.length, 10);
  assert.ok(data.tools.length >= 20);

  const py = cli("brownfield", "--lang", "python", "--json");
  assert.equal(py.status, 0, py.stderr);
  const pyData = JSON.parse(py.stdout);
  assert.ok(pyData.tools.every(t => t.lang === "common" || t.lang === "python"));
  assert.ok(pyData.tools.some(t => t.id === "import-linter"));

  const bad = cli("brownfield", "--lang", "cobol");
  assert.equal(bad.status, 2);

  const text = cli("brownfield", "--lang", "go");
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, /Brownfield navigation/);
  assert.match(text.stdout, /installs nothing/);
});

test("validateCatalog integrates validateBrownfield", () => {
  assert.deepEqual(validateCatalog(), []);
  CAPABILITIES[0].tasks.push("nonexistent-task");
  try {
    const errors = validateCatalog();
    assert.ok(errors.some(e => e.includes("nonexistent-task")), "expected validateCatalog to report brownfield error");
  } finally {
    CAPABILITIES[0].tasks.pop();
  }
});

test("CLI playbook prints the brownfield manual", () => {
  const r = cli("playbook", "brownfield");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /存量工程治理手册/);
  assert.match(r.stdout, /ADVISORY_PLAYBOOK_NOT_VERIFIED/);
  assert.match(r.stdout, /停止条件/);
});
