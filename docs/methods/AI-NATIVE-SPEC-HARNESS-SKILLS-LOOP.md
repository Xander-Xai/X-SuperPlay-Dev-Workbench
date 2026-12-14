# AI-Native Spec-Driven Harness & Loop Engineering

> 中文：**AI 原生规格驱动的 Harness–Skills–Loop 全栈工程范式**
>
> **定位**：X-SuperPlay 的本地综合方法名称（local synthesis），并非 Matt Pocock、OpenAI、Anthropic 的联合产品、行业标准或招聘企业的官方名称。适用于 Claude Code / Codex / OpenCode 等 Coding Agent 驱动的真实产品开发。
>
> **权威边界**：本文件是 Workbench 的**方法入口与实施映射**，不是第二条生命周期、第二套安全 Gate、自动运行器或可替代项目本地规则的规范。权威为 `src/catalog.mjs` 的 11 stages / 13 task routes / Profiles、`src/routing.mjs`、证据模型与目标仓库 `AGENTS.md`/`CLAUDE.md`。
>
> 状态：`METHOD_DOCUMENTED_AND_ROUTED`；真实项目端到端试点 `NOT_RUN`；独立 Harness/Loop Runner `NOT_IMPLEMENTED`。文档存在、CLI 能显示，不代表第三方 Skill 已安装、Agent 已执行或产品已发布。

## 1. 一句话定义和完整路径

先确认**可观察、可验收的产品结果**，由 Spec/AC 固定边界；用 Skills 表达可复用过程，用 Harness 提供 Agent 可读上下文、受限工具、测试/评测反馈；每次只对一个批准的纵切任务执行**有界循环**；以真实 UI→API→业务逻辑/Agent→数据的证据证明产品，再由人控制合并和发布。

```text
原始需求/市场信号
  ↓ 需求有效性与授权（UNKNOWN 可以拒绝启动）
Discovery / Grill：目标用户、场景、非目标、风险和约束
  ↓
Spec + AC + negative cases + evidence plan
  ↓
Tracer Tickets：依赖图、纵向切片、每卡预算/停止条件
  ↓
Skills：按阶段选择候选过程，核查实际可用/授权
  ↓
Harness：仓库当前事实 + 可用工具 + 沙箱/权限 + checks/evals + trace/feedback
  ↓
Bounded Loop：选一张卡 → baseline → test/repro → smallest diff → verify → review → record
  ├─ AC+Standards 满足：形成可复验提交和 PR
  ├─ 新证据/新假设且预算内：同卡重试
  └─ 无授权/无新证据/风险/预算耗尽：STOP + 阻断记录
  ↓
Full-stack demonstration → independent review → authorized merge/release → observe → postmortem
  ↓
项目证据 → 跨任务/项目复用 → 经过评审的 Pattern/Skill 晋级候选
```

### 不可混淆的五个组件

| 组件 | 定义 | 输入 / 输出 | **不**意味着 |
|---|---|---|---|
| **Spec-driven** | 先确定可观察完成标准，拒绝纯提示词“做完了” | 需求→Spec、AC、负例、验证方法 | 所有需求都要冗长 PRD |
| **Skills** | 按需加载、可版本化的过程知识（`SKILL.md` / references） | 阶段与任务→候选 Skill→实测回执 | 安装即成功；Skill 赋予权限 |
| **Harness Engineering** | 围绕 Agent 的工程环境：上下文、工具、沙箱、约束、验证、反馈 | 仓库事实/权限/工具→可复现执行面 | 仅换个 System Prompt；自动具备生产访问 |
| **Loop Engineering** | 任务状态、验证反馈和止损策略控制迭代 | 单任务、失败证据、预算→PASS/BLOCKED/STOP | 无限自主重试；“循环”即 Ralph 插件 |
| **AI-native full-stack** | 把验证贯通界面、后端、权限、数据、模型/工具、用户使用 | 实际运行路径→测试/演示/交付证据 | 本地 Mock 证明真实 Provider 或生产可用 |

