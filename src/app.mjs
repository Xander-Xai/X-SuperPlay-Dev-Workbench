import {
  TYPES, STACKS, AGENTS, ADDONS, STAGES, TASKS, TASK_IDS, PROFILES, TIERS, SKILLS,
  EVIDENCE_STATES, EVIDENCE_LAYERS, RUNTIME, ROUTE_SOPS
} from "./catalog.mjs";
import { assemble, xanderDryRun, toMarkdown, toManifest, clampStageIndex } from "./engine.mjs";
import { normalizeBaseline } from "./baseline.mjs";
import { stageHandoff } from "./handoff.mjs";
import { requiredEvidenceByStage } from "./routing.mjs";
import { recommend, OSS_TASKS, upstreamInstallCommand, AGENTS as OSS_AGENTS } from "./oss-first.mjs";
import {
  CAPABILITIES, CHANGE_CLASSES, BROWNFIELD_SOP, TOOLING, FITNESS_FUNCTIONS,
  TOOL_REJECTIONS, LANGUAGES, BROWNFIELD_BOUNDARY
} from "./brownfield.mjs";
import { normalizeEvidenceReport, evidenceSummary, emptyEvidenceReport, evidenceDisplayState } from "./evidence.mjs";
import { PLAYBOOKS, PLAYBOOK_STATUS } from "./playbooks.mjs";
import { GIT_WORKFLOW } from "./git-workflow.mjs";
import { MATURITY_LEVELS, MATURITY_TARGET } from "./maturity.mjs";
import { COLLABORATION_MODES, HUMAN_GATES } from "./collaboration.mjs";
import { ROUTE_PACKS, stageSkillsFor } from "./route-packs.mjs";

const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const newElement = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};

let kind = "mini-program";
let activeStage = 0;
let activeView = "launcher";
let generatedAt = "";
let toastTimeout;
let localBaseline = null;
let evidenceReport = emptyEvidenceReport();
let evidenceError = "";
let activeWorkflowTab = "stages";
let activePlaybook = PLAYBOOKS[0]?.id ?? "ai-application";

const names = { saas: "SaaS 应用", enterprise: "企业内部系统", "mini-program": "微信预约服务小程序", app: "移动端应用" };
const stackOptions = type => STACKS.filter(s => s.appliesTo.includes(type));

