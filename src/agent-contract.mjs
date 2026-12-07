// Agent execution contract: a read-only, machine-consumable execution guide
// derived from the existing route, workflow recommendation, native progress,
// evidence model and human gates. It is NOT a second task database, NOT a new
// lifecycle, and NOT runtime enforcement. Pure functions; browser-safe.
import { RUNTIME, OWNER, EVIDENCE_KINDS, STAGE_IDS } from "./catalog.mjs";
import { HUMAN_GATE_IDS } from "./collaboration.mjs";
import { LOOP_DEFAULTS, LOOP_TERMINAL_STATES } from "./delivery.mjs";
import { evidenceSummary } from "./evidence.mjs";

export const AGENT_CONTRACT_VERSION = "agent-execution-contract/v1";
export const AGENT_CONTRACT_KIND = "AGENT_EXECUTION_CONTRACT";
export const AGENT_CONTRACT_STATUS = "DERIVED_NOT_EXECUTED";

export const REQUIREMENT_STATUSES = Object.freeze(["approved", "draft", "unknown"]);

// The five capability layers are never collapsed: defining a capability is not
// installing it, installing is not host discovery, discovery is not invocation,
// and invocation is not a verified workflow.
export const CAPABILITY_LAYERS = Object.freeze([
  "CAPABILITY_DEFINED", "FILES_INSTALLED", "HOST_DISCOVERED", "NATIVE_INVOKED", "WORKFLOW_VERIFIED"
]);

export const WORKFLOW_INSTALL_STATES = Object.freeze([
  "NOT_REQUIRED", "NOT_INSTALLED", "FILES_PRESENT", "FILES_VERIFIED", "INTEGRATION_PRESENT", "UNKNOWN"
]);

export const DECISION_TYPES = Object.freeze([
  "NEEDS_CLARIFICATION",
  "AWAITING_APPROVAL",
  "CAN_EXECUTE",
  "BLOCKED_DEPENDENCY",
  "NEEDS_EVIDENCE",
  "NEEDS_INDEPENDENT_REVIEW",
  "OWNER_DECISION",
  "EXTERNAL_BLOCKED",
  "CAN_ADVANCE",
  "STOP"
]);

export const STOP_REASONS = Object.freeze(["COMPLETE", "BUDGET_EXHAUSTED", "NO_PROGRESS"]);

export const DECISION_MEANINGS = Object.freeze({
  NEEDS_CLARIFICATION: "需求不明确，先完成澄清，不进入实现。",
  AWAITING_APPROVAL: "需求等待 Owner 批准，不进入越权实现。",
  CAN_EXECUTE: "可以执行当前获授权任务。",
  BLOCKED_DEPENDENCY: "当前任务依赖未满足。",
  NEEDS_EVIDENCE: "缺少必需证据或证据不可信，不得推进。",
  NEEDS_INDEPENDENT_REVIEW: "当前阶段需要非实现者的独立审查。",
  OWNER_DECISION: "需要 Owner 决策或授权（发布/生产/预算等）。",
  EXTERNAL_BLOCKED: "外部依赖或工作流不可用，已记录真实阻塞。",
  CAN_ADVANCE: "当前阶段证据成立，可推进到下一阶段。",
  STOP: "达到停止条件，停止执行。"
});

const LOW_RISK_DIRECT_TASKS = Object.freeze(["bug", "documentation", "dependency-update"]);

const isNonEmptyString = v => typeof v === "string" && v.trim().length > 0;
const arrayOfStrings = v => Array.isArray(v) && v.every(x => typeof x === "string" && x.trim());

function normRequirement(input = {}) {
  const status = REQUIREMENT_STATUSES.includes(input.status) ? input.status : "unknown";
  const refs = Array.isArray(input.refs) ? [...new Set(input.refs.filter(isNonEmptyString))].slice(0, 50) : [];
  const ledger = input.ledger && typeof input.ledger === "object"
    ? {
        path: String(input.ledger.path ?? ""),
        exists: input.ledger.exists === true,
        nonEmpty: input.ledger.nonEmpty === true,
        title: isNonEmptyString(input.ledger.title) ? input.ledger.title.slice(0, 200) : null
      }
    : null;
  return { status, refs, ledger };
}

// One view of a stage's gate, shared by the decision and the exported contract,
// so a machine consumer cannot read "complete" while the decision says blocked.
function summarizeStageGate(st, required = []) {
  const items = st?.items ?? [];
  const blocked = items.some(i => i.state === "BLOCKED");
  const unknown = items.some(i => i.state === "UNKNOWN");
  const conflict = blocked && items.some(i => i.state === "VERIFIED");
  const complete = !!st && (st.complete || required.length === 0) && !blocked && !unknown && !conflict;
  return {
    blocked, unknown, conflict, complete,
    missing: st?.missing ?? [],
    observations: items.filter(i => i.state === "BLOCKED" || i.state === "UNKNOWN").map(i => i.kind),
    state: blocked ? "BLOCKED" : unknown ? "UNKNOWN" : complete ? "VERIFIED" : (st?.state ?? "NOT_RUN")
  };
}

