# AI-Native Full-Stack Delivery · 方法视图

本文件是 `src/delivery.mjs` 的人类可读导航。它**不是**第二套生命周期：11 阶段、任务路由、Profiles 与证据模型仍是唯一权威（见 [ARCHITECTURE.md](ARCHITECTURE.md)）。

本文件与 `docs/methods/` 的关系：`docs/methods/` 是完整方法文档（范式、上游来源、灯塔试点、AI 产品/Agent 设计、Skill 工厂）；本文件是其上的**机器可读兼容视图**（8 宏阶段 / 18 活动 / 交付 Gate）。`xander method` 同时服务两者。

完整学习体系（18 活动知识、阶段到 Skill 矩阵、可复制提示词、四类产品指南、L1–L6 学习路线）见 [docs/learning/START-HERE.md](learning/START-HERE.md)。

## 三层关系

~~~text
8 宏阶段 G0–G7      （汇报 / 学习视图）
        │ 映射
18 项详细活动 A01–A18 （操作视图）
        │ 映射
11 权威阶段           （唯一状态机，src/catalog.mjs）
        │
        ▼
证据模型 + 商业交付状态（CODE_TESTED → … → CONSUMER_ACCEPTED）
~~~

校验由 `validateDelivery()` 完成，并已接入 `validateCatalog()` / `npm run check`：

- 8 宏阶段恰好覆盖 11 阶段一次，无孤儿、无重复权威。
- 18 活动覆盖全部 11 阶段；每项有且仅有一个主用 Skill。
- 宏阶段顺序固定，无循环。

## 六阶段对照（只读视图）

Anthropic《AI-Native SDLC Playbook》的六阶段是交付视图，不是第二套生命周期。机器可读定义在 `src/delivery.mjs` 的 `SDLC_CROSSWALK`：

| 六阶段 | 产物 | 11 阶段 | 活动 |
|---|---|---|---|
| Plan | `intent.md`、`spec.md` | intake / discovery / specification | A01 / A02 / A04 |
| Design | `adr/NNNN-*.md`、`api-contract.yaml` | architecture | A03 / A05 / A06 |
| Build | `plan.md`、`tickets.json`、`commit`、`test-output.txt` | planning / implementation | A07–A11 |
| Test | `test-report.md`、`e2e-report.md`、`review.md`、`evidence.json` | verification / review | A12 / A14 |
| Deploy | `release-receipt.md`、`changelog.md` | release | A16 |
| Maintain | `ops-log.md`、`incident-ledger.md`、`postmortem.md` | operation / postmortem | A13 / A17 / A18 |

六阶段合起来必须覆盖全部 11 阶段；`validateDelivery()` 会检查。详见 [2026-11-01 六阶段对照](research/2026-11-01-ai-native-sdlc-alignment.md)。

## CLI

~~~bash
xander method                 # 默认打印完整方法文档 overview
xander method activities      # 列出 8 宏阶段与 18 活动
xander method activities --json
xander method A04             # 查看单项活动全部字段
xander method A04 --json
xander method --template      # 生成 Markdown 矩阵模板
xander method matrix          # 11 阶段 × 宏阶段 × 活动
xander matrix --json
xander delivery --json        # 交付状态、Loop、Ticket 契约、四路线、AI Overlay、六阶段 crosswalk
xander route-pack [type] --json # 路线包：开工前检查、11 阶段流程、Gate、负例、Skill 侧重
xander skills-matrix --json   # 本地/外部 Skills 与验证层
~~~

## 每项活动包含什么

| 字段 | 含义 |
|---|---|
| `id` / `name` | A01–A18 |
| `stages` | 映射的权威阶段 |
| `knowledge` | 必备工程知识 |
| `inputs` | 前置条件与输入 |
| `humanDecisions` | 人类负责的决定 |
| `agentOperations` | Agent 可执行的操作 |
| `primarySkill` / `alternateSkills` | 主用 / 替代能力（能力映射，14 项 `TAXONOMY`；不是已安装 Skill） |
| `skillNote` | 来源、许可与验证状态 |
| `tools` | CLI / 工具 / 框架 |
| `outputs` | 可审查工件 |
| `happyPath` / `negative` | 正常路径 / 负向验收 |
| `stopConditions` | STOP / BLOCKED |
| `deterministicControls` | 可升级为确定性检查的控制 |
| `greenfield` / `brownfield` | 两种入口的特殊要求 |

