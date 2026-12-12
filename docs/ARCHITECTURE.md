# Workbench 架构与所有权

> 方法导航：[AI-Native Spec–Skills–Harness–Bounded Loop](methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md)、[AI 产品与 Agent 架构设计](methods/AI-NATIVE-PRODUCT-AGENT-DESIGN.md)、[Skill Factory](methods/SKILL-ENGINEERING-FACTORY.md)、[灯塔项目试点](methods/PROJECT-PILOT.md)。以上是本仓公开方法入口，复用原有生命周期/治理与权限模型，不是第二套运行时。

## 系统边界

Workbench 拥有兼容目录、任务导航、Profiles、CLI，以及一个很薄的官方安装器适配层。它不拥有上游 Skill 实现。网站只展示导航，不能执行安装。一次任务的执行服从 `src/oss-first.mjs` 选出的一个上游工作流；十一阶段目录不再充当该任务的执行控制器。

~~~text
Workbench runtime (this repository)
  src/oss-first.mjs      workflow selection + pinned official install plan
  src/brownfield.mjs     brownfield capability, change-class, tooling and fitness-function navigation
  src/catalog.mjs        compatibility data: 11 stages, 13 tasks, 17 profiles, capability map, tiers
  src/routing.mjs        type x task x mode x tier -> ordered stages + capability navigation
  src/engine.mjs         plan composition, Markdown/Manifest export, catalog validation
  src/route-packs.mjs   per-route readiness, stage flow, gates, negative cases and capability emphasis
  src/playbooks.mjs      AI application / RAG / Agent / Brownfield operating manuals
  src/git-workflow.mjs   advisory project Git guidance + per-agent notes
  src/maturity.mjs       L0-L6 gap diagnostic derived from audit checks
  src/delivery.mjs       8 macro stages / 18 activities / delivery gates (compatibility view)
  src/identity.mjs       shared project_id / base_sha header for artifacts
  src/evidence.mjs       state machine + local report import
  src/evidence-identity.mjs  sha256 identities for reports, artifacts and runtime receipts
  src/handoff.mjs        per-stage Agent handoff and forbidden-action notes
  src/baseline.mjs       browser-safe normalization of the read-only project baseline
  src/agent-contract.mjs agent execution contract (pure, browser-safe; consumed only by the CLI, not published)
  src/app.mjs            browser UI (no network, no filesystem)
        │
        ├── bin/xander.mjs + tools/xander.mjs  recommend / upstream / status / init / audit / doctor / task / plan
        ├── tools/agent-cli.mjs     `xander plan` read-only composition (target state -> contract)
        ├── tools/native-progress.mjs  read-only AI Hero / Spec Kit / issue-export progress readers
        ├── tools/oss-install.mjs   official installer adapter; network only after --apply --confirm-reviewed
        ├── tools/project-probe.mjs read-only local baseline
        └── tools/build-site.mjs    dist allowlist
        │
        ▼
  local download / target project repo / agent session
        │
        ▼
  real tests, real devices, real acceptance — recorded in the product repo, never here
~~~

## 所有权分层

| 数据 | 所有者 | 本仓库职责 |
|---|---|---|
| 生命周期、任务路由、Profiles、Tiers | Workbench | 定义、验证、版本化 |
| Capability map | Workbench | 只读导航；不安装、不复制正文 |
| 标准摘要 | Workbench | 以公开、可执行的语言维护 |
| 历史来源 | 旧 Engineering OS | 仅记录 repository + commit 作为溯源 |
| 通用治理语义 | AI-Native Work Learning OS | 只引用，不复制正文 |
| 项目本地决策 | 产品仓库 | 读取原生 Spec/Tickets/Tasks；不得覆盖项目本地规则 |
| 真实测试、部署、验收 | 产品仓库 / 平台 | 永不伪造 PASS |