function toast(message) {
  const el = one("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.remove("show"), 3200);
}

function readConfig() {
  return {
    type: kind,
    stack: one("#project-stack").value,
    agent: one("#project-agent").value,
    addons: all("#addon-list input:checked").map(x => x.value),
    name: one("#project-name").value,
    description: one("#project-description").value,
    tier: one("#project-tier").value,
    mode: one("#project-mode").value,
    task: one("#project-task").value,
    scope: one("#oss-scope")?.value || undefined,
    risk: one("#oss-risk")?.value || undefined,
    language: one("#oss-language")?.value || undefined,
    baseline: localBaseline && localBaseline.projectType === kind && one("#project-mode").value === "existing" ? localBaseline : null
  };
}

function plan() {
  const p = assemble(readConfig());
  p.manifest = toManifest(p);
  return p;
}

function download(name, body, mime) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ------------------------------------------------------------ launcher

function renderRoutes() {
  const grid = one("#route-grid");
  grid.replaceChildren();
  for (const [id, item] of Object.entries(TYPES)) {
    const btn = newElement("button", "route-card" + (id === kind ? " selected" : ""));
    btn.type = "button";
    btn.setAttribute("aria-pressed", String(id === kind));
    const top = newElement("span", "route-top");
    top.append(newElement("span", "route-icon", item.icon), newElement("span", "route-selection", id === kind ? "已选择" : "选择"));
    btn.append(top, newElement("strong", "route-title", item.name), newElement("span", "route-subtitle", item.tagline));
    btn.addEventListener("click", () => {
      const oldName = one("#project-name").value;
      if (Object.values(names).includes(oldName)) one("#project-name").value = names[id];
      kind = id;
      activeStage = 0;
      if (localBaseline && localBaseline.projectType !== id) localBaseline = null;
      renderStackSelect();
      render();
    });
    grid.append(btn);
  }
}

function renderStackSelect() {
  const options = stackOptions(kind);
  const select = one("#project-stack");
  select.replaceChildren();
  for (const option of options) {
    const node = document.createElement("option");
    node.value = option.id;
    node.textContent = option.name;
    select.append(node);
  }
  if (options.length) select.value = options[0].id;
  one("#app-stack-field").hidden = options.length === 0;
}

function renderSelects() {
  const taskSelect = one("#project-task");
  taskSelect.replaceChildren();
  for (const task of TASKS) {
    const node = document.createElement("option");
    node.value = task.id;
    node.textContent = task.name + " · " + task.id;
    taskSelect.append(node);
  }
  taskSelect.value = "feature";
  const agentSelect = one("#project-agent");
  agentSelect.replaceChildren();
  for (const agent of AGENTS) {
    const node = document.createElement("option");
    node.value = agent.id;
    node.textContent = agent.name;
    agentSelect.append(node);
  }
  agentSelect.value = "claude-code";
  renderStackSelect();
}

function renderAddons() {
  const root = one("#addon-list");
  root.replaceChildren();
  for (const addon of ADDONS) {
    const label = newElement("label", "addon");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = addon.id;
    if (addon.appliesTo && !addon.appliesTo.includes(kind)) cb.disabled = true;
    const content = newElement("span", "addon-text");
    content.append(newElement("strong", "", addon.name), newElement("small", "", addon.note));
    label.append(cb, content);
    cb.addEventListener("change", render);
    root.append(label);
  }
}

function renderSummary(p) {
  one("#summary-type").textContent = p.type.name + " · " + p.profiles.length + " Profiles";
  one("#summary-acceptance").textContent = p.type.acceptance + " 必须覆盖的负例：" + p.routeSop.negativeCase;
  one("#summary-task").textContent = p.task.name + "（" + p.task.id + "） · " + p.stages.length + " 阶段 · " + p.mode + " · Tier " + p.tier.id;
  const chipRoot = one("#profile-chips");
  chipRoot.replaceChildren();
  p.profiles.forEach(id => chipRoot.append(newElement("span", "chip", id)));
  const list = one("#obligation-list");
  list.replaceChildren();
  const rows = [
    ["产物", p.profileObligations.artifacts],
    ["测试", p.profileObligations.tests],
    ["验证面", p.profileObligations.verification],
    ["安全", p.profileObligations.security]
  ];
  for (const [label, values] of rows) {
    const li = newElement("li");
    li.append(newElement("span", "check-marker", "○"), newElement("span", "", label + "：" + (values.join("；") || "无")));
    list.append(li);
  }
  const baselineState = one("#baseline-state");
  baselineState.classList.remove("error");
  baselineState.textContent = p.config.baseline
    ? "已导入只读基线：" + p.config.baseline.name + " · HEAD " + p.config.baseline.headSha.slice(0, 12) + " · 测试 NOT_RUN"
    : "未导入基线。可本地运行 project-probe.mjs 并选择 JSON；不会上传。";
}

function renderStages(p) {
  activeStage = clampStageIndex(p.stages.length, activeStage);
  const list = one("#stage-list");
  list.replaceChildren();
  p.stages.forEach((stage, i) => {
    const btn = newElement("button", "stage-row" + (i === activeStage ? " active" : ""));
    btn.type = "button";
    btn.setAttribute("aria-pressed", String(i === activeStage));
    btn.append(newElement("span", "stage-n", String(stage.index).padStart(2, "0")));
    const mid = newElement("span", "stage-main");
    mid.append(newElement("strong", "", stage.name), newElement("small", "", stage.en + " · " + stage.focus));
    btn.append(mid, newElement("span", "stage-chevron", stage.role === "optional" ? "◇" : "↗"));
    btn.addEventListener("click", () => {
      activeStage = i;
      const current = plan();
      renderStages(current);
      renderOutput(current);
    });
    list.append(btn);
  });
  if (p.skipped?.length) {
    list.append(newElement("div", "skipped-box", "已按任务裁剪跳过（未视作完成）：" + p.skipped.map(s => s.id).join(", ")));
  }

  const s = p.stages[activeStage];
  const ins = one("#stage-inspector");
  ins.replaceChildren();
  ins.append(newElement("div", "inspector-eyebrow", "STAGE " + String(s.index).padStart(2, "0") + " / " + s.en.toUpperCase() + " / " + s.role.toUpperCase()));
  ins.append(newElement("h3", "", s.name));
  ins.append(newElement("span", "pending-label", "NOT_RUN"));
  ins.append(newElement("p", "inspector-goal", s.focus));
  if (s.optionalReason) ins.append(newElement("p", "install-disclaimer", "可裁剪：" + s.optionalReason));

  for (const field of [
    { title: "阶段目标", value: s.goal },
    { title: "预期交付物", value: s.deliverable },
    { title: "阶段验收 Gate", value: s.gate },
    { title: "所需证据", value: s.evidence.join(", ") }
  ]) {
    const block = newElement("div", "inspector-block");
    block.append(newElement("small", "", field.title), newElement("p", "", field.value));
    ins.append(block);
  }

  const ops = newElement("div", "inspector-block");
  ops.append(newElement("small", "", "Agent 操作"));
  const opList = newElement("ul", "inline-points");
  s.agentOps.forEach(v => opList.append(newElement("li", "", v)));
  ops.append(opList);
  ins.append(ops);

  const skillArea = newElement("div", "inspector-skillarea");
  skillArea.append(newElement("small", "", "本阶段关联候选 Skills"));
  const row = newElement("div", "chips");
  if (!s.skills.length) row.append(newElement("span", "muted", "本阶段不强制调用 Skill"));
  s.skills.forEach(skill => row.append(newElement("span", "chip muted-chip", skill.id)));
  skillArea.append(row);
  ins.append(skillArea);

  const handoffButton = newElement("button", "outline-button stage-handoff", "复制本阶段 Agent 任务交接 ↗");
  handoffButton.type = "button";
  handoffButton.addEventListener("click", async () => {
    const text = stageHandoff(plan(), s.id);
    try {
      await navigator.clipboard.writeText(text);
      toast("已复制本阶段交接。请在真实项目仓库核实并执行。");
    } catch {
      toast("复制失败，请检查剪贴板权限或人工编辑。");
    }
  });
  ins.append(handoffButton);
  ins.append(newElement("div", "inspector-note", "阶段只有在目标项目产生真实测试与验收证据后，才能标为完成。"));
}

const WORKFLOW_DETAIL = {
  direct: {
    native: "直接修改并运行项目已有测试；不安装框架。",
    setup: "无需 setup。",
    unconfirmed: "先把问题复现成失败测试，再修。",
    confirmed: "直接修改并运行现有测试。",
    tracker: "项目自身的 Git、Issue 与 CI。",
    recovery: "用 Git 恢复；没有框架锁。",
    next: "提交小改动并运行现有测试。"
  },
  "ai-hero": {
    native: "/setup-matt-pocock-skills →（需求未定）/grill-with-docs → /to-spec → /to-tickets → /implement（内含 /tdd、/code-review）",
    setup: "首次在目标项目运行 /setup-matt-pocock-skills：选择 Issue Tracker（GitHub / GitLab / 本地 .scratch），写入 triage 标签与 domain docs。",
    unconfirmed: "需求或方案未确认：先 /grill-with-docs（或 /grilling），它持续质询并同时产出 ADR 与 glossary。",
    confirmed: "需求已在会话中确认：/to-spec 只做综合、不再质询；随后 /to-tickets → /implement。",
    tracker: "GitHub / GitLab：issue 在远端（gh / glab）；本地 markdown：.scratch/<feature>/spec.md 与 issues/NN-*.md。xander status 只读本地 .scratch。",
    recovery: "AI Hero 锁恢复：skills-lock.json + 官方 skills install --frozen-lockfile，即 xander upstream restore --target <dir> --agent claude-code --apply --confirm-reviewed；不升级 commit，默认拒绝覆盖本地修改。",
    next: "已安装未配置：先 /setup-matt-pocock-skills；已配置：按 spec 与 tickets 执行。"
  },
  "spec-kit": {
    native: "/speckit-constitution → /speckit-specify →（/speckit-clarify）→ /speckit-plan → /speckit-tasks →（/speckit-analyze、/speckit-checklist）→ /speckit-implement → /speckit-converge",
    setup: "首次在空目录运行 specify init（xander upstream install 会调用）；/speckit-constitution 固化项目原则。",
    unconfirmed: "需求未定：/speckit-specify 先写 spec，再用 /speckit-clarify 做最多 5 个针对性澄清。",
    confirmed: "需求已确认：直接 /speckit-specify → /speckit-plan → /speckit-tasks → /speckit-implement。",
    tracker: "specs/<n>-<feature>/{spec,plan,tasks}.md 与 tasks.md 复选框；xander status 读取这些文件。",
    recovery: "Spec Kit 没有锁恢复：用 Git 恢复项目，或在空的干净目录重新 specify init。xander upstream restore 只适用于 AI Hero。",
    next: "在目标项目运行 /speckit-* 原生命令；用 xander status 读取任务状态。"
  },
  specialist: {
    native: "复用项目已有专项工具（见下）。",
    setup: "无需 setup；先探测工具是否已安装。",
    unconfirmed: "先确认专项工具的输入、数据与阈值。",
    confirmed: "直接用已有工具执行并保留其报告。",
    tracker: "工具自身报告（容器、测试或评测输出）。",
    recovery: "由工具自身或 Git 恢复；工作台不提供通用框架锁。",
    next: "缺失工具时按官方方式按需安装；工作台不安装。"
  }
};

const SPECIALIST_HINT = {
  "docker-compose": "已有 docker compose 时直接使用；缺失时安装 Docker Desktop / Docker Engine（官方）。",
  playwright: "已有 Playwright 或项目浏览器测试时直接使用；缺失时 npm i -D @playwright/test && npx playwright install。",
  "project-eval": "已有 eval 脚本与数据集时直接使用；不新建评测引擎。"
};

function renderOssSelects() {
  const select = one("#oss-task");
  select.replaceChildren();
  const auto = document.createElement("option");
  auto.value = "";
  auto.textContent = "按文本推断";
  select.append(auto);
  for (const task of OSS_TASKS) {
    const node = document.createElement("option");
    node.value = task;
    node.textContent = task;
    select.append(node);
  }
  select.value = one("#project-task")?.value || "feature";
  const lang = one("#oss-language");
  if (!lang) return;
  lang.replaceChildren();
  const anyLang = document.createElement("option");
  anyLang.value = "";
  anyLang.textContent = "未指定技术栈";
  lang.append(anyLang);
  for (const l of LANGUAGES.filter(x => x.id !== "common")) {
    const node = document.createElement("option");
    node.value = l.id;
    node.textContent = l.name;
    lang.append(node);
  }
}

function renderOss() {
  const input = {
    task: one("#oss-task").value || undefined,
    text: one("#oss-text").value.trim() || undefined,
    scope: one("#oss-scope").value || undefined,
    risk: one("#oss-risk").value || undefined,
    mode: one("#project-mode").value || undefined,
    language: one("#oss-language")?.value || undefined
  };
  const result = recommend(input);
  const root = one("#oss-result");
  root.replaceChildren();
  const cmdEl = one("#oss-command");
  const copyBtn = one("#copy-oss");
  if (result.status === "BLOCKED") {
    const banner = newElement("div", "workflow-banner");
    banner.append(newElement("span", "workflow-pill blocked", "BLOCKED · 需澄清任务"));
    root.append(banner, newElement("p", "install-disclaimer", "无法唯一确定主工作流：" + result.reason + "。请明确任务类型，或先做需求澄清；不猜测参数。"));
    cmdEl.textContent = "— 需先明确任务类型后再生成命令 —";
    copyBtn.disabled = true;
    return;
  }
  const detail = WORKFLOW_DETAIL[result.workflow];
  const banner = newElement("div", "workflow-banner");
  banner.append(
    newElement("span", "workflow-pill", "WORKFLOW: " + result.workflow),
    newElement("span", "workflow-conf", "confidence=" + result.confidence + " · task=" + result.task)
  );
  root.append(banner);

  const kv = newElement("div", "oss-kv");
  const addLine = (label, value) => {
    const p = document.createElement("p");
    p.append(newElement("b", "", label + "："), document.createTextNode(value));
    kv.append(p);
  };
  addLine("选型依据", result.reason);
  if (result.specialist) {
    addLine("专项工具", result.specialist.id + " · " + result.specialist.status + "（" + (SPECIALIST_HINT[result.specialist.id] || result.specialist.note) + "）");
  }
  addLine("安装策略", result.workflow === "ai-hero"
    ? "仅 CLI --apply 时安装固定 commit 的全部 39 个 Skill（AI Hero）"
    : result.workflow === "spec-kit"
      ? "仅 CLI --apply 时安装 specify-cli 1.4.5 的所选 Agent integration（Spec Kit）"
      : result.workflow === "direct"
        ? "不安装任何框架，直接复用项目已有测试"
        : "不安装通用框架，按需复用已有专项工具");
  addLine("明确不安装", result.doNotInstall.join(", "));
  root.append(kv);

  const sub = newElement("div", "oss-kv oss-subblock");
  if (result.brownfield) {
    const b = result.brownfield;
    sub.append(newElement("div", "inspector-eyebrow", "BROWNFIELD · " + b.capability.id + " · " + b.capability.nameZh));
    const addSub = (label, value) => {
      const p = document.createElement("p");
      p.append(newElement("b", "", label + "："), document.createTextNode(value));
      sub.append(p);
    };
    addSub("唯一执行路线", b.nativeEntry);
    addSub("上游 Skills", b.capability.upstreamSkills.join(", "));
    if (b.helperTools?.length) addSub("辅助工具", b.helperTools.map(t => t.id).join(", "));
    if (b.riskNote) addSub("风险约束", b.riskNote);
    addSub("停止条件", b.stopConditions.join("；"));
  } else {
    const addSub = (label, value) => {
      const p = document.createElement("p");
      p.append(newElement("b", "", label + "："), document.createTextNode(value));
      sub.append(p);
    };
    addSub("原生入口", detail.native);
    addSub("未确认需求", detail.unconfirmed);
    addSub("已确认需求", detail.confirmed);
    addSub("恢复机制", detail.recovery);
  }
  root.append(sub);

  const agent = one("#project-agent").value || "claude-code";
  const cmd = upstreamInstallCommand(result, agent);
  if (cmd) {
    cmdEl.textContent = cmd;
    copyBtn.disabled = false;
  } else if ((result.workflow === "ai-hero" || result.workflow === "spec-kit") && !Object.hasOwn(OSS_AGENTS, agent)) {
    cmdEl.textContent = "—";
    copyBtn.disabled = true;
    root.append(newElement("p", "install-disclaimer", "提示：当前选择的 " + agent + " 仅支持下方阶段交接文案；官方 pinned 安装器目前支持 claude-code 与 codex。"));
  } else {
    cmdEl.textContent = "无需安装框架（直接执行或使用项目专项工具）";
    copyBtn.disabled = true;
  }
}

function renderOutput(p) {
  one("#init-command").textContent = xanderDryRun(p);
  one("#export-state").textContent = generatedAt
    ? "当前页面展示最新装配预览；上次生成：" + generatedAt
    : "尚未导出。所有结果默认为 NOT_RUN。";
}

function renderHeroFacts() {
  const facts = [
    Object.keys(TYPES).length + " 类交付对象",
    STAGES.length + " 个工程阶段",
    TASKS.length + " 种任务路由",
    PROFILES.length + " 个 Profile",
    SKILLS.length + " 项能力映射",
    PLAYBOOKS.length + " 份工程 Playbook"
  ];
  const root = one("#hero-facts");
  if (!root) return;
  root.replaceChildren();
  facts.forEach((fact, i) => {
    if (i) root.append(newElement("i"));
    root.append(newElement("span", "", fact));
  });
}

function render() {
  const p = plan();
  renderRoutes();
  renderSummary(p);
  renderStages(p);
  renderOutput(p);
}

// ------------------------------------------------------------ workflow explorer

function table(headers, rows) {
  const el = newElement("table", "data-table");
  const thead = document.createElement("thead");
  const tr = document.createElement("tr");
  headers.forEach(h => tr.append(newElement("th", "", h)));
  thead.append(tr);
  const tbody = document.createElement("tbody");
  for (const row of rows) {
    const r = document.createElement("tr");
    for (const cell of row) {
      const td = document.createElement("td");
      if (cell instanceof Node) td.append(cell);
      else td.textContent = cell;
      r.append(td);
    }
    tbody.append(r);
  }
  el.append(thead, tbody);
  return el;
}

function setActiveTabState(tabs, isActive) {
  tabs.forEach(t => {
    const active = isActive(t);
    t.classList.toggle("active", active);
    t.setAttribute("aria-selected", String(active));
    t.setAttribute("tabindex", active ? "0" : "-1");
  });
}

function renderWorkflow() {
  setActiveTabState(all("#workflow-tabs .tab"), t => t.dataset.tab === activeWorkflowTab);
  const body = one("#workflow-body");
  body.replaceChildren();
  if (activeWorkflowTab === "stages") {
    body.append(newElement("p", "muted", "11 个唯一阶段。任务路线选择其中若干阶段；未选择的阶段被明确跳过，不视为完成。"));
    body.append(table(
      ["#", "阶段", "目标", "交付物", "Gate", "证据"],
      STAGES.map((s, i) => [String(i + 1).padStart(2, "0"), s.name + " · " + s.en, s.goal, s.deliverable, s.gate, s.evidence.join(", ")])
    ));
  } else if (activeWorkflowTab === "tasks") {
    body.append(newElement("p", "muted", "13 种任务路由。路线会按任务性质裁剪阶段，并追加必需证据。"));
    body.append(table(
      ["任务", "名称", "阶段数", "阶段序列", "必需证据"],
      TASKS.map(t => [t.id, t.name, String(t.stages.length), t.stages.join(" → "), t.evidence.join(", ")])
    ));
  } else if (activeWorkflowTab === "routes") {
    body.append(newElement("p", "muted", "4 条交付路线的专属 SOP 与路线包。复用 11 阶段生命周期，只补充前置条件、平台限制、负例、Gate 与回退。"));
    body.append(table(
      ["路线", "前置条件", "必须覆盖的负例", "关键 Gate", "平台不可替代", "回退"],
      Object.values(ROUTE_SOPS).map(s => [
        s.name, s.prerequisites.join("；"), s.negativeCase,
        s.gates.join("；"), s.platformConstraints.join("；"), s.rollback.join("；")
      ])
    ));
    body.append(newElement("h3", "workflow-heading", "路线包：开工前检查、11 阶段流程与 Skill"));
    body.append(newElement("p", "muted", "开工前检查是 PREFLIGHT，不是第 12 阶段。阶段 Skill 由 catalog 推导，core 标记表示该路线主用；所有 Skill 仍为 CANDIDATE。"));
    const stageName = id => STAGES.find(s => s.id === id)?.name ?? id;
    for (const pack of Object.values(ROUTE_PACKS)) {
      const sov = ROUTE_SOPS[pack.id];
      body.append(newElement("h3", "workflow-heading", pack.name + " · " + pack.tagline));
      body.append(newElement("h4", "workflow-heading", "开工前检查（PREFLIGHT）"));
      body.append(table(
        ["检查项", "负责人", "证据", "阻塞"],
        pack.readiness.map(r => [r.item, r.owner, r.evidence, r.blocking ? "是" : "否"])
      ));
      body.append(newElement("h4", "workflow-heading", "11 阶段流程"));
      body.append(table(
        ["阶段", "该路线动作", "产物", "退出标准", "本阶段 Skill"],
        pack.stageFlow.map(f => [
          stageName(f.stage),
          f.actions.join("；"),
          f.artifacts.join("；"),
          f.exit.join("；"),
          stageSkillsFor(f.stage).map(id => pack.skillEmphasis.core.includes(id) ? id + "*" : id).join(", ")
        ])
      ));
      body.append(newElement("h4", "workflow-heading", "平台与合规 Gate"));
      body.append(table(
        ["阶段", "Gate", "证据", "不能替代"],
        pack.gatePlan.map(g => [stageName(g.stage), sov.gates[g.gateIndex], g.evidence, g.cannotSubstitute])
      ));
      body.append(newElement("h4", "workflow-heading", "负例与 Skill 侧重"));
      body.append(table(
        ["阶段", "负例", "预期"],
        pack.negativeCases.map(n => [stageName(n.stage), n.scenario, n.expected])
      ));
      body.append(table(
        ["层级", "Skill"],
        [["core", pack.skillEmphasis.core.join(", ")], ["strengthen", pack.skillEmphasis.strengthen.join(", ")], ["reference", pack.skillEmphasis.reference.join(", ")]]
      ));
    }
  } else if (activeWorkflowTab === "profiles") {
    const overlayCount = PROFILES.filter(p => p.overlay).length;
    body.append(newElement("p", "muted", PROFILES.length + " 个 Profile（" + (PROFILES.length - overlayCount) + " 个基础 + " + overlayCount + " 个叠加）。叠加 Profile 只作用于适用项目类型。"));
    body.append(table(
      ["Profile", "适用", "类型", "必需产物", "必需测试"],
      PROFILES.map(p => [p.id, p.appliesWhen, p.overlay ? "OVERLAY" : "BASE", p.required.artifacts.join("；"), p.required.tests.join("；")])
    ));
  } else if (activeWorkflowTab === "git") {
    body.append(newElement("p", "muted", GIT_WORKFLOW.authority));
    const b = GIT_WORKFLOW.governanceBoundary;
    body.append(newElement("h3", "workflow-heading", "治理边界（G-02）"));
    const boundary = newElement("ul", "inline-points");
    [
      "组织级所有者：" + b.owner,
      "组织级范围：" + b.organizationScope,
      "项目级范围：" + b.projectScope,
      "优先级：" + b.precedence.join(" > "),
      "冲突规则：" + b.conflictRule,
      "不复制：" + b.nonCopy
    ].forEach(v => boundary.append(newElement("li", "", v)));
    body.append(boundary);
    for (const [title, key] of [
      ["Base SHA", "baseSha"], ["分支模型", "branches"], ["Worktree 隔离", "worktrees"],
      ["提交粒度", "commits"], ["PR 检查", "pullRequest"], ["Review 完成", "review"],
      ["禁止动作", "prohibitions"], ["合并后清理", "merge"]
    ]) {
      body.append(newElement("h3", "workflow-heading", title));
      const ul = newElement("ul", "inline-points");
      GIT_WORKFLOW[key].forEach(v => ul.append(newElement("li", "", v)));
      body.append(ul);
    }
    body.append(newElement("h3", "workflow-heading", "Agent 默认分工"));
    const roleSplit = newElement("div", "agent-note-list");
    GIT_WORKFLOW.agentRoleSplit.forEach(r => {
      const card = newElement("div", "agent-note");
      card.append(newElement("strong", "", r.task), newElement("span", "", r.defaultAgent), newElement("p", "", r.note));
      roleSplit.append(card);
    });
    body.append(roleSplit);
    body.append(newElement("p", "install-disclaimer", GIT_WORKFLOW.agentSplitRule));
    body.append(newElement("h3", "workflow-heading", "按 Agent 的操作要点"));
    const agentNotes = newElement("div", "agent-note-list");
    GIT_WORKFLOW.agentOperating.forEach(a => {
      const card = newElement("div", "agent-note");
      card.append(newElement("strong", "", a.agent), newElement("p", "", a.notes.join(" ")));
      agentNotes.append(card);
    });
    body.append(agentNotes);
    body.append(newElement("p", "install-disclaimer", "这是建议，不是组织级强制规范；项目本地规则与 CI 门禁优先。生成项目还会收到 docs/git-workflow.md 与 .github/pull_request_template.md。"));
  } else if (activeWorkflowTab === "maturity") {
    body.append(newElement("p", "muted", "L0–L6 是缺口诊断，不是质量分数。xander maturity 复用 audit 的实际检查，L6 不由静态审计宣称。"));
    body.append(table(
      ["Level", "名称", "可审计含义", "Tier 目标"],
      MATURITY_LEVELS.map(l => [l.id, l.name, l.meaning, Object.entries(MATURITY_TARGET).filter(([, v]) => v === l.id).map(([k]) => k).join(", ") || "—"])
    ));
    body.append(newElement("p", "install-disclaimer", "运行：xander maturity <path> [--json]（未全局注册可用 node <workbench>/tools/xander.mjs maturity <path> [--json]）。等级按连续达成计算；missing_controls 才是可执行输出。"));
  } else if (activeWorkflowTab === "collaboration") {
    body.append(newElement("p", "muted", "外部多 Agent 编排注册表已退役；它没有真实 Provider 执行，保留只会和上游工作流混淆。这里只保留协作模式与人工 Gate。"));
    body.append(newElement("h3", "", "协作模式与人工 Gate"));
    body.append(newElement("p", "muted", "协作模型只校验委派契约，不自动创建 worktree、不合并、不发布。写者不得审批自己的变更。"));
    body.append(table(
      ["模式", "ID", "适用", "隔离", "禁止"],
      COLLABORATION_MODES.map(m => [m.name, m.id, m.useWhen, m.isolation, m.forbidden])
    ));
    body.append(table(
      ["人工 Gate", "含义", "规则"],
      HUMAN_GATES.map(g => [g.name, g.id, g.rule])
    ));
  } else if (activeWorkflowTab === "brownfield") {
    body.append(newElement("p", "muted", "存量工程导航：能力分类不是新生命周期，也不是十个强制 Skill；一个任务仍只用一个主工作流。这里不安装、不扫描、不执行。"));
    body.append(newElement("p", "install-disclaimer", BROWNFIELD_BOUNDARY));
    body.append(newElement("h3", "workflow-heading", "能力分类"));
    body.append(newElement("p", "table-hint", "移动端可左右滑动表格查看完整列。"));
    body.append(table(
      ["能力", "中文", "适用任务", "上游 Skills"],
      CAPABILITIES.map(c => [c.id, c.nameZh, c.tasks.join(", "), c.upstreamSkills.join(", ")])
    ));
    body.append(newElement("h3", "workflow-heading", "变更类型（先声明再动手）"));
    body.append(table(
      ["类型", "不能伪装成"],
      CHANGE_CLASSES.map(c => [c.name, c.cannotPretend])
    ));
    body.append(newElement("h3", "workflow-heading", "标准流程（映射到 11 权威阶段）"));
    body.append(newElement("p", "table-hint", "移动端可左右滑动表格查看完整列。"));
    body.append(table(
      ["步骤", "阶段", "问题", "退出证据"],
      BROWNFIELD_SOP.map(s => [s.id + " · " + s.title, s.mapsTo.join(", "), s.question, s.exitEvidence.join("；")])
    ));
    body.append(newElement("h3", "workflow-heading", "按技术栈选择成熟工具（不安装）"));
    body.append(newElement("p", "muted", "工具存在不是已安装，也不是已执行。ADOPT 表示优先复用；CANDIDATE 表示按需；先只读/预览，再授权应用。"));
    body.append(newElement("p", "table-hint", "移动端可左右滑动表格查看完整列。"));
    body.append(table(
      ["工具", "语言", "采用", "许可", "职责", "只读 / 预览", "已知限制"],
      TOOLING.map(t => [t.id, t.lang, t.adoption, t.license, t.role, t.readOnly + " / " + (t.dryRun || "—"), t.limits])
    ));
    body.append(newElement("h3", "workflow-heading", "架构防退化（Fitness Functions）"));
    body.append(newElement("p", "table-hint", "移动端可左右滑动表格查看完整列。"));
    body.append(table(
      ["语言", "工具", "规则", "执行证据", "历史违规"],
      FITNESS_FUNCTIONS.map(f => [f.lang, f.tool, f.rule, f.proof, f.baseline])
    ));
    body.append(newElement("p", "install-disclaimer", "明确不采用：" + TOOL_REJECTIONS.map(r => r.pattern).join("；") + "。"));
  } else {
    body.append(newElement("p", "muted", "Tier 决定 spec / plan / ADR / review / e2e / rollback / evidence 的最低义务。Tier C/D 可裁剪部分阶段，但必须记录理由。"));
    body.append(table(
      ["Tier", "名称", "Spec", "Plan", "ADR", "Review", "E2E", "Rollback", "证据"],
      Object.entries(TIERS).map(([id, t]) => [id, t.name, t.spec, t.plan, t.adr, t.review, t.e2e, t.rollback, t.evidence])
    ));
  }
}

// ------------------------------------------------------------ engineering playbooks

function renderPlaybooks() {
  setActiveTabState(all("#playbook-tabs .tab"), t => t.dataset.playbook === activePlaybook);
  const body = one("#playbook-body");
  body.replaceChildren();
  const p = PLAYBOOKS.find(x => x.id === activePlaybook) ?? PLAYBOOKS[0];
  if (!p) return;
  const listSection = (title, values) => {
    body.append(newElement("h3", "workflow-heading", title));
    const ul = newElement("ul", "inline-points");
    values.forEach(x => ul.append(newElement("li", "", x)));
    body.append(ul);
  };
  body.append(newElement("p", "install-disclaimer",
    "状态：" + PLAYBOOK_STATUS + "。11 阶段与 Profile 义务仍是权威；本手册不新增 Gate，也不提升任何证据状态。"));

  const card = newElement("section", "card playbook-card");
  card.append(newElement("div", "card-title"));
  card.querySelector(".card-title").append(newElement("strong", "", p.name), newElement("span", "", p.profile));
  card.append(newElement("p", "", p.appliesWhen));
  card.append(newElement("p", "install-disclaimer", p.authority));
  body.append(card);

  listSection("原则", p.principles);
  if (p.acceptanceExamples) listSection("验收示例（合成场景）", p.acceptanceExamples);
  if (p.negativeCases) listSection("必须覆盖的负例", p.negativeCases);
  if (p.stopConditions) listSection("停止条件", p.stopConditions);
  if (p.antiClaims) listSection("不可宣称", p.antiClaims);
  if (p.rhythm) listSection("每日节律", p.rhythm);
  if (p.reporting) {
    body.append(newElement("h3", "workflow-heading", "汇报句式"));
    body.append(newElement("p", "", p.reporting));
  }

  body.append(newElement("h3", "workflow-heading", "任务分流"));
  body.append(newElement("p", "table-hint", "移动端可左右滑动表格查看完整列。"));
  body.append(table(
    ["任务", "第一步", "完成证据"],
    p.triage.map(t => [t.task, t.firstMove, t.evidence])
  ));

  body.append(newElement("h3", "workflow-heading", "阶段手册"));
  body.append(newElement("p", "table-hint", "移动端可左右滑动表格查看完整列。"));
  body.append(table(
    ["阶段", "问题", "最小实现", "退出证据"],
    p.phases.map(phase => [phase.id + " · " + phase.title, phase.question, phase.minimal, phase.exitEvidence.join("；")])
  ));

  if (p.toolContract) {
    body.append(newElement("h3", "workflow-heading", "工具契约示例"));
    body.append(newElement("p", "install-disclaimer", p.toolContract.note));
    const pre = newElement("pre", "playbook-code", p.toolContract.example.join("\n"));
    body.append(pre);
  }

  if (p.evaluationLevels) {
    body.append(newElement("h3", "workflow-heading", "评测分层"));
    body.append(table(
      ["层级", "证明什么", "不证明什么"],
      p.evaluationLevels.map(x => [x.level, x.proves, x.doesNotProve])
    ));
  }
  if (p.evaluation) {
    body.append(newElement("h3", "workflow-heading", "评测规则"));
    const rules = newElement("ul", "inline-points");
    p.evaluation.metrics.forEach(x => rules.append(newElement("li", "", x)));
    p.evaluation.rules.forEach(x => rules.append(newElement("li", "", x)));
    body.append(rules);
  }
  if (p.riskMatrix) {
    body.append(newElement("h3", "workflow-heading", "风险与权限"));
    body.append(table(
      ["风险", "例子", "权限流程"],
      p.riskMatrix.map(x => [x.risk, x.examples, x.control])
    ));
  }
  if (p.stateContract) listSection("状态契约", p.stateContract);
  if (p.durabilityRules) listSection("持久化与恢复", p.durabilityRules);
  if (p.hitlRules) listSection("人工接管（HITL）", p.hitlRules);
  if (p.evalMetrics) listSection("评测指标与覆盖", p.evalMetrics);
  if (p.rerankDecision) {
    body.append(newElement("h3", "workflow-heading", "Rerank 决策"));
    body.append(newElement("p", "", p.rerankDecision));
  }

  body.append(newElement("h3", "workflow-heading", "失败诊断"));
  const diag = newElement("ul", "inline-points");
  p.failureDiagnosis.forEach(x => diag.append(newElement("li", "", x.symptom + "：" + x.order.join(" → ") + "。停止规则：" + x.stopRule)));
  body.append(diag);

  body.append(newElement("h3", "workflow-heading", "Definition of Done"));
  const done = newElement("ul", "inline-points");
  p.definitionOfDone.forEach(x => done.append(newElement("li", "", x)));
  body.append(done);

  body.append(newElement("h3", "workflow-heading", "Agent 交接与回退"));
  const handoff = newElement("ul", "inline-points");
  p.handoff.forEach(x => handoff.append(newElement("li", "", x)));
  p.rollback.forEach(x => handoff.append(newElement("li", "", "回退：" + x)));
  body.append(handoff);
  if (p.exercises) listSection("隔离练习", p.exercises);

  const code = newElement("div", "code-bar");
  code.append(newElement("code", "", "xander playbook " + p.id));
  body.append(code);
}

// ------------------------------------------------------------ evidence

function statePill(state) {
  return newElement("span", "state-pill state-" + state.toLowerCase(), state);
}

function renderEvidence() {
  const root = one("#evidence-body");
  root.replaceChildren();

  const intro = newElement("div", "info-panel");
  intro.append(newElement("strong", "", "证据阶梯：越往下要求越高"),
    newElement("p", "", "代码检查、真实环境、消费者验收是三个独立层。任何无法验证的步骤保持 UNKNOWN / NOT_RUN；导入的报告只是声明，不是事实。"));
  root.append(intro);

  const ladder = newElement("div", "quality-ladder");
  for (const [i, layer] of EVIDENCE_LAYERS.entries()) {
    const card = newElement("div", "quality-step");
    card.append(newElement("span", "quality-number", String(i + 1).padStart(2, "0")));
    const middle = newElement("div");
    middle.append(newElement("strong", "", layer.name + " · " + layer.id), newElement("p", "", layer.meaning));
    card.append(middle, newElement("code", "", layer.id));
    ladder.append(card);
  }
  root.append(ladder);

  const importPanel = newElement("section", "card evidence-import");
  const importTitle = newElement("div", "card-title");
  importTitle.append(newElement("strong", "", "导入本地证据报告"), newElement("span", "", "LOCAL ONLY"));
  importPanel.append(importTitle);
  importPanel.append(newElement("p", "install-disclaimer",
    "报告格式：schemaVersion=1, kind=LOCAL_EVIDENCE_REPORT, status=IMPORTED_NOT_TRUSTED, items[]。纯浏览器解析，不上传、不执行。"));
  const input = document.createElement("input");
  input.type = "file";
  input.id = "evidence-file";
  input.accept = ".json,application/json";
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 65536) throw new Error("文件过大：证据报告最多 64KB");
      evidenceReport = normalizeEvidenceReport(JSON.parse(await file.text()));
      evidenceError = "";
      renderEvidence();
      toast("已本地导入证据报告；状态为 IMPORTED_NOT_TRUSTED，未提升任何阶段。");
    } catch (e) {
      evidenceError = "证据导入失败：" + e.message;
      renderEvidence();
      toast(evidenceError);
    } finally {
      input.value = "";
    }
  });
  importPanel.append(input);
  if (evidenceError) importPanel.append(newElement("p", "field-hint error", evidenceError));
  root.append(importPanel);

  const currentPlan = plan();
  const summary = evidenceSummary(evidenceReport, {
    requiredByStage: requiredEvidenceByStage(currentPlan)
  });
  const panel = newElement("section", "card");
  const panelTitle = newElement("div", "card-title");
  panelTitle.append(newElement("strong", "", "证据摘要"), newElement("span", "", summary.trusted ? "TRUSTED" : "NOT_TRUSTED"));
  panel.append(panelTitle);
  const counts = {};
  for (const item of summary.items) counts[item.state] = (counts[item.state] ?? 0) + 1;
  const statRow = newElement("div", "stat-row");
  for (const state of EVIDENCE_STATES) {
    const stat = newElement("div", "stat");
    stat.append(newElement("strong", "", String(counts[state] ?? 0)), newElement("small", "", state));
    statRow.append(stat);
  }
  panel.append(statRow);
  const stageTable = newElement("div", "table-scroll");
  stageTable.append(table(
    ["阶段", "声明状态", "缺失必需 Gate", "证据数"],
    STAGES.map(s => {
      const st = summary.stages[s.id];
      const display = evidenceDisplayState(st);
      const stateCell = newElement("span");
      stateCell.append(statePill(display.state));
      const noteText = display.note === "CONTEXT_UNKNOWN"
        ? "缺少项目上下文 · 不判定"
        : display.note === "CONFLICT"
          ? "冲突：同时存在 VERIFIED 与阻断项"
          : display.note === "CLAIM_COMPLETE_NOT_TRUSTED"
            ? "声明完整 · 未受信"
            : display.note === "MISSING_GATES"
              ? "必需 Gate 未全部证明"
              : "无证据";
      stateCell.append(newElement("small", "gate-note", " " + noteText));
      return [
        s.name,
        stateCell,
        st.missing.length ? st.missing.join(", ") : "—",
        String(st.items.length)
      ];
    })
  ));
  panel.append(stageTable);
  root.append(panel);

  const improve = newElement("div", "info-panel");
  improve.append(newElement("strong", "", "从证据到改进"),
    newElement("p", "", "真实失败模式 → 补测试或 Gate → 在第二个项目复现 → 才考虑提炼 Skill。没有证据的“经验”不进入候选 Skill。"));
  root.append(improve);
}

