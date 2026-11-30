// Open Source First selection and install plans. No filesystem, no network.
// Execution state is never promoted here; callers record receipts separately.

export const OBSERVED_AT = "2026-11-30";

export const PINS = Object.freeze({
  skillsCli: Object.freeze({
    repo: "vercel-labs/skills",
    tag: "v1.9.1",
    commit: "e7fd0e9e52f029fe87729d8185cb8caf7049f678",
    npm: "skills@1.9.1",
    license: "MIT",
    lockfile: "skills-lock.json"
  }),
  aiHero: Object.freeze({
    repo: "mattpocock/skills",
    commit: "255351f0a1d3a3a1b6fcf87200c1110f5e8c5777",
    license: "MIT",
    docs: "https://www.aihero.dev/skills",
    plugin: "mattpocock-skills@claude-plugins-official",
    pluginAutoUpdates: true
  }),
  specKit: Object.freeze({
    repo: "github/spec-kit",
    tag: "v1.4.5",
    commit: "6ba8beefff8d6408cadd62038e92d459093e33a8",
    package: "specify-cli==1.4.5",
    license: "MIT"
  })
});

export const WORKFLOWS = Object.freeze(["direct", "ai-hero", "spec-kit", "specialist"]);

export const AGENTS = Object.freeze({
  "claude-code": Object.freeze({
    skillsCli: "claude-code",
    specKit: "claude",
    skillDir: ".claude/skills"
  }),
  codex: Object.freeze({
    skillsCli: "codex",
    specKit: "codex",
    skillDir: ".agents/skills"
  })
});

// Named by mattpocock/skills README at the pinned commit. The install itself
// uses --skill * so the official non-plugin install is the whole repo.
export const AI_HERO_WORKFLOW_SKILLS = Object.freeze([
  "setup-matt-pocock-skills",
  "grill-with-docs",
  "to-spec",
  "to-tickets",
  "implement",
  "implement-spec",
  "tdd",
  "code-review",
  "diagnosing-bugs",
  "wayfinder"
]);

const SPECIALIST_TOOLS = Object.freeze({
  security: Object.freeze({ id: "gitleaks", status: "CANDIDATE", note: "Not pinned. Do not install a monitoring cluster or a second requirements workflow." }),
  performance: Object.freeze({ id: "k6", status: "CANDIDATE", note: "Use the project's existing load tool when it has one. k6 is not installed by this command." }),
  incident: Object.freeze({ id: "project-logs", status: "CANDIDATE", note: "Use the project's existing logs. Do not install a monitoring cluster." }),
  release: Object.freeze({ id: "project-ci", status: "CANDIDATE", note: "Reuse existing CI. A local process check is not a production release." }),
  migration: Object.freeze({ id: "project-migration", status: "CANDIDATE", note: "Reuse the project's migration tool." })
});

const TEXT_RULES = Object.freeze([
  { task: "documentation", re: /文档|readme|documentation/i },
  { task: "bug", re: /\bbug\b|缺陷|修复/i },
  { task: "security", re: /安全扫描|gitleaks|漏洞/i },
  { task: "performance", re: /性能|压测|\bk6\b/i },
  { task: "incident", re: /事故|incident|故障/i },
  { task: "release", re: /部署|发布|deploy|release/i },
  { task: "migration", re: /迁移|migration/i },
  { task: "dependency-update", re: /依赖升级|dependency update|renovate/i },
  { task: "refactor", re: /重构|refactor/i },
  { task: "architecture", re: /架构|architecture/i },
  { task: "feature", re: /功能|feature/i },
  { task: "idea", re: /新产品|从零做|新项目/i }
]);

const TASKS = new Set([
  "idea", "feature", "bug", "refactor", "architecture", "investigation",
  "performance", "security", "documentation", "migration", "dependency-update",
  "release", "incident"
]);

function contextOf(input) {
  return {
    mode: input.mode ?? null,
    type: input.type ?? null,
    scope: input.scope ?? null,
    risk: input.risk ?? null,
    traceability: input.traceability === true,
    newProduct: input.newProduct === true,
    text: typeof input.text === "string" ? input.text : null
  };
}

export function inferTask(text) {
  const hits = [];
  for (const rule of TEXT_RULES) if (rule.re.test(text)) hits.push(rule.task);
  const matches = [...new Set(hits)];
  if (matches.length !== 1) {
    return { task: null, matches, status: "BLOCKED", reason: matches.length ? "text matches more than one task; pass --task" : "text matched no task; pass --task" };
  }
  return { task: matches[0], matches, status: "CANDIDATE", reason: "keyword heuristic; pass --task to confirm" };
}