`PROVENANCE`、`OWNER`、`GOVERNANCE`、`RUNTIME` 四个常量在 `src/catalog.mjs` 中显式分离。历史 commit 是溯源信息，不是权限、不是同步状态、也不是运行依赖。

## 任务路由

`composeRoute` 的输入是 `type / task / tier / mode / stack / addons`：

1. 由 type + stack + addons 解析 Profiles，检测叠加与冲突。
2. 由 task 选择阶段序列；`existing` 模式在最前面补 `intake` 与 `discovery`。
3. Tier C/D 的 `feature` 任务把 `specification` / `architecture` 标为 `optional`，并记录理由——不静默删除。
4. 未进入路线的阶段写入 `skipped`，明确说明“不包含”，不视为完成。
5. 能力映射通过依赖闭包解析为阶段候选（`TAXONOMY / installed=false`）；实际安装由选中的上游工作流决定，不在这里晋级。
6. 每个阶段初始 `state = NOT_RUN`，证据种类来自阶段定义与任务定义。
7. 4 条产品路线各自带一份 `ROUTE_SOPS`：前置条件、平台不可替代环节、必须覆盖的负例、Gate、失败处理与回退；复用 11 阶段，不建立第二套生命周期。

## 方法视图与学习文档

在 11 阶段权威生命周期之上，仓库提供一层**只读兼容视图**，不建立第二套状态机：

- `src/delivery.mjs`：8 宏阶段 G0–G7、18 活动 A01–A18、商业交付状态、有界 Loop、Ticket Harness 契约与 Skills 冲突矩阵。`validateDelivery()` 接入 `validateCatalog()` 与 `npm run check`。
- `docs/METHOD.md`：上述机器可读视图的人类可读导航；`xander method / matrix / delivery / skills-matrix` 输出同一份数据。

学习材料位于 `docs/learning/`（START-HERE、18 活动知识、阶段到 Skill 矩阵、可复制提示词、产品指南、L1–L6 与 30+60 天路线、验收清单），完整方法文档位于 `docs/methods/`。两者都是文档层：不安装 Skill、不运行 Loop、不提升证据状态，也不进入 `dist/` 发布产物。8 宏阶段与 18 活动必须映射回 11 权威阶段；`npm run check` 会拒绝孤儿阶段、重复映射或活动缺少主用 Skill。

## Agent 编排适配层（已退役）

`src/orchestration.mjs` 于 2026-11-30 退役。它是只读注册表 + `PLAN_ONLY` 交接规划器，从未有真实 Provider 执行；保留它只会和选定的上游工作流混淆。Git 历史保留可恢复性。

工作台现在只负责选择并安装一个固定的上游工作流（`direct` / `ai-hero` / `spec-kit` / `specialist`）。它不管理执行 Provider，不接收外部回执，也不提供第二个 Runtime。协作模式与人工 Gate 仍由 `src/collaboration.mjs` 只读展示（见 [COLLABORATION.md](COLLABORATION.md)）。

## 证据模型

~~~text
NOT_RUN ──► IN_PROGRESS ──► VERIFIED
   │             │
   └──► BLOCKED ◄┘
          │
          └──► UNKNOWN
~~~

- `VERIFIED` 是终态，不能回退。
- `VERIFIED` 记录必须包含 command、result、artifact，且证据层必须是已执行层（LOCAL_TESTED / CI_VERIFIED / RELEASED / ACCEPTED）。
- 阶段完成按**全部必需 Gate** 判定：任一必需 Gate 缺少 VERIFIED 项、或存在 BLOCKED / UNKNOWN / NOT_RUN / IN_PROGRESS 项，阶段就不能标记完成。
- 同阶段同时出现 VERIFIED 与阻断项时，汇总为 `BLOCKED` 并标记冲突，而不是取状态最大值。
- 导入的本地报告状态固定为 `IMPORTED_NOT_TRUSTED`，`trusted:false`、`promotion:NONE`；即使“声明完整”也不等于可信事实。
- 代码检查 / 真实环境 / 消费者验收是三个独立层，不可互相替代。