**区分**：Skill 是“怎么做”；Harness 是“在哪些真实约束与反馈中做”；Loop 是“失败后是否、何时及怎样再试”。工程主体仍是可验证的产品结果。

## 2. Workbench 的唯一集成落点

| 范式步骤 | 现有权威模块 | 用法 / 输出 | 现状 |
|---|---|---|---|
| 需求分流与判断 | `src/catalog.mjs`, `src/routing.mjs`, `docs/PLAYBOOK.md` | 选择 SaaS / enterprise / mini-program / mobile、new/existing、task、Tier、AI/RAG/Agent | 已有 |
| Discovery、Spec、AC | AI Hero `/grill-with-docs`、`/to-spec`；Spec Kit `/speckit-specify` | Scope / Non-goals、Given–When–Then、权限负例及证据计划 | 上游原生 Spec / AC |
| Tracer Tickets / 架构 | AI Hero `/to-tickets`；Spec Kit `/speckit-plan`、`/speckit-tasks` | 每张卡竖切 UI→API→data、blocked_by、验证/预算/回退 | 上游原生 Tickets / Tasks |
| Skills 选择与安装 | `src/oss-first.mjs`, `tools/oss-install.mjs`, `xander upstream` | 阶段路由、固定版本、dry-run、受控安装、锁/恢复 | 已有；不再内置候选 Skill |
| Harness 预备 | `tools/project-probe.mjs`, `src/handoff.mjs`, `docs/AGENT_SKILL_LOAD.md` | HEAD/dirty、指令、最小上下文、工具/权限、真实测试命令 | 部分实现；无独立 Harness 守护进程 |
| Bounded Loop | `src/handoff.mjs`, `docs/PLAYBOOK.md` | 单任务、每假设最多两次无增量修复、双轴审查、STOP | 文档/模板约束；无自动 Loop Runner |
| 验证与证据身份 | `src/evidence.mjs`, `src/evidence-identity.mjs` | VERIFIED/UNKNOWN 等严格区分、项目/构建身份 | 模型已实现；未接入全部真实 CI/发布链 |
| RAG/Agent 交付 | `src/playbooks.mjs`, `docs/PLAYBOOKS.md` | Golden Set、Tool/State/Authorization/HITL、真实 Provider Eval | 方法可用；真实试点未验收 |
| 发布与升级 | `src/git-workflow.mjs`, `docs/CONTRACT_ALIGNMENT.md` | PR、独立 Review、Release/Consumer evidence、跨项目 Pattern 晋级 | 部分实现 |

**使用顺序**：`xander recommend --task <id>`（选出唯一主工作流）→ `xander upstream plan ...` → `xander status --target <dir>`；方法导航可用 `xander method` / `xander task` / `xander playbook`（未全局注册时可用 `node <workbench>/tools/xander.mjs ...`）。本方法**不能**绕过 11 阶段路由或再产生一套自定义 Gate。

## 3. Spec → Tickets → Skills → Harness → Loop 操作规程

### A. Demand / Discovery（借鉴 grill-with-docs / Spec Kit clarify）

- 写清：谁遇到什么问题、真实证据是什么、当前流程、成功指标、关键约束、业务负责人及数据/代码授权。
- 区分：已验证客户需求 / 未验证市场信号 / 招聘 JD 推断 / 个人学习题材。后二者标 `ENGINEERING_HYPOTHESIS`，不冒充客户验收。
- 只追问会阻断本张任务卡的事实；无法核实就保留 `UNKNOWN`，不自动扩大作用域。
- **需求质询（Grill Me）与上游映射**：明确、低风险的小任务直接走 `direct`；复杂、模糊或高风险任务先只读核实仓库现状、已有证据与约束，挑战未证明的假设，每轮聚焦一个阻断问题并给出推荐方案与取舍，待目标、非目标、AC、权限、风险、预算与停止条件确认后再实施。在原生工作流中，**AI Hero** 对应 `/grill-with-docs`（或 `/grilling`），**Spec Kit** 对应 `/speckit-specify` 后按需执行 `/speckit-clarify`（不额外重建独立需求状态机）。