const normalizedId = v => (isNonEmptyString(v) ? v.trim().toLowerCase() : "");

function normNative(native) {
  const workflows = Array.isArray(native?.workflows) ? native.workflows : [];
  const done = workflows.reduce((n, w) => n + (Array.isArray(w.done) ? w.done.length : 0), 0);
  const pending = workflows.reduce((n, w) => n + (Array.isArray(w.pending) ? w.pending.length : 0), 0);
  const blocked = workflows.reduce((n, w) => n + (Array.isArray(w.blocked) ? w.blocked.length : 0), 0);
  const mechanism = workflows.some(w => w.workflow === "ai-hero") ? "ai-hero"
    : workflows.some(w => w.workflow === "spec-kit") ? "spec-kit"
    : workflows.some(w => w.workflow === "issue-tracker") ? "issue-tracker"
    : native?.ledgerExists ? "governance-ledger"
    : "none";
  const next = workflows.map(w => w.next).find(Boolean) ?? null;
  return {
    mechanism,
    workflows,
    totals: { done, pending, blocked },
    next,
    allDone: workflows.length > 0 && pending === 0 && blocked === 0
  };
}

function requiredByStage(route) {
  const map = {};
  for (const stage of route?.stages ?? []) {
    const required = stage.evidencePlan?.required;
    if (Array.isArray(required)) map[stage.id] = required;
  }
  return map;
}