## 有界执行环

`PREPARE → RED → IMPLEMENT → GREEN → REFACTOR → VERIFY → REVIEW → RECORD → STOP_OR_NEXT`

终止状态映射到既有证据状态，额外原因写入结构化 `stop_reason`：

| 终止状态 | 证据状态 |
|---|---|
| VERIFIED | VERIFIED |
| BLOCKED | BLOCKED |
| HUMAN_REQUIRED | BLOCKED |
| NO_PROGRESS | UNKNOWN |
| BUDGET_EXCEEDED | UNKNOWN |
| SECURITY_STOP | BLOCKED |
| SCOPE_DRIFT | BLOCKED |

初始参数：单 Ticket 最多 3 次尝试、Review-Fix 最多 2 轮、单执行窗口 1 个活动 Ticket。保守值，可收紧不可放宽安全边界。

## Ticket Harness 契约

`xander method` / `xander delivery --json` 暴露字段；契约字段定义在 `src/delivery.mjs`：

`ticket_id, spec_id, base_sha, accepted_AC, blocked_by, allowed_files, allowed_commands, forbidden_actions, negative_tests, iteration_budget, time_budget, external_cost_budget, stop_conditions, rollback, evidence_paths, reviewer`

状态：`CONTRACT_DEFINED_NOT_RUNTIME_ENFORCED`。字段已定义；Ticket 由选中的上游工作流原生生成，工作台不再生成模板。**工具层强制（文件锁、命令白名单执行）尚未实现**。

`src/delivery.mjs` 的契约字段同时保留 camelCase 与 snake_case 键；`test/delivery.test.mjs` 断言 16 个 `TICKET_CONTRACT_FIELDS` 全部存在，防止契约漂移。

## 商业交付 Gate

| 状态 | 含义 | 不能被谁替代 |
|---|---|---|
| `CODE_TESTED` | 对最终代码真实执行测试 | 不等于 CI / 部署 / 验收 |
| `CI_VERIFIED` | 目标 SHA 的远端必需检查成功 | 不等于预发 / 发布 / 验收 |
| `STAGING_VERIFIED` | 预发环境主路径与迁移通过 | 不等于生产发布 |
| `RELEASED` | 真实部署或商店发布有平台回执 | 不等于用户验收 |
| `CONSUMER_ACCEPTED` | 真实消费者按 AC 验收 | 不可由自动化替代 |

## 四路线与 AI Overlay

- SaaS / 企业 / 小程序 / APP 的覆盖清单见 `PLATFORM_BRANCHES`，与 `ROUTE_SOPS` 一一对应。
- 每条路线的**开工前检查、11 阶段流程、Gate 的阶段归属、负例与 Skill 侧重**见 `src/route-packs.mjs`，人读版由 `npm run routes:docs` 生成到 `docs/routes/`。开工前检查是 PREFLIGHT，不是第 12 阶段。
- AI Overlay（LLM / RAG / Agent / 多 Agent / 自动化工作流 / AI-native UX）**不能绕过底层平台权限 Gate**。
- AI 能力需要 `eval`、`integration-probe`、`review`；假模型、静态扫描、CI 通过不能替代真实评测。

## Skills 选择

- `SKILLS` 是只读能力映射（14 项，`TAXONOMY`），不是已安装或已验证 Skill。
- 实际执行入口是 `xander recommend` + `upstream install`：一次任务只选一个固定版本上游工作流（AI Hero / Spec Kit）；专项任务复用项目已有工具。
- 外部 Skills 仅由用户在 CLI 显式安装；网站不安装、不 Vendor。
- 许可证未知（`anthropics/skills`、`vercel-labs/agent-skills`）时禁止复制正文。
- 验证分层：`STATIC_CHECK → INSTALL → AGENT_DISCOVERY → AGENT_INVOCATION → REAL_PROJECT_EFFECT`，不可互相替代。

## 学习路径

`LEARNING_PATH` 绑定真实 Ticket：

