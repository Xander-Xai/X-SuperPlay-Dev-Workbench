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
