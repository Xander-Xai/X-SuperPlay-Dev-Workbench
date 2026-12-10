// Open Source First selection and install plans. No filesystem, no network.
// Execution state is never promoted here; callers record receipts separately.
import { brownfieldGuidance, BROWNFIELD_TASKS } from "./brownfield.mjs";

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

// The official Spec Kit integration file records "1.4.5" while the pinned tag is
// "v1.4.5"; compare them without the leading v.
export function sameVersion(a, b) {
  return String(a ?? "").replace(/^v/i, "") === String(b ?? "").replace(/^v/i, "");
}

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

export const OSS_AGENT_IDS = Object.freeze(Object.keys(AGENTS));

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

// The official non-plugin install selects every skill in the pinned repo, and
// the official lock records the content hash of each one. Verification must
// cover that whole set, not whatever subset a lock file happens to contain.
export const AI_HERO_LOCKED_SKILLS = Object.freeze({
  "ask-matt": "7ff2383b40fe9d8f3e753d267d964fb2b44d120a948fd2a57c3b26ddfc318370",
  "chief-of-staff": "a429ec90dfd59d2fc00d1d6ebae34a315068856b5b4b64a9e2f6a1c9c86e7e0f",
  "claude-handoff": "e903af941877ac195671a1eff550ba42266f5f5a4028ebeae4cd1fec82b88dd4",
  "code-review": "ce86b40a3d1648a0018b712f0c70704e6c2316b2a9b9e915ab116916a31273dc",
  "codebase-design": "d40f025dc1b0f2020663260f38f2bcb8d6ed3523afb11e5fda624b01238677e8",
  "diagnosing-bugs": "87c78ae966e591f9ceb177789cc5cc9de69277cd26679ffd36ca5300f430d513",
  "domain-modeling": "7d4453f798d7785c945972abe0871493caf884fa3ee82725cc71e783de6176ea",
  "git-guardrails-claude-code": "7aa92e9d469c6cd0b24ed8accb2e4be681c44c1524d71604c06b4055b7b56482",
  "grill-me": "ab1acb9fbd9eaee03da254abb8a8de228d1e7a07475fe959da4a5eefa34ea4b9",
  "grill-with-docs": "02e258f41d210f9b2e7cce9faf62b3c59e8fcebe5d2736369c3cd07d471324f8",
  "grilling": "485451958784497cd4c4dbea13cb5bbb579da58fac0d0e45f3bcb310fab68ac7",
  "handoff": "f60a2c3688379b7a306b3a7b8dd4120eab39da44c74fa2cb62d6424935f04aa7",
  "implement": "560465496ad0669329993bfdd0604e5c93b5c2446309a76f486040010b063908",
  "implement-spec": "c3474ef320861d793e8b30d41fbdd2cb0ceaa1081bb5c81b7f26c455eb776573",
  "improve-codebase-architecture": "f0820b18426a7d9a6c823a890988ba0ac70bf0fd596d30d7ef07c88558728c23",
  "loop-me": "5dac8f9919f3e1a528a4f1f00db07c81c3e6092e706376d81c697d16422ab163",
  "migrate-to-shoehorn": "a63549df6d5b5c6595029f8c504ccf31a12f01312f03db70da4b45cb10ba5ca8",
  "pr": "a66195583d0f9323004cdd4da169f93449071f29023671f3e31a916e740f6861",
  "prototype": "1e3ba2202a5b77b8aa50bc4447432331d6e42590e53ec0935689662cfed199ca",
  "research": "7662666af51f8b1672ed7d88360d4b82656da21bb7b11c49e956eeb3036b85d5",
  "retro": "e260aefb7b75b3548a3ee9883afbf8808e521f2e86feec92399617894f83b7c2",
  "scaffold-exercises": "019bbcc250992c776244aa1c818aed4015364f65bb9d1dbfd3bef9bae196b065",
  "setup-matt-pocock-skills": "9659e7025d4cf1c0a0b40ddff32ed4b8debb87a4b20d7a52ff89c506a638df69",
  "setup-pre-commit": "98523a8db5977c41a095834df8697123bb845ff6ddbb9500733b161f11441a37",
  "setup-ts-deep-modules": "8a3136caaea8fa439521917a624496769eba40cf8c59f62b4113a0dc916288a3",
  "software-factory": "2b1ea5b8cd7d5c122f1503c71326a231791908d4f0aa107f1cec57bb6255e118",
  "tdd": "e3e0f78ff1c2d52ffefa0378baa1e80e129d359288cf9a56f4e59afcd2aac86c",
  "teach": "31bb3eed09dd2787e290e933def99fbf7d65044a29119c224af47c01404ab228",
  "to-questionnaire": "0bcb2b31a45a3d176daa07c16d6532ee7819b802de081090c3fa856702767b13",
  "to-spec": "eb934b5eda9523c7853a2741544bd4721ee1bea471f5a04f8397827f67bdbdda",
  "to-tickets": "47fd8213fdeb06518742443d9acee53deeded22572a88d8528dfca523234503b",
  "triage": "4342a07c9ebe0696713ec93a883c46e56503a587a34d824fabab5ca61e3bdfbb",
  "wait-what": "70c9bf9f5a84b6849760f9492f569d5aa12307a0310323fde5f583144730c26c",
  "wayfinder": "bd82983c105881f6cb0c15e5d029c0d5fca756939b69eebe94e49003069a276f",
  "wizard": "806f7f7461824054ffaf3344e1e56e5e8a42344e22bdf8d22c6a8117eb9b1c38",
  "writing-beats": "5af3ce4383f995c76a4780b3d3029af8e9c69aa1a44d57a6c8bc13a820836b8a",
  "writing-for-agents": "e79a2476b2417b228922453478d9505a6b9af19f3a412e560728ce62ed3555ca",
  "writing-fragments": "00d286876c139f3f764e5021923f632c785dba1eb2fd7afdd9f44854a12772d2",
  "writing-shape": "7e06f4ca8a96c83b5b9a540c0279e998ba449e74586c77d44f9b8183c1bd8ef8"
});