function blocked(reason, extra = {}) {
  return {
    workflow: null,
    status: "BLOCKED",
    reason,
    override: false,
    confidence: "explicit",
    task: extra.task ?? null,
    context: extra.context ?? null,
    ignoredForSelection: ["type", "tier", "personal-vs-enterprise"],
    specialist: null,
    alternatives: [],
    doNotInstall: commonDoNotInstall(null)
  };
}

function commonDoNotInstall(workflow) {
  const never = ["kubernetes", "helm", "coolify", "opentofu", "bundled-skill-kit"];
  if (workflow !== "ai-hero") never.push("mattpocock/skills", "claude-plugin:mattpocock-skills");
  if (workflow !== "spec-kit") never.push("specify-cli");
  if (workflow === "ai-hero") never.push("claude-plugin:mattpocock-skills");
  return never;
}

function choose(task, input) {
  const large = input.scope === "large";
  const traced = input.traceability === true || input.newProduct === true || large;
  if (["security", "performance", "incident", "release"].includes(task)) return "specialist";
  if (task === "migration") return traced ? "spec-kit" : "specialist";
  if (task === "documentation" || task === "dependency-update") return large && task === "dependency-update" ? "ai-hero" : "direct";
  if (task === "bug") {
    if (input.risk === "high" || input.scope === "large" || input.scope === "feature") return "ai-hero";
    return "direct";
  }
  if (task === "investigation") return input.scope === "small" ? "direct" : "ai-hero";
  if (task === "refactor") return traced ? "spec-kit" : "ai-hero";
  if (task === "architecture" || task === "feature" || task === "idea") return traced ? "spec-kit" : "ai-hero";
  return null;
}

export function recommend(input = {}) {
  const context = contextOf(input);
  if (input.workflow) {
    if (!WORKFLOWS.includes(input.workflow)) return blocked("Unknown workflow: " + input.workflow, { context });
    return finish(input.workflow, "user override", { ...input, task: input.task ?? null, context, override: true, confidence: "override" });
  }
  let task = input.task ?? null;
  let confidence = "explicit";
  let reasonPrefix = "";
  if (!task) {
    if (!input.text || !String(input.text).trim()) return blocked("recommend requires --task or --text", { context });
    const inferred = inferTask(String(input.text));
    if (inferred.status === "BLOCKED") return blocked(inferred.reason, { task: null, context });
    task = inferred.task;
    confidence = "keyword";
    reasonPrefix = inferred.reason + "; ";
  }
  if (!TASKS.has(task)) return blocked("Unknown task: " + task, { task, context });
  const workflow = choose(task, input);
  if (!workflow) return blocked("No workflow for task: " + task, { task, context });
  return finish(workflow, reasonPrefix + reasonFor(workflow, task, input), { ...input, task, context, override: false, confidence });
}

function reasonFor(workflow, task, input) {
  if (workflow === "direct") return task + " is a bounded change; use the project's existing tools and do not install a framework";
  if (workflow === "specialist") return task + " uses a domain tool, not a second requirements workflow";
  if (workflow === "spec-kit") {
    const why = input.newProduct ? "new product" : input.traceability ? "traceability requested" : "large scope";
    return why + " selects Spec Kit as the only requirements source";
  }
  return task + " selects the AI Hero engineering workflow; type and tier are not selection inputs";
}

function finish(workflow, reason, input) {
  const specialist = workflow === "specialist" ? (SPECIALIST_TOOLS[input.task] ?? { id: "unspecified", status: "CANDIDATE", note: "No pinned specialist installer." }) : null;
  return {
    workflow,
    status: "CANDIDATE",
    reason,
    override: input.override === true,
    confidence: input.confidence,
    task: input.task,
    context: input.context,
    ignoredForSelection: ["type", "tier", "personal-vs-enterprise"],
    specialist,
    alternatives: alternativesFor(workflow),
    doNotInstall: commonDoNotInstall(workflow)
  };
}

function alternativesFor(workflow) {
  if (workflow === "direct") return ["ai-hero if the change stops being a bounded bug, config, or doc edit"];
  if (workflow === "ai-hero") return ["spec-kit if the work is a new product, a large multi-module change, or needs one traceable spec/plan/tasks chain", "direct if it collapses to a one-line fix"];
  if (workflow === "spec-kit") return ["ai-hero for one feature that does not need a second requirements system"];
  return ["do not also run AI Hero or Spec Kit requirements/tasks for the same task"];
}

export function specifyScript(platform = "linux") {
  if (platform === "win32") return "ps";
  if (platform === "linux" || platform === "darwin") return "sh";
  throw new Error("Unsupported platform for Spec Kit scripts: " + platform);
}