### B. Spec / AC（借鉴 to-spec）

至少明确 Goal、Non-goals、数据/权限边界、主流程、负例、可运行验证与通过阈值。AC 要逐项写明 Given/When/Then；对于模型功能另列真实 Provider/数据集版本、指标与不可验证项。未经 Owner 授权不更改批准的 AC。

### C. Tracer Tickets 与跨会话对齐（借鉴 to-tickets）

每张卡为**垂直切片**，而不是“先完成全部前端”之类的横向模块。记录 `ticket_id`、`base_sha`、`blocked_by`、AC 对应、文件边界、允许/禁止动作、风险、测试命令、预计证据、预算、停止条件、回滚、Review 责任。一次执行窗口只有一张 Active Ticket；前置依赖不满足不得进入实现。

跨会话恢复优先复用 Git（`HEAD` / dirty / 开放 PR）、项目已有 ADR、`xander status --target <dir>` 与上游原生目录（AI Hero `.scratch/<feature>/` 或 Spec Kit `specs/<n>-<feature>/`），先对齐**版本目标、Non-goals 与当前唯一切片**，不把偶发改进直接扩成架构重构，也不另建重复的 `NOW.md` 状态系统。

### D. Skills 的明确边界

本仓 `SKILLS` 为只读能力映射（`TAXONOMY`）：
`project-discovery → specification → implementation-plan → verification → code-review`，按需叠加 `architecture`、`systematic-debugging`、`documentation-sync`。

旧的内置 `skills/` 与 `tools/skill-kit.mjs` 已于 2026-12-01 退役；实际安装只通过 `xander recommend` + `xander upstream plan/install` 选用一个固定版本上游工作流（如 AI Hero 的 `grill-with-docs → to-spec → to-tickets → implement / tdd → code-review` 或 Spec Kit `/speckit-*`）。先查看 [固定版本来源](UPSTREAM-SOURCES.md)，核实许可证与供应链边界；文件存在不等于 Agent 已加载（`AGENT_DISCOVERY`）。

### E. Harness Contract（必须在目标产品仓核对）

| 维度 | 最低要求 | 失败处理 |
|---|---|---|
| Freshness | target path、branch、exact HEAD、dirty 状态、最新项目规则 | HEAD 漂移重做基线 |
| Context | 只读 `README/AGENTS/CLAUDE`、当前 Spec/Ticket、相关模块/测试、接口契约 | 无法确定时 `UNKNOWN`，不索要整仓敏感文件 |
| Permissions | 允许读/写范围、禁止动作、外部写入审批、密钥/客户数据边界 | 越权立即停止，不能靠 Prompt 自我授权 |
| Sandbox | 独立分支/worktree，最小环境和数据，受控网络/工具 | 依赖/环境不可用则 `BLOCKED` |
| Verification | 项目真实 test/lint/typecheck、负例、集成探针；RAG/Agent 另需 eval/trace | Mock、静态扫描、CI 和消费者验收分层报告 |
| Observability | 失败输入、工具调用轨迹、耗时/成本、脱敏日志、前后对比 | 无复现或无反馈时禁止盲试 |
| Recovery | 最小可逆 diff、可观测回滚、冲突/数据迁移说明 | 发现不可逆影响先求审批 |

**Harness 合格条件**：至少存在一条可运行的反馈路径，而非只存在测试名称；高风险跨权限/支付/发布动作必须有实际阻断手段。不提供测试/执行授权时允许完成规划，但不得把规划标成“已开发验证”。

### F. Bounded Loop（借鉴 Ralph 的反馈思想，非无限循环）