// Decide the single next action. Deterministic order matters: approval and
// budget stop before work, dependencies and stale/conflicting evidence stop
// before advancement, and review/release gates are never self-served.
export function decideNext(context) {
  const {
    route, requirement, native, evidence, workflowState, target, options = {}
  } = context;
  const reasons = [];
  const blockers = [];
  const add = (code, message) => { reasons.push({ code, message }); };
  const block = (code, message) => { reasons.push({ code, message }); blockers.push({ code, message }); };

  const taskId = route?.task?.id ?? "feature";
  const scope = options.scope ?? null;
  const risk = options.risk ?? null;
  const lowRiskBounded = risk === "low" && LOW_RISK_DIRECT_TASKS.includes(taskId) && scope === "small";

  const base = (type, extra = {}) => ({
    type,
    canProceed: type === "CAN_EXECUTE" || type === "CAN_ADVANCE",
    reasons,
    blockers,
    currentStageId: null,
    requiresOwner: type === "OWNER_DECISION" || type === "AWAITING_APPROVAL" || type === "NEEDS_INDEPENDENT_REVIEW",
    ...extra
  });

  // 1. A missing governance ledger is an explicit block, never an invitation
  // to initialize a new task list.
  if (requirement.ledger && !requirement.ledger.exists) {
    block("LEDGER_MISSING", "指定的治理总账不存在；不得初始化新的任务清单，先恢复原文件或取得 Owner 授权。");
    return base("EXTERNAL_BLOCKED", { nextAction: "恢复 Owner 指定的总账文件，或请 Owner 指定替代来源。" });
  }

  // 2. Explicit budget stop. Budget is checked before approval so an exhausted
  // run never continues into any approval path.
  if (options.budgetExhausted === true) {
    add("BUDGET_EXHAUSTED", "执行预算已耗尽（迭代/时间/成本），停止并请求 Owner 决策。");
    return base("STOP", { stopReason: "BUDGET_EXHAUSTED", nextAction: "汇报当前证据与剩余工作，等待 Owner 重新授权。" });
  }
  if (options.noProgress === true) {
    add("NO_PROGRESS", "连续尝试未产生新证据或新假设，停止盲目重复。");
    return base("STOP", { stopReason: "NO_PROGRESS", nextAction: "汇报当前假设、失败证据与阻塞，等待新的根因假设或 Owner 决策。" });
  }

  // 3. Approval gates. An approved requirement needs a traceable reference or a
  // non-empty governance ledger. A low-risk, bounded fix (explicit small scope)
  // may proceed without prior approval; anything else with draft/unknown
  // requirements must not implement.
  const ledgerTraceable = requirement.ledger?.exists === true && requirement.ledger.nonEmpty !== false;
  if (requirement.status === "approved" && requirement.refs.length === 0 && !ledgerTraceable) {
    add("APPROVAL_REFERENCE_MISSING", "需求标记为已批准但没有需求/AC 引用，也没有非空的治理总账；批准不可追溯。");
    return base("AWAITING_APPROVAL", { nextAction: "提供 --requirement-ref，或指向非空的 --ledger，使批准可追溯。" });
  }
  if (requirement.status === "draft") {
    add("REQUIREMENT_DRAFT", "需求仍是草案；等待批准，不进入实现。");
    return base("AWAITING_APPROVAL", { nextAction: "请 Owner 批准需求与验收标准，并给出批准引用。" });
  }
  if (requirement.status !== "approved") {
    if (!lowRiskBounded) {
      add("REQUIREMENT_UNKNOWN", "需求批准状态未知，先澄清需求与范围；低风险有界修复除外。");
      return base("NEEDS_CLARIFICATION", { nextAction: "使用需求质询/澄清流程，形成可验收的 AC 与批准记录。" });
    }
    add("LOW_RISK_BOUNDED", "低风险有界任务：" + taskId + "（scope=small）；允许直接执行，仍需在任务记录中注明批准依据。");
  }

  // 4. Workflow availability. Missing required workflow is a real external
  // block with an install path, not a pretend invocation.
  if (["ai-hero", "spec-kit"].includes(workflowState?.id) &&
      workflowState.installState === "NOT_INSTALLED") {
    block("WORKFLOW_NOT_INSTALLED",
      "所选主工作流 " + workflowState.id + " 尚未安装；不得假装已调用。使用 plan/install 或 Owner 批准的替代方式。");
    return base("EXTERNAL_BLOCKED", {
      nextAction: "先按 pinned 安装计划安装所选工作流，或取得 Owner 对替代方式的批准。",
      nextCommand: workflowState.installCommand ?? null
    });
  }

  // 5. Unmet native dependencies.
  if (native.totals.blocked > 0) {
    const blockedTitles = native.workflows
      .flatMap(w => (w.blocked ?? []).map(b => (b.title ?? b.file ?? "?") + (b.blockedBy ? " (" + b.blockedBy + ")" : "")))
      .slice(0, 5);
    block("DEPENDENCY_BLOCKED", "存在依赖未满足的任务：" + blockedTitles.join("；"));
    return base("BLOCKED_DEPENDENCY", { nextAction: "先完成或解除被依赖项，再继续当前任务。" });
  }

  // 6. Evidence identity and conflicts. Imported evidence must be tied to a
  // known, clean candidate: an omitted identity chain, an unknown target SHA or
  // a dirty worktree cannot prove the current candidate. Any BLOCKED or
  // UNKNOWN observation conflicts with VERIFIED items and is never promoted.
  const stageConflict = st => {
    const items = st?.items ?? [];
    return items.some(i => i.state === "BLOCKED") && items.some(i => i.state === "VERIFIED");
  };
  if (evidence) {
    if (!evidence.identityPresent) {
      block("MISSING_EVIDENCE_IDENTITY", "导入证据没有身份链 sourceCommit；无法证明它对应哪个候选。");
      return base("NEEDS_EVIDENCE", { nextAction: "在目标当前 HEAD 上重新执行验证，并在 identities 中记录 sourceCommit。" });
    }
    if ((target?.headSha ?? "UNKNOWN") === "UNKNOWN") {
      block("UNKNOWN_TARGET_SHA", "目标不是可识别 HEAD 的 Git 仓库；证据无法绑定到候选。");
      return base("NEEDS_EVIDENCE", { nextAction: "在 Git 仓库的明确 HEAD 上执行验证并记录身份。" });
    }
    if (target?.dirty !== false) {
      block("DIRTY_TARGET_EVIDENCE", "目标工作树有未提交改动或状态未知；证据不能证明当前候选（可能包含未验证改动）。");
      return base("NEEDS_EVIDENCE", { nextAction: "将证据放到目标外或 Git 忽略路径；提交或还原候选改动后，在干净的 HEAD 上重新验证。" });
    }
    if (evidence.stale) {
      block("STALE_EVIDENCE", "导入证据的 sourceCommit 与目标当前 HEAD 不一致；旧证据不能证明当前候选。");
      return base("NEEDS_EVIDENCE", { nextAction: "在目标当前 HEAD 上重新执行必需验证并导入新证据。" });
    }
    const routeIds = new Set((route?.stages ?? []).map(s => s.id));
    const conflicting = Object.entries(evidence.summary.stages ?? {})
      .filter(([id, s]) => routeIds.has(id) && stageConflict(s)).map(([id]) => id);
    if (conflicting.length) {
      block("CONFLICTING_EVIDENCE", "阶段存在冲突证据（VERIFIED 与 BLOCKED 并存）：" + conflicting.join(", ") + "；不得乐观晋级。");
      return base("NEEDS_EVIDENCE", { nextAction: "复核冲突来源，重新执行并保留可核验的原始结果。" });
    }
  }

  // 7. Determine the current stage. With native tickets, work resumes at
  // implementation; otherwise it is the first route stage without completed
  // evidence (or the first stage when no evidence was imported).
  const routeStages = route?.stages ?? [];
  const summaryStages = evidence?.summary?.stages ?? null;
  const requiredMap = requiredByStage(route);
  // A stage with no required evidence kind has nothing required to prove, but
  // any BLOCKED/UNKNOWN observation in that stage still blocks it. Stages with
  // required kinds must have every gate VERIFIED.
  const stageSatisfied = sid => summarizeStageGate(summaryStages?.[sid], requiredMap[sid] ?? []).complete;
  let currentStage = null;
  let stageBasis = "ROUTE_FIRST_STAGE_NO_EVIDENCE";
  const allStagesComplete = evidence && routeStages.length > 0 && routeStages.every(s => stageSatisfied(s.id));
  if (allStagesComplete) {
    currentStage = null;
    stageBasis = "ALL_ROUTE_STAGES_VERIFIED";
  } else if (native.mechanism !== "none" && routeStages.some(s => s.id === "implementation") && !stageSatisfied("implementation")) {
    currentStage = routeStages.find(s => s.id === "implementation");
    stageBasis = "NATIVE_TASKS";
  } else if (evidence) {
    currentStage = routeStages.find(s => !stageSatisfied(s.id)) ?? routeStages[0] ?? null;
    stageBasis = "FIRST_INCOMPLETE_EVIDENCE_STAGE";
  } else {
    currentStage = routeStages[0] ?? null;
  }

  if (!currentStage) {
    // Final closure still passes the human gates: independent review for a
    // route that contains review, and Owner authorization for release.
    if (routeStages.some(s => s.id === "review")) {
      const reviewer = options.reviewer ?? null;
      const implementer = options.implementer ?? null;
      const independent = normalizedId(reviewer) !== "" && normalizedId(implementer) !== "" && normalizedId(reviewer) !== normalizedId(implementer);
      if (!independent) {
        add("INDEPENDENT_REVIEW_REQUIRED", "路线包含评审阶段；最终关闭前必须由与实现者不同的独立 Reviewer 评审。");
        return base("NEEDS_INDEPENDENT_REVIEW", {
          currentStageId: "review",
          stageBasis,
          nextAction: "由独立 Reviewer 复核最终候选、测试与证据后再关闭。",
          requiredGate: "review"
        });
      }
    }
    if (routeStages.some(s => s.id === "release" || s.id === "operation") && options.releaseAuthorized !== true) {
      add("RELEASE_REQUIRES_OWNER", "路线包含发布/运行阶段；最终关闭前需要 Owner 授权与回执。");
      return base("OWNER_DECISION", {
        currentStageId: routeStages.find(s => s.id === "release" || s.id === "operation").id,
        stageBasis,
        nextAction: "请 Owner 授予发布/生产授权，并提供回滚与发布回执。",
        requiredGate: "release"
      });
    }
    add("ALL_ROUTE_STAGES_VERIFIED", "本任务路线的全部阶段均有完成证据；等待消费者验收或进入停止状态。");
    return base("STOP", { stopReason: "COMPLETE", stageBasis, nextAction: "停止本路线执行；消费者验收与正式发布仍是独立证据层。" });
  }

  // 8. Native work claimed complete without evidence is not closure.
  if (native.allDone && !stageSatisfied(currentStage.id)) {
    block("NATIVE_DONE_WITHOUT_EVIDENCE", "原生任务已勾选完成，但当前阶段缺少必需证据；复选框不等于验收。");
    return base("NEEDS_EVIDENCE", { currentStageId: currentStage.id, stageBasis, nextAction: "执行当前阶段必需验证并导入证据，再更新原生任务状态。" });
  }

  // 9. Current-stage evidence and role gates.
  if (evidence && !stageSatisfied(currentStage.id)) {
    const gate = summarizeStageGate(summaryStages?.[currentStage.id], requiredMap[currentStage.id] ?? []);
    if (currentStage.id === "review") {
      add("REVIEW_EVIDENCE_MISSING", "评审阶段缺少所需证据或存在阻断观察：" + ((gate.missing.length ? gate.missing : gate.observations).join(", ") || "review"));
      return base("NEEDS_EVIDENCE", { currentStageId: currentStage.id, stageBasis, nextAction: "先完成评审证据，再考虑关闭评审阶段。" });
    }
    if (gate.blocked || gate.unknown) {
      block("STAGE_OBSERVATION_BLOCKED", "当前阶段存在 BLOCKED/UNKNOWN 观察：" + (gate.observations.join(", ") || "UNKNOWN") + "；观察不得被忽略。");
      return base("NEEDS_EVIDENCE", { currentStageId: currentStage.id, stageBasis, nextAction: "复核并清除阻断观察，重新执行后导入新证据。" });
    }
    block("STAGE_EVIDENCE_MISSING", "当前阶段缺少必需证据：" + (gate.missing.join(", ") || "UNKNOWN") + "。");
    return base("NEEDS_EVIDENCE", { currentStageId: currentStage.id, stageBasis, nextAction: "执行并记录当前阶段的必需验证；UNKNOWN 不等于 PASS。" });
  }

  if (currentStage.id === "review") {
    const reviewer = options.reviewer ?? null;
    const implementer = options.implementer ?? null;
    const independent = normalizedId(reviewer) !== "" && normalizedId(implementer) !== "" && normalizedId(reviewer) !== normalizedId(implementer);
    if (!independent) {
      add("INDEPENDENT_REVIEW_REQUIRED", "评审必须由与实现者不同的非实现者完成；需要同时给出 --reviewer 与 --implementer。");
      return base("NEEDS_INDEPENDENT_REVIEW", {
        currentStageId: currentStage.id,
        stageBasis,
        nextAction: "由独立 Reviewer 读取原始需求、候选 diff、测试与证据并独立运行验证。",
        requiredGate: "review"
      });
    }
    add("REVIEW_READY", "评审证据存在且 reviewer 与实现者分离：" + reviewer + " ≠ " + implementer);
    return base("CAN_ADVANCE", {
      currentStageId: currentStage.id,
      stageBasis,
      nextAction: "评审通过后推进到下一阶段；发布仍需人类 Gate。",
      reviewer
    });
  }

  if (currentStage.id === "release" || currentStage.id === "operation") {
    if (options.releaseAuthorized !== true) {
      add("RELEASE_REQUIRES_OWNER", "发布/生产运行需要 Owner 授权与真实回执。");
      return base("OWNER_DECISION", {
        currentStageId: currentStage.id,
        stageBasis,
        nextAction: "请 Owner 授予发布/生产授权，并提供回滚与备份证据。",
        requiredGate: currentStage.id === "release" ? "release" : "production-access"
      });
    }
    add("RELEASE_AUTHORIZED", "发布已获 Owner 授权；仍需保存平台回执。");
    return base("CAN_EXECUTE", { currentStageId: currentStage.id, stageBasis, nextAction: "执行发布检查单并保存真实回执。" });
  }

  // 10. Evidence exists and the stage is complete: advance. No evidence
  // imported: execute the stage, but mark completion unproven.
  if (evidence && stageSatisfied(currentStage.id)) {
    add("STAGE_VERIFIED", "阶段 " + currentStage.id + " 的必需证据已完成。");
    return base("CAN_ADVANCE", {
      currentStageId: currentStage.id,
      stageBasis,
      nextAction: "推进到下一阶段：" + (routeStages[routeStages.indexOf(currentStage) + 1]?.id ?? "END")
    });
  }

  if (native.mechanism === "governance-ledger") {
    add("LEDGER_NOT_PARSED", "治理总账只作指针：其任务条目由 Agent 直接读取原文件，本契约不解析。");
  }
  add("NO_EVIDENCE_IMPORTED", "未导入证据；阶段完成状态未证明。执行本身允许，但不得声称阶段验收。");
  return base("CAN_EXECUTE", {
    currentStageId: currentStage.id,
    stageBasis,
    nextAction: "执行当前阶段的最小可验证变更并保存真实证据；完成后导入证据再判断下一步。"
  });
}