// ------------------------------------------------------------ views

const VIEWS = ["launcher", "workflow", "playbooks", "evidence"];
const LABELS = { launcher: "LAUNCHER", workflow: "WORKFLOW", playbooks: "PLAYBOOKS", evidence: "EVIDENCE" };

function switchView(view) {
  if (!VIEWS.includes(view)) view = "launcher";
  activeView = view;
  all(".nav-item").forEach(x => x.classList.toggle("active", x.dataset.view === view));
  all(".view").forEach(x => x.classList.toggle("active", x.id === "view-" + view));
  one("#breadcrumb").textContent = LABELS[view];
  if (view === "workflow") renderWorkflow();
  if (view === "playbooks") renderPlaybooks();
  if (view === "evidence") renderEvidence();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function init() {
  const commit = one('meta[name="workbench-commit"]')?.content || "DEV_UNCOMMITTED";
  const commitTag = commit === "DEV_UNCOMMITTED" ? "DEV" : commit.slice(0, 7);
  one("#build-marker").textContent = "v" + RUNTIME.version + " · " + commitTag;
  const sideVersion = one("#side-version");
  if (sideVersion) sideVersion.textContent = "Xander · v" + RUNTIME.version;
  renderHeroFacts();
  renderSelects();
  renderAddons();
  renderOssSelects();

  all("[data-view]").forEach(btn => btn.addEventListener("click", () => {
    switchView(btn.dataset.view);
    location.hash = btn.dataset.view;
  }));

  one("#baseline-file").addEventListener("change", async () => {
    const input = one("#baseline-file");
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 65536) throw new Error("文件过大：基线报告最多 64KB");
      const normalized = normalizeBaseline(JSON.parse(await file.text()));
      localBaseline = normalized;
      kind = normalized.projectType;
      one("#project-mode").value = "existing";
      if (Object.values(names).includes(one("#project-name").value))
        one("#project-name").value = normalized.name;
      activeStage = 0;
      renderStackSelect();
      render();
      renderOss();
      toast("已本地导入只读基线；并未运行测试或上传数据。");
    } catch (e) {
      localBaseline = null;
      render();
      const baselineState = one("#baseline-state");
      baselineState.classList.add("error");
      baselineState.textContent = "基线导入失败：" + e.message;
      toast("基线导入失败：" + e.message);
    } finally {
      input.value = "";
    }
  });

  one("#project-name").addEventListener("input", render);
  one("#project-description").addEventListener("input", render);
  for (const id of ["#project-mode", "#project-agent", "#project-tier", "#project-task", "#project-stack"])
    one(id).addEventListener("change", () => {
      if (id === "#project-task" || id === "#project-mode") activeStage = 0;
      if (id === "#project-task") {
        one("#oss-text").value = "";
        one("#oss-task").value = one("#project-task").value;
      }
      if (id === "#project-mode") renderAddons();
      render();
      renderOss();
    });

  one("#oss-task").addEventListener("change", () => {
    const chosen = one("#oss-task").value;
    if (chosen) one("#oss-text").value = "";
    if (chosen && TASK_IDS.includes(chosen) && one("#project-task").value !== chosen) {
      one("#project-task").value = chosen;
      activeStage = 0;
      render();
    }
    renderOss();
  });
  for (const id of ["#oss-scope", "#oss-risk", "#oss-language"])
    one(id).addEventListener("change", renderOss);
  one("#oss-text").addEventListener("input", () => {
    if (one("#oss-text").value.trim()) one("#oss-task").value = "";
    else if (!one("#oss-task").value) one("#oss-task").value = one("#project-task").value;
    renderOss();
  });

  one("#generate").addEventListener("click", () => {
    generatedAt = new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
    render();
    renderOss();
    one(".pipeline-heading").scrollIntoView({ behavior: "smooth", block: "start" });
    toast("方案已装配。请查看阶段门禁与主工作流命令。");
  });

  one("#download-json").addEventListener("click", () => exportArtifact("json"));
  one("#download-md").addEventListener("click", () => exportArtifact("md"));
  one("#oss-recommend").addEventListener("click", renderOss);
  one("#copy-oss").addEventListener("click", async () => {
    const text = one("#oss-command").textContent;
    if (!text || one("#copy-oss").disabled) { toast("当前选型不需要安装命令。"); return; }
    try {
      await navigator.clipboard.writeText(text);
      toast("已复制上游安装命令。");
    } catch {
      toast("浏览器无法复制，请选中命令手动复制。");
    }
  });
  one("#copy-command").addEventListener("click", async () => {
    const text = one("#init-command").textContent;
    try {
      await navigator.clipboard.writeText(text);
      toast("已复制只读初始化预览命令。");
    } catch {
      toast("浏览器无法复制，请选中命令手动复制。");
    }
  });
  const wireTablist = (selector, onSelect) => {
    const tabs = all(selector);
    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => onSelect(tab));
      tab.addEventListener("keydown", e => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        const nextIdx = e.key === "ArrowRight" ? (idx + 1) % tabs.length
          : e.key === "ArrowLeft" ? (idx - 1 + tabs.length) % tabs.length
            : e.key === "Home" ? 0 : tabs.length - 1;
        const targetTab = tabs[nextIdx];
        onSelect(targetTab);
        targetTab.focus();
      });
    });
  };
  wireTablist("#workflow-tabs .tab", tab => { activeWorkflowTab = tab.dataset.tab; renderWorkflow(); });
  wireTablist("#playbook-tabs .tab", tab => { activePlaybook = tab.dataset.playbook; renderPlaybooks(); });
  window.addEventListener("hashchange", () => switchView(location.hash.slice(1)));

  render();
  renderOss();
  switchView(location.hash.slice(1) || "launcher");
}

function exportArtifact(format) {
  const p = plan();
  const str = format === "md" ? toMarkdown(p) : JSON.stringify(p.manifest, null, 2) + "\n";
  download(p.slug + (format === "md" ? "-engineering-plan.md" : "-manifest.json"), str,
    format === "md" ? "text/markdown;charset=utf-8" : "application/json;charset=utf-8");
  generatedAt = new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  renderOutput(p);
  toast("已生成本地方案文件。未执行任何安装或部署。");
}

init();