- 0–30 天：一个真实可运行、可验证的 Web MVP。
- 31–90 天：企业业务系统 + Agent 工作流 + 可选小程序分支。
- 映射：市场需求 → 真实任务 → 能力缺口 → 最小知识学习 → Skill 辅助 → 代码实现 → 测试证据 → 复盘。
- 已有 Python / FastAPI / RAG / LangGraph 基础不重复学习。
- `learningPathTickets()` 把 30/60 天优先活动转成可审查的 Ticket 草案（`PROPOSED_NOT_READY` / `NOT_RUN`）；`xander delivery --json` 输出 `learningPathTickets`。

## 边界

- 本视图不新增 Gate、不自动安装 Skill、不提升任何证据状态。
- 真实测试、部署、验收留在目标项目仓。
- 三报告整合细节与未验证项见 [research/2026-10-31-ai-native-fullstack-synthesis.md](research/2026-10-31-ai-native-fullstack-synthesis.md)。

## 交付质量、追踪与完成判定（2026-12-07）

产品工程、Spec Engineering、Harness Engineering、Loop Engineering、Verification Engineering、Delivery & Operations 是互补能力层，映射现有 11 阶段。SDD（规范驱动，非 FDD 特性驱动）明确行为；TDD 验证实现、BDD/ATDD 验证业务与 AC、DDD 按需建模、CI/CD/DevSecOps/SRE 保障交付安全与运行；Skill 仅提供可复用过程知识。任何单一方法都不能证明完整商业交付。质量治理（Quality Governance）与工程卫生（Engineering Hygiene）是横贯这些能力的两个补充视角，合计八个理解视角，不增加第12阶段或第二套 Gate。文档/Spec 生命周期与最小充分实现分别归主方法和 Brownfield；在现有 Planning/Implementation/Review/Release/Operation/Postmortem 收口，具体见 Pilot。

执行详见 [防漂移契约](methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md)、[独立协作](COLLABORATION.md)、[18维风险检查](methods/BROWNFIELD-ENGINEERING.md)、[真实试点](methods/PROJECT-PILOT.md)。18 个质量维度不等于已有 18 项活动，也不新增 Gate；按既有 Profile 和任务风险选择。需求→AC→任务→测试→证据追踪、防篡改建议先在真实项目实施；Ticket 契约仍是 CONTRACT_DEFINED_NOT_RUNTIME_ENFORCED，不能把建议当工具强制能力。

以批准的交付目标决定停止：原型可只验收原型，求职演示不冒充生产，商业交付须达到约定的实际发布及消费者验收。既有五级交付状态不变。最终对账原始需求/发现及批准的剩余限制，验证候选源码与实际构建、发布身份，保留未执行与外部阻塞。

## 企业应用全生命周期与按目标裁剪交付（2026-12-28）

> 设计机制已定义；真实宿主执行、目标项目验收及业务价值仍需实际证据。本节复用 11 权威阶段、Profile、Tier、原生任务、Gate 与证据模型。七个业务视角不是新的阶段 ID；18 个质量维度只是候选检查库，不是固定任务数、不等于 A01–A18 活动。不存在必须做 18 项整改或 18 轮验收的要求。

### 从需求到价值的七个业务视角

| 视角 | 对应现有 11 阶段（可交叉） | 最小结果与推进条件 |
|---|---|---|
| 业务发现与需求验证 | intake / discovery | 实际使用者、现状流程/根因、需求来源、价值/成本、成功指标、非目标、授权；学习/市场假设与真实客户需求分开，价值不成立可停止 |
| 最佳实践调研与 PoC | discovery / architecture | GitHub、官方文档、论文、社交媒体/竞品线索；核实原始来源、版本、许可证、运行证据、适用性、维护与集成成本；比较 Build / Buy / Reuse / Simplify / Do Nothing；关键技术/数据/真实模型/集成假设先做最小可行实验，无法验证则保留风险或阻断 |
| 规格与技术设计 | specification / architecture / planning | 复用批准 Spec、术语/领域模型、ADR、接口/数据和非功能要求、稳定 REQ/AC、负例、验证方法、依赖、风险、预算和停止条件；决定交付目标和证据要求，不默认新增文档 |
| 工程开发与持续验证 | planning / implementation / verification / review | 一个原生主工作流；有界纵切实现、TDD/回归、双轴审查、CI、风险适用的架构/安全/性能门禁；质量左移，不等开发结束才发现设计问题 |
| 工程收尾与交付治理 | verification / review / release（必要整改回 implementation） | 按下述机制选择必需验证、核验已有证据、生成缺口任务、定向修复、独立复验、对账、冻结候选；并非已发布 |
| 业务验收与生产发布 | verification / review / release | 客户/业务人员 UAT 或约定的试点、真实系统集成、容量/SLO、权限/隐私、迁移、备份、灰度与回滚、Owner 发布授权及实际回执；UAT 可在预发进行，消费者验收与发布仍分别记录，不能以 Mock/CI 替代 |
| 运营维护与价值反馈 | operation / postmortem → intake/discovery/planning | 真实监控、SLO、成本、故障、支持责任、用户反馈、业务收益与下一轮经批准需求；内部演示/一次性脚本可按目标省略实际生产运营，不伪造运营效果 |