export function buildAgentContract(input = {}) {
  const { route, recommendation, targetState, workflowState, options = {} } = input;
  if (!route || !Array.isArray(route.stages) || !route.stages.length)
    throw new Error("buildAgentContract requires a composed route");
  const requirement = normRequirement(input.requirement);
  const native = normNative({ ...(input.native ?? {}), ledgerExists: requirement.ledger?.exists === true && !(input.native?.workflows?.length) });

  let evidence = null;
  if (input.evidence) {
    const required = requiredByStage(route);
    const summary = evidenceSummary(input.evidence, { requiredByStage: required });
    const sourceCommit = input.evidence.identityChain?.sourceCommit ?? "UNKNOWN";
    const headSha = targetState?.headSha ?? "UNKNOWN";
    const stale = sourceCommit !== "UNKNOWN" && headSha !== "UNKNOWN" && sourceCommit !== headSha;
    evidence = {
      source: input.evidenceSource ?? "UNKNOWN",
      status: input.evidence.status,
      identityStatus: input.evidence.identityChain?.status ?? "UNKNOWN",
      sourceCommit,
      targetHeadSha: headSha,
      identityPresent: sourceCommit !== "UNKNOWN",
      stale,
      summary
    };
  }

  const decision = decideNext({
    route, requirement, native, evidence, workflowState, target: targetState,
    options: {
      scope: options.scope ?? null,
      risk: options.risk ?? null,
      reviewer: options.reviewer ?? null,
      implementer: options.implementer ?? null,
      releaseAuthorized: options.releaseAuthorized === true,
      budgetExhausted: options.budgetExhausted === true,
      noProgress: options.noProgress === true
    }
  });
  const stopTerminal = decision.type === "STOP"
    ? LOOP_TERMINAL_STATES.find(t => t.id === ({ COMPLETE: "VERIFIED", BUDGET_EXHAUSTED: "BUDGET_EXCEEDED", NO_PROGRESS: "NO_PROGRESS" })[decision.stopReason])
    : null;

  const routeStages = route.stages;
  const currentStage = routeStages.find(s => s.id === decision.currentStageId) ?? null;
  const stageIndex = currentStage ? currentStage.index : null;

  return {
    schemaVersion: 1,
    kind: AGENT_CONTRACT_KIND,
    contractVersion: AGENT_CONTRACT_VERSION,
    status: AGENT_CONTRACT_STATUS,
    workbench: {
      runtime: RUNTIME.name,
      version: RUNTIME.version,
      root: input.workbenchRoot ?? "UNKNOWN",
      sha: input.workbenchSha ?? "UNKNOWN",
      owner: OWNER.repository
    },
    target: {
      path: targetState?.path ?? "UNKNOWN",
      gitRoot: targetState?.gitRoot ?? null,
      baseSha: targetState?.headSha ?? "UNKNOWN",
      dirty: targetState?.dirty ?? null,
      isGitRoot: targetState?.isGitRoot === true
    },
    requirement,
    route: {
      status: route.status,
      type: route.type,
      task: route.task,
      tier: route.tier,
      mode: route.mode,
      impact: route.impact,
      profiles: [...route.profiles],
      stack: route.stack ?? null,
      stages: routeStages.map(s => ({
        id: s.id, index: s.index, role: s.role, focus: s.focus,
        deliverable: s.deliverable, gate: s.gate,
        requiredEvidence: s.evidencePlan?.required ?? [],
        state: "NOT_RUN"
      })),
      skipped: route.skipped,
      warnings: route.warnings
    },
    workflow: {
      id: recommendation?.workflow ?? null,
      status: recommendation?.status ?? "UNKNOWN",
      reason: recommendation?.reason ?? null,
      override: recommendation?.override === true,
      confidence: recommendation?.confidence ?? null,
      alternatives: recommendation?.alternatives ?? [],
      doNotInstall: recommendation?.doNotInstall ?? [],
      specialist: recommendation?.specialist ?? null,
      installState: workflowState?.installState ?? "UNKNOWN",
      installCommand: workflowState?.installCommand ?? null,
      agent: workflowState?.agent ?? null,
      hostSkillDir: workflowState?.hostSkillDir ?? null
    },
    capabilities: {
      layers: CAPABILITY_LAYERS,
      status: {
        CAPABILITY_DEFINED: route.skills?.length ? "DEFINED_NOT_INSTALLED" : "NONE",
        FILES_INSTALLED: workflowState?.installState ?? "UNKNOWN",
        HOST_DISCOVERED: "NOT_RUN",
        NATIVE_INVOKED: "NOT_RUN",
        WORKFLOW_VERIFIED: "NOT_RUN"
      },
      note: "能力已定义不等于已安装；文件存在不等于宿主已发现；宿主调用与工作流验证须单独留证。"
    },
    stage: currentStage ? {
      id: currentStage.id,
      index: stageIndex,
      total: routeStages.length,
      basis: decision.stageBasis ?? "ROUTE_FIRST_STAGE_NO_EVIDENCE",
      focus: currentStage.focus,
      inputs: currentStage.inputs,
      outputs: currentStage.outputs,
      gate: currentStage.gate,
      requiredEvidence: currentStage.evidencePlan?.required ?? [],
      stopWhen: currentStage.stopWhen
    } : null,
    nativeTask: {
      mechanism: native.mechanism,
      totals: native.totals,
      next: native.next,
      workflows: native.workflows,
      ledgerNote: native.mechanism === "governance-ledger"
        ? "总账只作指针：任务条目由 Agent 直接读取原文件；本契约不解析 Markdown，totals 不代表总账进度。"
        : null
    },
    evidence: evidence ? {
      source: evidence.source,
      status: evidence.status,
      identityStatus: evidence.identityStatus,
      sourceCommit: evidence.sourceCommit,
      targetHeadSha: evidence.targetHeadSha,
      identityPresent: evidence.identityPresent,
      stale: evidence.stale,
      trusted: false,
      stages: evidence.summary.stages,
      note: "导入证据是声明而非可信事实；完成声明不等于消费者验收。"
    } : null,
    gates: {
      stageGate: currentStage ? {
        ...(evidence
          ? (() => {
              const g = summarizeStageGate(evidence.summary.stages?.[currentStage.id], currentStage.evidencePlan?.required ?? []);
              return { state: g.state, complete: g.complete, missing: g.missing, conflict: g.conflict };
            })()
          : { state: "NOT_RUN", complete: false, missing: currentStage.evidencePlan?.required ?? [], conflict: false })
      } : { state: "UNKNOWN", complete: false, missing: [], conflict: false },
      deliveryState: {
        state: "NOT_INFERRED",
        consumerAccepted: false,
        note: "CODE_TESTED / CI_VERIFIED / STAGING_VERIFIED / RELEASED / CONSUMER_ACCEPTED 是独立层；本契约不推断任何一层为已达成。"
      },
      independentReview: decision.type === "NEEDS_INDEPENDENT_REVIEW" || currentStage?.id === "review" ? "REQUIRED" : "RISK_BASED",
      reviewer: options.reviewer ?? null,
      protectedAcceptanceTests: "Agent 不得为通过而修改独立验收用例；开发测试与验收测试分层记录。"
    },
    permissions: {
      humanGates: [...HUMAN_GATE_IDS],
      forbidden: [
        "不得推送、部署、发布或提交审核",
        "不得读取或复制凭证与生产数据",
        "不得删除或弱化验收测试换取通过",
        "不得修改目标项目之外的仓库或系统",
        "不得自行扩大授权范围"
      ],
      network: "NONE",
      install: "计划与检查不联网；安装只在 --apply --confirm-reviewed 后由 pinned 官方安装器执行"
    },
    budget: {
      maxAttemptsPerTicket: LOOP_DEFAULTS.maxAttemptsPerTicket,
      maxReviewFixRounds: LOOP_DEFAULTS.maxReviewFixRounds,
      maxParallelTickets: LOOP_DEFAULTS.maxParallelTickets,
      noNewEvidenceStop: LOOP_DEFAULTS.stopWhenNoNewEvidence,
      exhausted: options.budgetExhausted === true
    },
    stopConditions: [
      "需求不明确或无批准依据",
      "缺少必需证据或存在冲突/过期证据",
      "需要独立审查但 reviewer 与实现者未分离",
      "需要发布/生产/凭证授权",
      "连续两次修复未产生新证据或新假设",
      "预算耗尽",
      "达到批准交付目标"
    ],
    decision: {
      ...decision,
      stageId: decision.currentStageId ?? currentStage?.id ?? null,
      loopTerminal: stopTerminal ? { id: stopTerminal.id, evidenceState: stopTerminal.evidenceState } : null
    },
    notes: [
      "本契约是只读执行指导视图，不是新的任务事实来源；真实任务与证据留在目标项目。",
      "Workbench 给出决策与阻断理由，但不构成授权，也不强制控制任何外部 Coding Agent。",
      "目标项目自身的 AGENTS/规则与授权始终优先。"
    ]
  };
}