```text
input: approved Ticket + frozen ACs + base SHA + permissions + iteration budget
if dependencies unresolved or permissions missing: STOP/BLOCKED
while budget remains:
  assert HEAD/scope/current task still valid
  reproduce one failing AC (or name why NOT_RUN)
  implement smallest authorized change
  run exact permitted checks; retain commands, exit codes and redacted outputs
  independent review in two axes: Spec (ACs) and Standards (quality/security)
  if all required acceptance checks evidenced: STOP -> REVIEW_READY
  if scope/authority/secret/safety/irreversible risk or budget exceeded: STOP -> BLOCKED
  if failure repeats without changed hypothesis or new evidence: STOP -> INVESTIGATE
  update hypothesis and evidence, consume one attempt; continue same Ticket
end -> STOP/BLOCKED; never auto-promote UNKNOWN to PASS
```

默认指导预算：**每个失败假设最多 2 次没有新证据的修复尝试**；它是建议性上限，不能代替项目负责人对任务、成本、时间预算的明确批准。每一步记录 `attempt`、`hypothesis`、`command`、`result`、`new_evidence`、`diff`、`remaining_budget`。无授权/密钥风险/明显重复失败/需求漂移均可提前 STOP。禁止默认启动无人监管、无限制的 Agent 循环。

### G. Product Demo / Review / Release

- 纵向演示 UI→API/鉴权→工具/RAG/Agent→存储/结果，记录视频/截图或真实测试回执（不得伪造）；覆盖空态、失败、超时、越权、重复操作、恢复。
- Spec 评审与 Standards 评审分别给结论。仅 `MAINLINE_BLOCKER` 阻断当前主线，但安全/权限问题不能被错误降级。
- `PR merged ≠ staging deployed ≠ production released ≠ consumer accepted`；受控发布需要版本身份、授权与回滚证据。
- 复盘优先改进测试、Gate、模板或上下文；**跨两个真实任务/项目重复有效**后再提出自有 Skill 晋级，不凭一次 Demo 认定 REUSABLE。

## 4. Agent/使用者快速入口

**学习原理**：[上游固定版本与许可证边界](UPSTREAM-SOURCES.md)；**产品/Agent 设计**：[AI 原生产品与 Agent 架构设计模板](AI-NATIVE-PRODUCT-AGENT-DESIGN.md)；**技能工厂**：[Skill Engineering Factory 与 Code Expert Skill 示例](SKILL-ENGINEERING-FACTORY.md)；**动手实践**：[真实项目试点指南、模板与验收表](PROJECT-PILOT.md)；**角色与验收**：[需求守护与独立验收（角色协议、合同/回执模板、停止纪律）](REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md)。其他工程手册 [真项目 SOP](../PLAYBOOK.md)、[RAG/Agent Playbook](../PLAYBOOKS.md)、[Git 工作流](../GIT_WORKFLOW.md)、[治理对齐及未实现项](../CONTRACT_ALIGNMENT.md)。

```bash
xander recommend --task feature
xander method
xander method sources
xander method pilot
xander method design
xander method skills
xander task feature --type=saas --tier=B
xander playbook agent
```

**注意**：`method` 只打印仓库中的本地文档；以上命令均离线只读，不安装外部 Skill，也不启动 Agent 自动开发。

## 4.5 2026-11 对齐补充

- **`intent.md` 先于 `spec.md`**：问题、预期结果、影响面、约束、开放问题。`spec.md` 与 intent 冲突时先更新 intent。
- **Advisory skill vs deterministic hook**：Skill 让违规变少，hook 让违规近乎不可能。能自动阻断的检查（密钥、禁止路径、必需命令）不要只写在文档里；不能自动化的判断才留给 Skill。
- **plan mode 默认**：先写计划与 AC，人类批准范围、命令与预算，再执行。
- **eval-in-CI**：用 20–50 个真实任务做回归，prompt/model 变更必须附前后评测数字。
- **人工生产门**：合并、发布、生产访问、权限、花费、破坏性动作必须由人类批准；agent 不能自批。
- **六阶段只是视图**：Plan/Design/Build/Test/Deploy/Maintain 映射到 11 阶段，见 [METHOD.md](../METHOD.md)。