export function installSteps(workflow, agent, platform = "linux", options = {}) {
  const mapped = AGENTS[agent];
  if (!mapped) throw new Error("Unsupported agent: " + agent);
  if (workflow === "direct" || workflow === "specialist") return [];
  if (workflow === "ai-hero") {
    const argv = ["npx", "--yes", PINS.skillsCli.npm, "add", PINS.aiHero.repo + "@" + PINS.aiHero.commit, "--skill", "*", "-a", mapped.skillsCli, "-y"];
    if (platform === "win32") argv.push("--copy");
    return [Object.freeze({ id: "skills-add", cwd: "target", argv: Object.freeze(argv) })];
  }
  if (workflow === "spec-kit") {
    const argv = ["uvx", "--from", PINS.specKit.package, "specify", "init", "--here", "--integration", mapped.specKit, "--non-interactive", "--script", specifyScript(platform)];
    if (options.existingWorktree) argv.push("--force");
    return [Object.freeze({ id: options.existingWorktree ? "specify-init-existing" : "specify-init", cwd: "target", argv: Object.freeze(argv) })];
  }
  throw new Error("Unknown workflow: " + workflow);
}

export function checkSteps() {
  return [Object.freeze({
    id: "skills-check",
    cwd: "target",
    argv: Object.freeze(["npx", "--yes", PINS.skillsCli.npm, "check"])
  })];
}

export function restoreSteps(agent) {
  const mapped = AGENTS[agent];
  if (!mapped) throw new Error("Unsupported agent: " + agent);
  return [Object.freeze({
    id: "skills-restore",
    cwd: "target",
    argv: Object.freeze(["npx", "--yes", PINS.skillsCli.npm, "install", "--frozen-lockfile", "-a", mapped.skillsCli])
  })];
}

function assertPinned(plan) {
  const argv = (plan.steps || []).flatMap(step => step.argv || []);
  const joined = argv.join("\n");
  if (/@latest\b|(^|\n)latest(\n|$)/i.test(joined)) throw new Error("install plan contains an unpinned latest reference");
  if (argv.includes("--force") && !plan.existingWorktree) throw new Error("Spec Kit --force requires an explicit existing-worktree plan");
  if (JSON.stringify(plan).includes("@latest")) throw new Error("install plan contains an unpinned latest reference");
  return plan;
}

export function buildInstallPlan(recommendation, options = {}) {
  if (!recommendation || recommendation.status !== "CANDIDATE" || !recommendation.workflow) {
    throw new Error("buildInstallPlan requires a CANDIDATE recommendation");
  }
  const agent = options.agent ?? "claude-code";
  if (!AGENTS[agent]) throw new Error("Unsupported agent: " + agent + ". Supported: " + Object.keys(AGENTS).join(", "));
  const platform = options.platform ?? "linux";
  const target = options.target ?? ".";
  if (typeof target !== "string" || !target.trim() || target.includes("\0")) throw new Error("invalid target");
  const existingWorktree = options.existingWorktree === true;
  const steps = installSteps(recommendation.workflow, agent, platform, { existingWorktree });
  const plan = {
    kind: "UPSTREAM_INSTALL_PLAN",
    status: "CANDIDATE",
    runtime: "NOT_RUN",
    workflow: recommendation.workflow,
    reason: recommendation.reason,
    override: recommendation.override,
    agent,
    skillDir: AGENTS[agent].skillDir,
    target,
    scope: "project",
    globalInstall: false,
    network: steps.length ? "ON_APPLY_ONLY" : "NONE",
    steps,
    doNotInstall: recommendation.doNotInstall,
    alternatives: recommendation.alternatives,
    specialist: recommendation.specialist,
    limits: limitsFor(recommendation.workflow, platform, options.existingWorktree === true),
    existingWorktree: options.existingWorktree === true,
    authoritativeWorkflow: recommendation.workflow,
    reproducibility: "PINNED",
    pins: {
      skillsCli: PINS.skillsCli.npm,
      skillsCliCommit: PINS.skillsCli.commit,
      aiHero: PINS.aiHero.repo + "@" + PINS.aiHero.commit,
      specKit: PINS.specKit.package,
      specKitCommit: PINS.specKit.commit,
      observedAt: OBSERVED_AT
    }
  };
  return assertPinned(plan);
}