const SPECIALIST_TOOLS = Object.freeze({
  security: Object.freeze({ id: "gitleaks", status: "CANDIDATE", note: "Not pinned. Do not install a monitoring cluster or a second requirements workflow.", install: "Install gitleaks from its official release or package manager; reuse an existing scanner first." }),
  performance: Object.freeze({ id: "k6", status: "CANDIDATE", note: "Use the project's existing load tool when it has one. k6 is not installed by this command.", install: "Install k6 from the official k6 documentation only when no existing load tool is present." }),
  incident: Object.freeze({ id: "project-logs", status: "CANDIDATE", note: "Use the project's existing logs. Do not install a monitoring cluster.", install: "No install: use the project's existing logs and runbooks." }),
  release: Object.freeze({ id: "project-ci", status: "CANDIDATE", note: "Reuse existing CI. A local process check is not a production release.", install: "No install: reuse existing CI." }),
  migration: Object.freeze({ id: "project-migration", status: "CANDIDATE", note: "Reuse the project's migration tool.", install: "No install: reuse the project's migration tool." }),
  container: Object.freeze({ id: "docker-compose", status: "CANDIDATE", note: "Reuse the project's existing docker compose file and runtime. Nothing is installed.", install: "If Compose is missing, install Docker Engine or Docker Desktop from the official Docker documentation; the Workbench does not install it." }),
  "web-test": Object.freeze({ id: "playwright", status: "CANDIDATE", note: "Reuse the project's existing browser/e2e runner (for example Playwright). Nothing is installed.", install: "If no browser runner exists, use the official Playwright setup: npm init playwright@latest." }),
  eval: Object.freeze({ id: "project-eval", status: "CANDIDATE", note: "Reuse the project's existing eval script and dataset. Nothing is installed.", install: "No install: reuse the project's existing eval framework and dataset." })
});

const TEXT_RULES = Object.freeze([
  { task: "documentation", re: /文档|readme|documentation/i },
  { task: "bug", re: /\bbug\b|缺陷|修复/i },
  { task: "security", re: /安全扫描|gitleaks|漏洞/i },
  { task: "performance", re: /性能|压测|\bk6\b/i },
  { task: "incident", re: /事故|incident|故障/i },
  { task: "container", re: /docker|compose|容器/i },
  { task: "web-test", re: /web\s*测试|浏览器测试|playwright|\be2e\b|端到端/i },
  { task: "eval", re: /\beval\b|评测|评估集/i },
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
  "release", "incident", "container", "web-test", "eval"
]);

export const OSS_TASKS = Object.freeze([...TASKS]);