## 5. 范式真实落地的证据门槛

- `METHOD_DOCUMENTED_AND_ROUTED`：本仓库有入口、映射、固定来源、示例及 CLI/测试。
- `HARNESS_READY_FOR_TARGET`：某个真实产品仓经过只读基线、上下文、执行权限、反馈命令/日志检查。
- `LOOP_EXECUTED_WITH_EVIDENCE`：至少一张已批准任务卡真实执行，失败/成功及停止规则有可复核回执。
- `PROJECT_DEMO_VERIFIED`：完整产品路径测试；Mock 和真实 Provider 证据分开。
- `CONSUMER_ACCEPTED` / `PRODUCTION_PROVEN`：必须另有消费者和生产证据；Workbench 的文档/CI 绝不自动提升此状态。

本仓目前仅能通过本地文档、CLI、仓库 CI 证实第一层的**方法落盘与导航集成**；后四层需在真实产品仓由当次证据逐级证明。独立 Harness/Loop Runner、自动的单任务锁、Scope Lock、跨项目知识晋级索引仍是明确缺口，不因为本文存在而宣称完成。

## 追加操作规程：防漂移、任务追踪与可信完成（2026-12-07）

来源及覆盖对账见 [调研记录](../research/2026-12-07-evidence-driven-vibe-coding.md)。本节细化既有 Spec/Ticket/Harness/Loop，**不新增生命周期、Runner、任务存储或主工作流**。

### 1. 从聊天交接改为工程契约交接

Owner 确认目标、范围、非目标、AC、预算和停止条件后，持久化在项目已有原生工件中；README 是导航，不是重复的任务事实源。

| 工件 | 唯一责任 | 变更权限 |
|---|---|---|
| AGENTS.md / 项目规则 | 执行入口、权限、安全与验证约束 | Owner 审批关键规则 |
| Intent / PRD | 用户、问题、价值、范围与非目标 | Owner 确认 |
| spec.md / 原生 Spec | 可观察行为、稳定 REQ/AC ID、负例、非功能约束 | 受控变更 |
| plan / ADR | 技术方案、依赖、取舍、回滚 | 授权范围内调整，重大决策审批 |
| tasks.md / 原生 Issues / 已有治理总账 | 唯一任务状态、依赖、问题 ID、下一步 | 执行者记录、审核者验收 |
| 测试 / Eval | 业务断言、验收与负例 | 开发测试可迭代；保护批准的验收 |
| 原始 Evidence / Release receipt | 命令、退出码、SHA、配置、轨迹、部署、用户验收 | 实际工具、reviewer、Owner 产生 |

按已选择的 AI Hero / Spec Kit / direct / specialist 原生机制复用。存量项目已有批准的治理总账时继续原地更新；不要复制平行 Spec、tasks、NOW 或另起 v2/v3。Git 保存变更历史；外部私有证据用稳定索引，公开仓不含客户、求职、密钥或私有治理材料。

### 2. 需求追踪与变更控制

在原生 Spec/任务/Issue 的现有字段中维护 REQ/AC → Ticket/发现 ID → test/eval → evidence → disposition（RTM）。不是新任务数据库；小任务可用一行映射。示例均未执行：

| REQ / AC | Ticket | 验证 | 证据 / 状态 |
|---|---|---|---|
| REQ-001 / AC-01 登录 | T-01 | 浏览器主流程 | NOT_RUN |
| REQ-002 / AC-02 租户隔离 | T-02 | 独立主体越权负例 | NOT_RUN |
| REQ-003 / AC-03 订单写入 | T-03 | API + 真实测试库状态 | NOT_RUN |
| REQ-004 / AC-04 重复回调无重复副作用 | T-04 | 并发及重放测试 | NOT_RUN |
| REQ-005 / AC-05 备份可恢复 | T-05 | 实际恢复演练 | NOT_RUN |