export function validateAgentContract(contract) {
  const errors = [];
  if (!contract || typeof contract !== "object") return ["contract must be an object"];
  if (contract.schemaVersion !== 1) errors.push("contract schemaVersion must be 1");
  if (contract.kind !== AGENT_CONTRACT_KIND) errors.push("contract kind must be " + AGENT_CONTRACT_KIND);
  if (contract.contractVersion !== AGENT_CONTRACT_VERSION) errors.push("contract version mismatch");
  if (contract.status !== AGENT_CONTRACT_STATUS) errors.push("contract must start " + AGENT_CONTRACT_STATUS);
  if (!isNonEmptyString(contract.workbench?.runtime) || !isNonEmptyString(contract.workbench?.version))
    errors.push("contract workbench identity missing");
  if (!isNonEmptyString(contract.target?.path)) errors.push("contract target path missing");
  if (!REQUIREMENT_STATUSES.includes(contract.requirement?.status)) errors.push("contract requirement status invalid");
  if (!Array.isArray(contract.requirement?.refs)) errors.push("contract requirement refs must be an array");
  if (!Array.isArray(contract.route?.stages) || !contract.route.stages.length) errors.push("contract route has no stages");
  for (const stage of contract.route?.stages ?? []) {
    if (!STAGE_IDS.includes(stage.id)) errors.push("contract references unknown stage " + stage.id);
    for (const kind of stage.requiredEvidence ?? [])
      if (!EVIDENCE_KINDS.includes(kind)) errors.push("contract stage " + stage.id + " has unknown evidence kind " + kind);
    if (stage.state !== "NOT_RUN") errors.push("contract stage " + stage.id + " must start NOT_RUN");
  }
  if (!["direct", "ai-hero", "spec-kit", "specialist"].includes(contract.workflow?.id))
    errors.push("contract workflow id must be one of the four workflows");
  if (!WORKFLOW_INSTALL_STATES.includes(contract.workflow?.installState)) errors.push("contract installState invalid");
  for (const layer of CAPABILITY_LAYERS)
    if (!Object.hasOwn(contract.capabilities?.status ?? {}, layer)) errors.push("contract capability layer missing " + layer);
  for (const layer of ["HOST_DISCOVERED", "NATIVE_INVOKED", "WORKFLOW_VERIFIED"])
    if (contract.capabilities?.status?.[layer] !== "NOT_RUN")
      errors.push("contract must not claim " + layer + " without a host receipt");
  if (!DECISION_TYPES.includes(contract.decision?.type)) errors.push("contract decision type invalid");
  if (typeof contract.decision?.canProceed !== "boolean") errors.push("contract decision canProceed must be boolean");
  const expectedCanProceed = ["CAN_EXECUTE", "CAN_ADVANCE"].includes(contract.decision?.type);
  if (contract.decision?.canProceed !== expectedCanProceed)
    errors.push("contract decision canProceed must match its type");
  const expectedOwner = ["OWNER_DECISION", "AWAITING_APPROVAL", "NEEDS_INDEPENDENT_REVIEW"].includes(contract.decision?.type);
  if (contract.decision?.requiresOwner !== expectedOwner)
    errors.push("contract decision requiresOwner must match its type");
  if (!Array.isArray(contract.decision?.reasons) || !contract.decision.reasons.length) errors.push("contract decision must state reasons");
  if (contract.decision?.type === "STOP" && !STOP_REASONS.includes(contract.decision?.stopReason))
    errors.push("contract STOP requires a valid stopReason");
  if (contract.decision?.type === "CAN_EXECUTE" && !isNonEmptyString(contract.decision?.nextAction))
    errors.push("contract CAN_EXECUTE requires nextAction");
  if (contract.evidence && contract.evidence.trusted !== false)
    errors.push("contract must not mark imported evidence trusted");
  if (contract.gates?.deliveryState?.state !== "NOT_INFERRED")
    errors.push("contract must not infer a delivery state");
  if (contract.gates?.deliveryState?.consumerAccepted !== false)
    errors.push("contract must not infer consumer acceptance");
  for (const gate of contract.permissions?.humanGates ?? [])
    if (!HUMAN_GATE_IDS.includes(gate)) errors.push("contract unknown human gate " + gate);
  if (!Array.isArray(contract.permissions?.forbidden) || !contract.permissions.forbidden.length)
    errors.push("contract permissions.forbidden must not be empty");
  if (!Number.isFinite(contract.budget?.maxAttemptsPerTicket)) errors.push("contract budget missing");
  if (!Array.isArray(contract.stopConditions) || !contract.stopConditions.length) errors.push("contract stopConditions missing");
  return errors;
}