function contextOf(input) {
  return {
    mode: input.mode ?? null,
    type: input.type ?? null,
    scope: input.scope ?? null,
    risk: input.risk ?? null,
    language: input.language ?? null,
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
  const never = ["kubernetes", "helm", "coolify", "opentofu"];
  if (workflow !== "ai-hero") never.push("mattpocock/skills", "claude-plugin:mattpocock-skills");
  if (workflow !== "spec-kit") never.push("specify-cli");
  if (workflow === "ai-hero") never.push("claude-plugin:mattpocock-skills");
  return never;
}

function choose(task, input) {
  const large = input.scope === "large";
  const traced = input.traceability === true || input.newProduct === true || large;
  if (["security", "performance", "incident", "release", "container", "web-test", "eval"].includes(task)) return "specialist";
  if (task === "migration") return traced ? "spec-kit" : "specialist";
  if (task === "documentation" || task === "dependency-update") return large && task === "dependency-update" ? "ai-hero" : "direct";
  if (task === "bug") {
    if (input.risk === "high" || input.scope === "large" || input.scope === "feature") return "ai-hero";
    return "direct";
  }
  if (task === "investigation") {
    if (traced || input.risk === "high") return "ai-hero";
    if (input.scope === "feature" && input.risk === "medium") return "ai-hero";
    return "direct";
  }
  // Small, bounded, behavior-clear refactors stay direct only when risk is
  // explicitly low. Medium/unknown/high risk goes to AI Hero; a small diff never
  // lowers verification.
  if (task === "refactor") {
    if (traced) return "spec-kit";
    if (input.scope === "small" && input.risk === "low") return "direct";
    return "ai-hero";
  }
  if (task === "architecture" || task === "feature" || task === "idea") return traced ? "spec-kit" : "ai-hero";
  return null;
}

export function recommend(input = {}) {
  const context = contextOf(input);
  if (input.workflow) {
    if (!WORKFLOWS.includes(input.workflow)) return blocked("Unknown workflow: " + input.workflow, { context });
    const task = input.task ?? null;
    const ruleWorkflow = task && TASKS.has(task) ? choose(task, input) : null;
    const sameAsRules = !!ruleWorkflow && ruleWorkflow === input.workflow;
    // Recovery continues the project's existing approved workflow across
    // sessions instead of silently re-selecting a different one.
    if (input.recovered === true) {
      const why = sameAsRules
        ? "recovered: continuing the project's existing workflow " + input.workflow + "; it still matches the rules"
        : "recovered: continuing the project's existing workflow " + input.workflow +
          (ruleWorkflow ? "; rules alone would select " + ruleWorkflow + " — keep it unless explicitly overridden" : "");
      return finish(input.workflow, why, { ...input, task, context, override: false, confidence: "recovered", recovered: true });
    }
    // A pinned workflow that the rules would also choose is a confirmation of
    // the same decision, not a user override. Only a real divergence is an override.
    if (sameAsRules) {
      return finish(input.workflow, "pinned: " + reasonFor(input.workflow, task, input), { ...input, task, context, override: false, confidence: "pinned" });
    }
    const why = ruleWorkflow
      ? "user override: requested " + input.workflow + " for " + task + "; rules would select " + ruleWorkflow
      : "user override: requested " + input.workflow + " for " + (task ?? "an unspecified task");
    return finish(input.workflow, why, { ...input, task, context, override: true, confidence: "override" });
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

// Serialize the exact selection the site showed into one install command.
// Carrying task + scope + risk + the resolved workflow means recommend, plan
// and install re-derive the same workflow instead of guessing from --task alone.
export function upstreamInstallCommand(recommendation, agent = "claude-code", target = "<dir>") {
  if (!recommendation || recommendation.status !== "CANDIDATE") return "";
  if (recommendation.workflow === "direct" || recommendation.workflow === "specialist") return "";
  if (!Object.hasOwn(AGENTS, agent)) return "";
  const context = recommendation.context ?? {};
  const parts = ["xander", "upstream", "install"];
  if (recommendation.task) parts.push("--task", recommendation.task);
  if (context.scope) parts.push("--scope", context.scope);
  if (context.risk) parts.push("--risk", context.risk);
  if (context.language) parts.push("--language", context.language);
  parts.push("--workflow", recommendation.workflow);
  parts.push("--target", target, "--agent", agent, "--apply", "--confirm-reviewed");
  return parts.join(" ");
}

function finish(workflow, reason, input) {
  const specialist = workflow === "specialist" ? (SPECIALIST_TOOLS[input.task] ?? { id: "unspecified", status: "CANDIDATE", note: "No pinned specialist installer." }) : null;
  const context = input.context ?? {};
  const brownfield = BROWNFIELD_TASKS.includes(input.task)
    ? brownfieldGuidance({
        task: input.task,
        scope: context.scope ?? null,
        risk: context.risk ?? null,
        traceability: context.traceability === true,
        language: input.language ?? context.language ?? null,
        workflow
      })
    : null;
  return {
    workflow,
    status: "CANDIDATE",
    reason,
    override: input.override === true,
    confidence: input.confidence,
    recovered: input.recovered === true,
    existingWorkflow: input.existingWorkflow ?? null,
    task: input.task,
    context: input.context,
    ignoredForSelection: ["type", "tier", "personal-vs-enterprise"],
    specialist,
    brownfield,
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
  if (JSON.stringify({ steps: plan.steps, pins: plan.pins }).includes("@latest")) throw new Error("install plan contains an unpinned latest reference");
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
    const integrationName = AGENTS[plan.agent]?.specKit;
    const integrations = Array.isArray(installSettings?.installed_integrations) ? installSettings.installed_integrations : [];
    const installedForTarget = installSettings &&
      (integrations.includes(integrationName) || installSettings.integration === integrationName) &&
      sameVersion(installSettings.version, PINS.specKit.tag);
    if (installedForTarget) return refuse("BLOCKED", "Spec Kit is already initialized for the selected agent");
    if (snapshot.specKitAnyIntegration && !options.existingWorktree) {
      return refuse("BLOCKED", "a different Spec Kit integration is already present; use a separate worktree for another agent");
    }
    if (!snapshot.empty) {
      const existingWorktree = options.existingWorktree ?? plan.existingWorktree === true;
      if (!existingWorktree) {
        return refuse("BLOCKED", "non-empty target needs --existing-worktree on a clean Git worktree; --force is not the default");
      }
      return { ok: true, status: "CANDIDATE", runSteps: plan.steps, note: "existing worktree merge requested; installation performs its own clean-worktree check" };
    }
    return { ok: true, status: "CANDIDATE", runSteps: plan.steps, note: "ready to init" };
  }
  if (plan.agent === "claude-code" && snapshot.pluginCheck === "PRESENT") {
    return refuse("BLOCKED", "official Claude plugin mattpocock-skills is already installed; refusing a second copy");
  }
  if (plan.agent === "claude-code" && snapshot.pluginCheck !== "ABSENT" && !options.confirmNoPlugin) {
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

// Restoring is the inverse of installing: the lock must exist and match the
// pin, while the installed files are expected to be missing. The normal
// install review cannot express that, so recovery has its own boundary.
export function reviewRestore(plan, snapshot, options = {}) {
  assertPinned(plan);
  if (plan.workflow !== "ai-hero") return refuse("BLOCKED", "restore only applies to the pinned AI Hero lock");
  if (snapshot.insideWorkbench && !options.allowWorkbench) {
    return refuse("BLOCKED", "target is inside the Workbench repository; restore into a project directory");
  }
  if (snapshot.isSymlink) return refuse("BLOCKED", "target is a symlink");
  if (!snapshot.exists) return refuse("BLOCKED", "target directory does not exist");
  if (snapshot.lockInvalid) return refuse("BLOCKED", "skills-lock.json is unreadable; fix or remove it before restoring");
  if (!snapshot.hasAiHeroLock) return refuse("BLOCKED", "no pinned skills-lock.json to restore");
  if (!snapshot.aiHeroCommitMatches) return refuse("BLOCKED", "lock commit does not match the Workbench pin; refusing to restore a different revision");
  if (snapshot.unmanagedSkillDirs && snapshot.unmanagedSkillDirs.length) {
    return refuse("BLOCKED", "target already has skill directories that are not in skills-lock.json: " + snapshot.unmanagedSkillDirs.join(", "));
  }
  if (snapshot.modifiedSkills && snapshot.modifiedSkills.length && !options.confirmOverwriteModified) {
    return refuse("BLOCKED", "restore would overwrite locally modified skill files: " + snapshot.modifiedSkills.join(", ") + "; inspect them first, then pass --confirm-overwrite-modified");
  }
  if (snapshot.lockIntegrity === "PASS") {
    return { ok: true, status: "FILES_VERIFIED", runSteps: [], note: "every locked skill already matches the pinned hash; nothing to restore" };
  }
  return { ok: true, status: "CANDIDATE", runSteps: plan.steps, note: "lock matches the pin and files are missing or changed; ready to restore with --frozen-lockfile" };
}