### Gate 适用性

`composeRoute()` 为每个阶段生成 `evidencePlan`：

- **REQUIRED**：任务必需证据、Profile 义务（AI/RAG 的 eval、SaaS/企业的接口与权限探针、设备的真机探针）以及发布回执。
- **RECOMMENDED**：任务可选证据、Tier C/D 降级的非安全义务。
- **OPTIONAL**：阶段候选但本项目不强制。
- **NOT_APPLICABLE**：本阶段不适用。

Tier C/D 只能降低非安全义务；`security` 的 review/test、`release` 的 receipt、AI/RAG 的 eval、企业接口探针、设备真机探针保持必需。`existing` 模式不降级任何必需 Gate。缺少项目上下文时，`evidenceSummary()` 返回 `context:"UNKNOWN"`，阶段保持 `NOT_RUN`，不做乐观晋级。

## 原生进度与共享身份

工作区与 Starter 生成器已于 2026-12-01 退役：Spec、Plan、Tickets 由选中的上游工作流原生生成，工作台不再复制第二套模板。

`xander status` 只读原生文件：AI Hero 的 `.scratch/<feature>/spec.md` 与 `issues/*.md`，Spec Kit 的 `specs/<n>-<feature>/tasks.md`，加上 Git HEAD 与 clean / dirty 状态，输出当前目标、已完成、未完成、阻塞与下一步。它不建任务数据库，也不把 Markdown 摘要提升为权威来源。

`identity.mjs` 仍为 Markdown 导出提供同一 `project_id` / `base_sha` 头；所有导出状态为 `DRAFT_NOT_EXECUTED`。

## Agent 执行契约（`xander plan`）

`src/agent-contract.mjs` 是纯函数模块，组合既有 routing / oss-first / evidence / collaboration 数据，产出只读的 `AGENT_EXECUTION_CONTRACT`（`contractVersion: agent-execution-contract/v1`、`status: DERIVED_NOT_EXECUTED`）。它由 `tools/agent-cli.mjs`（Node 侧读取目标真实状态，只读、离线、不写文件）与 `tools/native-progress.mjs`（只读解析 AI Hero / Spec Kit / issue 导出）驱动，入口为 `xander plan`。契约是**执行指导**，不是授权、不是第二套任务数据库、也不是运行时强制；目标项目规则始终优先。`src/agent-contract.mjs` 不在 `tools/build-site.mjs` 的 `FILES` 白名单内，不进入浏览器发布产物。

## Harness 执行约束层（Phase 1）

`src/harness-guard.mjs` 是纯函数决策核心：它调用 `decideNext` 得到工程决策，并把**真实操作授权**作为独立输入评估。输出 `HARNESS_GUARD_DECISION`（`ALLOW` / `DENY` / `REQUIRE_OWNER_DECISION`）与稳定退出码（0/10/20/30/2）。`tools/guard-context.mjs` 复用 `tools/agent-cli.mjs` 的只读组合，保证 `plan` 与 `guard` 看到同一路由、需求、原生任务与证据。

信任边界（必须如实报告，不得模糊）：

1. **Owner 授权记录**（`connect authorize` 写入 `XANDER_HOME/projects/<id>/authorization.json`）绑定项目 Git 根、基线 commit、Spec SHA-256、工作项 ID、允许路径/操作/命令与有效期；它被 connect-time 摘要固定，但仍只是本地记录，不是远程签名。
2. **Claude Code 项目级 Hook**（`tools/harness-hook.mjs`）是执行约束，不是安全边界：`--bare`、权限模式切换、settings 热重载、启发式命令匹配、拥有本地写权限的 Agent 都能绕过。`onFailure: "block"` 让 hook 异常时 fail-closed，但不能修复上述绕过面。
3. **独立 CI**（`.github/workflows/governance.yml`）从 base 读取工作流与 `governance/protected-files.json`，通过 API 取候选字节并计算 SHA-256，**不 checkout、不执行** PR 代码。远端 required check 是否生效是独立状态。
4. **证据**仍以 `NOT_RUN` / `IMPORTED_NOT_TRUSTED` 为默认；`xander evidence audit` 只证明声明与候选和测试资产内部一致，不证明执行或验收。