每轮开始读批准的目标、基准 SHA、当前唯一可执行任务、依赖及上一轮证据；HEAD/Spec 变化则重新对齐。每轮结束逐 ID 记录新增证据、原状态→新状态、候选 SHA、残余风险与下一步。未触及 ID 保持原状态，关闭后回归则重开而非删除历史。最终逐条对账，不只验收最后一轮。

新发现先分类：范围内缺陷或实现调整关联原任务；范围外优化登记候选，不自动扩张；改变目标、非目标、验收标准、强制 Gate 或风险接受，提出变更申请（理由、证据、影响 ID、成本、风险、回滚），Owner 批准才更新基线及追踪关系。执行报告无权改变目标，ChatGPT 规划亦受此约束。Spec Kit analyze/converge 辅助查缺，不自动批准新范围。

### 3. 验证不是自我总结

按 [协作规则](../COLLABORATION.md) 与 [试点 SOP](PROJECT-PILOT.md) 实施四层：确定性检查、独立审查、真实系统验证、Owner/消费者验收。沿用现有证据模型与原生任务状态：写者可提交证据，任务复选框不代表 VERIFIED；证据不完整保持 NOT_RUN/UNKNOWN/BLOCKED；Reviewer 核验后按项目规则晋级。测试、CI、预发、发布、消费者验收不可互替。

防止虚假完成：保护已批准验收用例、标签、阈值和分母；开发测试迭代与验收测试变更分开；检查删除/跳过/弱化断言、硬编码样例、Mock 代真实依赖、测试身份错误、过期日志。用独立负例、故障注入、必要时留出测试或变异测试确认测试能失败。高风险 AI Eval 用冻结集、独立业务 Oracle、真实 Provider 与原始轨迹，保留失败、人工审核与模拟环境边界。证据绑定精确 SHA、环境、数据/配置/构建身份，哈希只证明字节一致，不证明执行。无法运行不可声称通过。

### 4. 最短执行入口（示例指令，不是新 Skill）

> 读取项目规则、批准的 Spec/原生任务清单、最近验收证据与 Git HEAD。执行依赖满足的当前最高优先级获授权 Ticket；不重新制定目标或降低 AC。按已有有界 Loop 实现、实际验证、独立审查，保存原始证据并原地更新权威状态。通过门禁后仅推进获授权任务；需求变更、敏感/不可逆操作、外部阻塞或预算耗尽时停止请求决策。

低风险单 Agent + 自动检查；中风险 writer + 独立 reviewer；复杂高风险 planner + writer + evaluator。可用同模型隔离会话或不同模型，不以 Agent 数量衡量质量。ChatGPT 用于调研、挑战需求、重大决策及疑难分析，不是每个 Ticket 的消息中转。

## 工程工件生命周期：保留有效知识，淘汰过程噪声

本节补足同一原生工作流的交付后处理，不增加新阶段、任务数据库、全局索引系统或强制目录。先问新文件是否有独立读者/职责、是否已有权威位置、保留到何时、是否可复现；默认更新原文档或 Issue/PR，不生成每轮总结、重复方案、v2/v3 状态文件。

| 工件类型 | 默认处置 | 关闭时必须核查 |
|---|---|---|
| README、当前架构/API/操作/安全文档 | 当前有效，原地更新、按读者导航（教程/操作/参考/解释） | 命令、行为、版本、链接与实际代码相符 |
| 项目规则、AGENTS/CLAUDE、Spec/业务契约 | 当前权威，简短且可发现；重大变更受控 | 不存在并行权威、冲突规则或旧约束 |
| ADR | 有长期解释价值则保留 | 决策变更由新 ADR 替代，双向链接，不抹去历史 |
| 本轮 PRD/plan/tasks/差量 Spec | 活动期间保留；验收后按原生流程及保留策略收口 | 当前行为/AC、未完任务、决策、证据索引已同步 |
| 审计、评审、验收及缺陷报告 | 发现关联原 ID；持续更新已有问题记录 | 结论、例外、复现及证据可追溯；不是每轮新文档 |
| 原始日志、轨迹、评测/压测、截图、构建产物 | 按身份、隐私和保留要求存目标项目或私有证据库；可再生缓存临时存放 | SHA/配置/时间/哈希/访问位置、保留期、实际恢复；敏感数据不得公开 |
| 重复草稿、无效临时脚本、缓存、过时快照 | 有依据且授权后合并、移出活动上下文或删除 | 不含唯一证据、待办、历史承诺；检查引用、备份及可恢复性 |