export function renderAgentContractText(contract) {
  const d = contract.decision;
  const lines = [
    "Workbench · Agent 执行契约（" + contract.contractVersion + "）",
    "状态：" + contract.status + "。这是只读执行指导，不是授权，也不是任务事实来源。",
    "",
    "目标：" + contract.target.path + " @ " + contract.target.baseSha +
      (contract.target.dirty === null ? "（Git 状态未知）" : contract.target.dirty ? "（工作树有改动）" : "（工作树干净）"),
    "Workbench：" + contract.workbench.runtime + " " + contract.workbench.version + " · " + contract.workbench.root,
    "需求：" + contract.requirement.status.toUpperCase() +
      (contract.requirement.refs.length ? " · " + contract.requirement.refs.join(", ") : "") +
      (contract.requirement.ledger ? " · 总账 " + contract.requirement.ledger.path + (contract.requirement.ledger.exists ? "" : "（缺失）") : ""),
    "任务：" + contract.route.task.id + " · 类型 " + contract.route.type + " · Tier " + contract.route.tier.id +
      " · 模式 " + contract.route.mode,
    "主工作流：" + (contract.workflow.id ?? "UNKNOWN") + " · 安装状态 " + contract.workflow.installState +
      (contract.workflow.reason ? " · " + contract.workflow.reason : ""),
    "当前阶段：" + (contract.stage ? contract.stage.index + "/" + contract.stage.total + " · " + contract.stage.id + "（" + contract.stage.basis + "）" : "无"),
    "证据：" + (contract.evidence
      ? contract.evidence.source + " · " + contract.evidence.identityStatus +
        (contract.evidence.stale ? " · 过期（旧 SHA）" : "") + " · 阶段门禁 " + contract.gates.stageGate.state
      : "未导入（阶段完成状态未证明）"),
    "",
    "决策：" + d.type + " — " + DECISION_MEANINGS[d.type],
    ...(d.reasons ?? []).map(r => "  - [" + r.code + "] " + r.message),
    d.nextAction ? "下一步：" + d.nextAction : null,
    d.nextCommand ? "命令：" + d.nextCommand : null,
    "",
    "停止条件：" + contract.stopConditions.join("；"),
    "人类 Gate：" + contract.permissions.humanGates.join(", "),
    ""
  ].filter(x => x !== null);
  return lines.join("\n");
}