三种状态分开报告：`LOCAL_HARNESS`（真实宿主会话）、`REMOTE_ENFORCEMENT`（远端强制门禁实际生效）、`BUSINESS_PILOT`（真实外部项目试点）。本地 PASS 不得推断另外两者。

浏览器包不导入 harness 模块；`src/harness-guard.mjs` 不在 `tools/build-site.mjs` 的发布白名单内。

## 浏览器安全

- `index.html` 使用 CSP：`default-src 'self'`、`connect-src 'none'`、`form-action 'none'`。
- 浏览器模块只导入 `src/` 下的公开文件，不使用 Node API。
- 无 GitHub Token、无远程脚本、无上传端点、无自动部署。
- `tools/`、`test/`、`docs/` 不进入 `dist/`；发布产物只有 `index.html`、`styles.css`、`src/`、`.nojekyll`。

## 依赖方向

~~~text
catalog ──► routing ──► engine ──► handoff
   │           │          │
   │           └──► route-packs
   │
   ├──► baseline（浏览器安全）◄── project-probe（Node，只读）
   ├──► oss-first（选型与安装计划，浏览器安全）
   ├──► brownfield（存量能力/工具/防退化导航，浏览器安全）
   ├──► maturity（纯函数，复用 audit checks）
   ├──► evidence ──► evidence-identity（sha256 身份）
   ├──► identity（被 handoff 共享）
   ├──► playbooks / git-workflow / collaboration（由 engine 校验）
   ├──► delivery（纯数据兼容视图：8 宏阶段 / 18 活动 / 交付 Gate / 能力映射）
   └──► agent-contract（纯函数；仅 CLI 的 `plan` 消费，不进入 dist）
~~~

`engine.mjs` 导入 `baseline`、`routing`、`oss-first`、`brownfield` 与各校验模块（`validateCatalog()` 已集成 `validateBrownfield()`）；`handoff.mjs` 导入 `routing` 与 `identity`；`routing.mjs` 导入 `catalog` 与 `route-packs`。`identity.mjs` 只依赖 `catalog.mjs`。`oss-first.mjs` 只导入浏览器安全的 `brownfield.mjs`（能力导航），网站与 CLI 共用同一份选型规则。`brownfield.mjs` 仅依赖 `catalog.mjs`；`playbooks.mjs`、`git-workflow.mjs`、`maturity.mjs`、`delivery.mjs`、`evidence-identity.mjs`、`route-packs.mjs` 均为浏览器安全纯模块。CLI 工具导入 `src/`，反向不成立。

`route-packs.mjs` 只依赖 `catalog.mjs`：它给四条路线补上开工前检查、11 阶段流程、Gate 的阶段归属、负例与 Skill 侧重，并引用 `ROUTE_SOPS` 的 Gate 文本而不复制。`readiness` 是 PREFLIGHT，不构成第十二个阶段；`validateRoutePacks()` 接入 `validateCatalog()`。

## 版本与漂移

- 运行时版本在 `RUNTIME.version`，当前 `0.7.1`。
- 目录数据变更必须通过 `validateCatalog()` 与 `npm run verify`。
- `tools/dependency-scan.mjs` 检查是否存在对旧私有仓的运行时依赖；历史溯源只在显式允许的文件中出现。
- 旧仓退役不由本仓库自动执行；需要所有者确认、真实项目验证和单独的回滚计划。

## Gate 语义

`GENERATED_NOT_EXECUTED`、`NOT_RUN`、`CANDIDATE` 是硬编码的安全默认值。任何“已完成”都必须来自目标项目的真实执行回执，不能通过网页开关或 CI 通过来提升。