采用 docs-as-code：同一行为变更优先同 PR 更新现行文档及测试；自动生成接口/schema/报告仅维护源与生成命令，明确生成物策略，避免人工双写。README 只给入口；用项目现有索引导航，不另建每个文件的注册表。若需要盘点，在现有 Ticket/治理总账列文件路径、职责、当前/历史/临时、消费者、引用、替代项及处置理由；不要求给所有文件补 frontmatter。

SDD 交付后策略须事先明确：Spec Kit 可选长期规格（持续维护或新增变更记录，按该项目约定）或仅交付期规格（验收后将长期行为、决策、AC 与证据落入当前文档/测试，再按策略归档或移除已完成目录）；AI Hero 复用原生 issue/.scratch 状态，关闭后保留需要的证据及长期知识；OpenSpec 的 active change→同步当前行为→archive 只作为设计参考，不增加第三工作流。固定安装版本未必提供新命令，先核实宿主。已有活跃治理总账不得因收口而删除未解决 ID。

选择时区分两个问题（[Spec Kit 官方保留模型](https://github.com/github/spec-kit/blob/main/docs/concepts/spec-persistence.md)）：哪些规格长期有效，以及保留的规格怎样演进。Flow-back 允许工件相互反馈但必须对账；Flow-forward 将完成的 feature 记录冻结、新变更独立记录；Living spec 先更新批准的规格，计划/任务按需重新派生，保留重要决策理由。推荐单人项目优先维护简洁的现行契约，按实际审计要求保留历史；这是项目约定而非强制 CLI 模式，不改已有原生流程。目录仅示例：根 README/AGENTS，现有 src/tests，docs 下按架构/ADR/指南/必要 history 分组，原生 spec/tasks 保持原路径，scripts 仅存有消费者的脚本，大型敏感证据放受控仓外位置。不要为形式统一迁移全仓。

关闭时按保留→合并→归档→删除顺序决策（并非每份都要执行四步）：盘点与引用/权限/保留义务核查 → 将唯一长期知识及未完事项同步到现有权威位置 → 对历史快照标注版本、日期、替代链接或移到既有历史区（不进入默认 Agent 加载/用户文档）→ 对大型、不可重建/敏感证据私有保全并验证可恢复 → 审批后移除真正无价值的重复或过期工件 → 检查链接、任务覆盖、运行/生成命令与 Git diff。Git 能恢复已提交且可访问的历史，不保证未跟踪文件、过期 CI artifacts 或历史清理后可恢复；CI artifact 默认保留期通常为90天，必要长期证据不能仅依赖它。保留期由业务、合同、隐私、审计与复现成本决定；可再生产物可用短期策略，关键证据至少覆盖承诺/支持期，不机械设置通用天数。敏感信息按授权删除/轮换，法律留存与历史重写另行审批。

Agent 指令同样需要生命周期：AGENTS/CLAUDE 根文件仅保留稳定工程原则、入口、必须遵守的安全约束与关键命令；模块规则按路径/任务加载（以 host 实际机制为准），长参考、过往审计、历史状态按需读取，不自动塞进每轮上下文。新规则先判断是一次性任务、知识更新还是可重复风险；重复问题优先修复测试/CI/类型/权限等反馈机制；合并同义、移除失效规则/Skill/工具，保留必要安全边界。检查冲突、host 实际发现与有效版本，不以规则数量或字数做硬指标。历史证据可搜索但不作为当前行为权威。无需为此引入 RAG/向量数据库或 Agent 记忆平台。