function limitsFor(workflow, platform, existingWorktree = false) {
  const limits = [
    "File presence is not AGENT_LOADED and not WORKFLOW_VERIFIED.",
    "The public site cannot install anything.",
    "One task has one authoritative workflow. Other installed skills are not a second requirements system."
  ];
  if (workflow === "ai-hero") {
    limits.push("The official Claude plugin auto-updates. This plan uses the skills CLI copy instead, and refuses to install both.");
    limits.push("skills update would move the pinned commit. This command does not run update.");
    if (platform === "win32") limits.push("Windows install passes --copy because agent skill symlinks are not assumed to be available.");
  }
  if (workflow === "spec-kit") limits.push(existingWorktree ? "specify init --force is used only for a clean git worktree with explicit review. It is not the default." : "A non-empty target is refused unless --existing-worktree is set on a clean git worktree.");
  if (workflow === "specialist") limits.push("Use the task's existing specialist tool; no generic framework installer is offered.");
  if (workflow === "direct") limits.push("Direct installs no framework.");
  return limits;
}

export function lockEntries(lock) {
  if (!lock || typeof lock !== "object" || !lock.skills || typeof lock.skills !== "object" || Array.isArray(lock.skills)) return [];
  return Object.entries(lock.skills).map(([name, entry]) => ({
    name,
    source: entry && entry.source ? String(entry.source) : "",
    commit: entry && entry.commit ? String(entry.commit) : null,
    computedHash: entry && entry.computedHash ? String(entry.computedHash) : null
  }));
}

export function reviewInstall(plan, snapshot, options = {}) {
  assertPinned(plan);
  if (snapshot.insideWorkbench && !options.allowWorkbench) {
    return refuse("BLOCKED", "target is inside the Workbench repository; install into a project directory");
  }
  if (snapshot.isSymlink) return refuse("BLOCKED", "target is a symlink");
  if (!snapshot.exists) return refuse("BLOCKED", "target directory does not exist");
  if (plan.workflow === "direct") {
    return { ok: true, status: "NOT_RUN", runSteps: [], note: "direct workflow installs nothing" };
  }
  if (plan.workflow === "specialist") {
    return { ok: true, status: "CANDIDATE", runSteps: [], note: "specialist tools are selected per task; no generic workflow install is performed" };
  }
  if (plan.workflow === "ai-hero" && snapshot.specKitAnyIntegration && !options.allowOtherWorkflow) {
    const current = snapshot.specKitInstallSettings?.integration;
    if (current && current === AGENTS[plan.agent]?.specKit) {
      return refuse("BLOCKED", "Spec Kit is installed; select it as the authoritative workflow for this task or explicitly override");
    }
  }
  if (plan.workflow === "spec-kit") {
    const installSettings = snapshot.specKitInstallSettings;
    const installedForTarget = installSettings && installSettings.integration === AGENTS[plan.agent]?.specKit && installSettings.version === PINS.specKit.tag;
    if (installedForTarget) return refuse("BLOCKED", "Spec Kit is already initialized for the selected agent");
    if (snapshot.specKitAnyIntegration && !options.existingWorktree) {
      return refuse("BLOCKED", "a different Spec Kit integration is already present; use a separate worktree for another agent");
    }
    if (!snapshot.empty) {
      if (!options.existingWorktree) {
        return refuse("BLOCKED", "non-empty target needs --existing-worktree on a clean Git worktree; --force is not the default");
      }
      return { ok: true, status: "CANDIDATE", runSteps: plan.steps, note: "existing worktree merge requested; installation performs its own clean-worktree check" };
    }
    return { ok: true, status: "CANDIDATE", runSteps: plan.steps, note: "ready to init" };
  }
  if (snapshot.pluginCheck === "PRESENT") {
    return refuse("BLOCKED", "official Claude plugin mattpocock-skills is already installed; refusing a second copy");
  }
  if (snapshot.pluginCheck !== "ABSENT" && !options.confirmNoPlugin) {
    return refuse("BLOCKED", "could not confirm the official Claude plugin is absent; pass --confirm-no-plugin only after checking");
  }
  if (snapshot.unmanagedSkillDirs && snapshot.unmanagedSkillDirs.length) {
    return refuse("BLOCKED", "target already has skill directories that are not in skills-lock.json: " + snapshot.unmanagedSkillDirs.join(", "));
  }
  if (snapshot.hasAiHeroLock) {
    if (!snapshot.aiHeroCommitMatches) return refuse("BLOCKED", "skills-lock.json records a different mattpocock/skills commit; refusing to move it");
    if (snapshot.lockIntegrity === "PASS") return { ok: true, status: "FILES_VERIFIED", runSteps: [], note: "official skills check and content hashes already pass; not installing again" };
    return refuse("BLOCKED", "skills-lock.json matches the pin but official integrity check has not passed");
  }
  return { ok: true, status: "CANDIDATE", runSteps: plan.steps, note: "ready to install" };
}

function refuse(status, note) {
  return { ok: false, status, runSteps: [], note };
}