Matt Pocock Skills 作为已有 `ai-hero` 上游的研发实践，不重复实现。按实际固定版本、宿主发现/调用能力选择 `grill-with-docs`、`research`、`domain-modeling`、`prototype`、`to-spec`、`to-tickets`、`wayfinder`、`implement`、`implement-spec`、`tdd`、`diagnosing-bugs`、`codebase-design`、`code-review`、`improve-codebase-architecture`、`pr` 等候选；名称随版本变化，不以本清单为安装指令或已加载证明。已批准其他主工作流时恢复原工作流而非强制改选；`direct` 与 `specialist` 按需复用已有工具。上游引用见 [官方仓库](https://github.com/mattpocock/skills) 和 [采纳边界](methods/UPSTREAM-SOURCES.md)，实际安装以本仓固定版本为准。

角色可由 Antigravity 协调/主审、OpenCode 子代理实现/自测，也可用其他获授权宿主；宿主实际能力以回执为准。Workbench 定义规则与只读契约，不拥有运行时或调度器；主审协调依赖、隔离写入和独立复验，不用同一实现者自批高风险变更。Owner/业务方独立作范围、风险、UAT、合并、发布与预算决定。

### 自适应交付设计机制（Adaptive Delivery Review）

目标是从“开发完成”到“达到约定的交付状态”推导**最小充分任务集合**。适用于新项目、存量项目、单 Ticket、里程碑与完整版本；原有批准的交付目标、强制 Gate 和原任务 ID 不变。调用意图可只是“完成收尾并交付”，Agent 通过 [统一入口](AGENT_ENTRY.md) 获取当前契约，再按以下规则执行；不是新的 CLI、Skill 或新的状态机。

1. **固定上下文**：读取项目规则、批准需求/AC、原生任务或治理总账、实际技术栈及交付形态（脚本/库/CLI/Web/移动端/SaaS/AI 等）、base/candidate SHA、diff 与运行依赖、已有证据、环境/预算。确认目标：例如本地演示/可复现工程参考、版本发布、预发试点、真实运营；不能从“收尾”自动推断生产或授权。关键未知信息标 UNKNOWN，先澄清或做限定只读调查。
2. **推导义务**：以项目规则、合同/AC、既有 Profile/Tier/route、授权与不可放宽的安全/发布 Gate 为下限；加入目标真正需要的证据、变化影响（数据/权限/调用链/外部副作用/模型行为）、失败严重度、可逆性、真实用户与平台约束。变更小不等于低风险；未知风险不得直接视为不适用。项目类型不是固定清单的替代品。
3. **选择适用验证**：参考 [质量维度候选库](methods/BROWNFIELD-ENGINEERING.md#18-个质量审查维度与按风险选择2026-12-07)，可细分、合并、追加真实项目特有风险；同一测试覆盖多个义务只执行一次。使用现有 evidencePlan 适用性：REQUIRED（强制/目标必需）、RECOMMENDED（有收益但不阻断当前目标）、OPTIONAL（可选）、NOT_APPLICABLE（经事实说明无关）。对小任务可合并成一条简短选择及排除理由；不要求逐维生成 18 张表、18 个报告或 18 个 Ticket。必须保留所有适用强制义务及有依据的排除理由，未知/环境缺失/成本不足不是 NOT_APPLICABLE。已有通过证据仅在身份、影响范围、环境和口径仍有效且可核验时复用；过期或缺失证据保持 NOT_RUN/UNKNOWN/BLOCKED，不能复用旧 PASS。适用性与验证结果是两回事。
4. **生成项目专属收尾任务**：先核验而非先修改；仅对未满足的必需验证、已证实的阻断缺陷、以及明确批准的收尾优化创建/更新任务。每项在现有 Spec/Ticket/Issue/总账记录稳定 ID、原 AC/风险/Gate 引用、观察依据与适用性、交付结果、最小范围及依赖、实际验证命令/人工验收方式、证据位置与候选 SHA、责任/审查方、预算/停止条件、必要回滚。已有有效证据直接引用，不重复开发。可把多项验证放进同一 Ticket；无需处理的候选不生成任务，非阻断建议进入原待办，不自动升级为需求。
5. **有界执行与复验**：先批准超出现有授权的整改范围；执行者按依赖、权限与预算做小步修复/验证，确认的缺陷保留负例；主审复核原 AC、实际候选、验证结果及必要的独立性，回归只针对失败/变更影响；发现新风险则重新评估影响与适用性，必要时 Owner 决定，禁止静默降低门禁。
6. **最终收口**：原始 REQ/AC/发现全部对账；必需检查都有对应层级的真实证据、无未处置阻断缺陷；保留已批准残余限制、未验证能力、发布/UAT/运维边界与回滚。达到批准目标就冻结并停止；预算耗尽/无进展/外部阻塞未解决则按现有 STOP 决策报告，不能宣布成功。工程交付、实际 Release、真实消费者验收与价值结果分别标记；不以检查项数量、百分比、文档数或关闭所有 Issue 衡量交付。

**研发模式**（解释视角，不替代 Tier 或主工作流选择）：

| 模式 | 典型情况 | 裁剪原则 |
|---|---|---|
| 快速 | 明确、有界低风险 Bug/文档/小功能 | 原 AC、差异、必要回归及项目强制检查；以已有记录覆盖，不要求重走全流程 |
| 标准 | 模块、跨接口功能、结构调整 | 规格与影响、相关契约/集成/E2E、性能/安全按风险、独立 review 按既有 Gate |
| 企业完整 | 新产品、重大版本、客户交付、生产高风险 | 充分覆盖真实产品各适用风险、真实依赖、迁移/回滚、生产/业务验收及运营；仍非固定 18 项，不默认增加功能 |

**示例（合成计划，不是执行证据；各项初始 NOT_RUN）**：

| 交付目标与变更 | 可生成的合并任务 | 不自动生成的任务或必须保留的阻塞 |
|---|---|---|
| 文档链接修复、小范围且无安全/运行变更 | 链接、事实、必要项目 CI / 变更回执 | 不默认全仓算法、RAG、发布或真机检查；Profile 强制项仍需满足 |
| 离线 CLI/脚本的排序热点与文件整理 | 固定输出/字符化测试 → 复杂度与同条件时间空间 benchmark → 动态消费者/打包引用 → 干净环境复现与说明 | 无 UI 则视觉验收不适用；无实际服务则生产 SLO 不适用；不能仅因行数少跳过性能回归 |
| AI/RAG/Agent 工程参考实现候选 | 需求对账、真实受影响路径、路由/检索/工具/审批及负例、适用 Eval、状态恢复、冷/热性能口径、文档/仓库结构、可复现演示与限制 | 不自动启动全量付费 Eval/生产 ERP/UAT；若合同要求真实模型或生产能力且无授权/环境则 BLOCKED/NOT_RUN，不冒充发布或业务验收 |
| 修改授权、持久化或外部写入的 SaaS 生产版本 | 权限隔离/负控、真实依赖、迁移兼容/备份恢复、幂等/崩溃后恢复、persist-before-success、独立审查、灰度/回滚及真实 UAT | 不因小 diff 或低 Tier 降级安全与恢复检查；发布权限缺失必须停在候选，不伪造回执 |

复验基线：不同任务必须得出不同的最小任务集合；同任务可有多维证据但不重复任务；未知影响不能放行；故意漏掉强制门禁或把缺环境标 N/A 应被审查拒绝；过期证据不能推进；已有总账不得复制；满足目标后不为填满维度继续治理。真实宿主/项目试点参见 [PROJECT-PILOT](methods/PROJECT-PILOT.md)，目前本增量尚无执行证据，不声明自动分类、机器化覆盖校验或生产强制能力。先在真实项目验证，只有反复出现的缺口才进入最小自动化提案。
