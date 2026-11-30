# X-SuperPlay Dev Workbench

**关联学习执行仓（2026-11-13）**：[X-SuperPlay-FullStack-Learning-OS](https://github.com/Xander-Xai/X-SuperPlay-FullStack-Learning-OS) 已将前后端/Java/Spring/数据/部署等整理成 [V4.0 知识Roadmap](https://github.com/Xander-Xai/X-SuperPlay-FullStack-Learning-OS/blob/main/ROADMAP.md) 与 [按需学习入口](https://github.com/Xander-Xai/X-SuperPlay-FullStack-Learning-OS/blob/main/docs/learning/DEMAND-ROUTER.md)（W坐标是覆盖索引，不要求按周顺序执行；学习者能力仍 `NOT_RUN`）。本仓继续是**11 阶段工程生命周期、Skills/Profiles 和交付验收**的权威来源；知识地图不是本仓新的生命周期，也不意味着运行时已接入、部署或真实项目交付。

**AI-Native 软件交付工作台。** 从一个真实项目出发，选择项目类型、项目状态与任务类型，得到唯一主工作流、十一阶段导航、原生进度读取和必要的工程专项，而不是再建一套研发框架。

本仓库是这套工程运行时的**当前所有者**：生命周期、任务路由、Profiles、Skills、xeng CLI 与证据模型都在这里维护。历史 Engineering OS 已标记为 superseded 并退役，其 GitHub 仓库由所有者决定处置；它只作为来源记录，不再是运行时依赖。

> 生成 ≠ 已安装 ≠ 已测试 ≠ 已发布 ≠ 已验收。所有导出的证据状态默认 `NOT_RUN`。

## 从哪里开始（不需要先读 11 / 8 / 18）

1. 选一个主工作流：`node tools/xeng.mjs recommend --task feature`（或 `--text "..."`）。输出 `direct / ai-hero / spec-kit / specialist`，这就是这次任务唯一的执行入口。
2. 先看计划：`node tools/xeng.mjs upstream plan --task feature --target ../your-project --agent claude-code`。确认后再 `upstream install ... --apply --confirm-reviewed`。`direct` 与专项任务不安装通用框架。
3. 在目标项目用上游原生命令开工：
   - **AI Hero**：首次先 `/setup-matt-pocock-skills`。需求未确认先 `/grill-with-docs`；确认后 `/to-spec` → `/to-tickets` → `/implement`（内含 `/tdd`、`/code-review`）。
   - **Spec Kit**：`/speckit-constitution` → `/speckit-specify` →（`/speckit-clarify`）→ `/speckit-plan` → `/speckit-tasks` →（`/speckit-analyze`、`/speckit-checklist`）→ `/speckit-implement` → `/speckit-converge`。
4. 读进度：`node tools/xeng.mjs status --target ../your-project`。

下面的 11 阶段、8 宏阶段 / 18 活动、路线包和 Playbook 只是可选工程知识导航，不是开始开发的先决条件。

## Open Source First

新的执行入口不重做软件工程。十一阶段目录仍是兼容导航，不是所选任务的执行控制器。一次任务只选一个主工作流。

```bash
node tools/xeng.mjs recommend --task bug
node tools/xeng.mjs recommend --task feature --mode existing
node tools/xeng.mjs upstream plan --task feature --target ../your-project --agent claude-code
node tools/xeng.mjs upstream install --task feature --target ../your-project --agent claude-code --apply --confirm-reviewed
```

- 小改动走 `direct`：不安装 Spec Kit，也不安装 AI Hero。用项目里已经存在的测试。
- 常规功能走 AI Hero：官方 `skills` CLI `1.9.1`，源固定为 `mattpocock/skills@255351f0a1d3a3a1b6fcf87200c1110f5e8c5777`。不使用 `@latest`。官方 Claude 插件会自行升级，不能把它说成已锁定。
- 新产品、大范围或要求可追溯的工作走 Spec Kit：`specify-cli==1.4.5`，对应 `github/spec-kit` `v1.4.5`。存量工程只能在干净的 Git worktree 上显式启用合并模式。
- 同一任务只选一个权威主流程；项目中已有其他 Skills 不等于并行启动第二套需求或任务工作流。
- 部署、安全、性能、事故、容器、Web 测试、AI Eval 走专项工具。代表性场景分别复用项目已有的 `docker compose`、Playwright/浏览器测试和 eval 脚本；没有固定版本的专项工具不会被安装。
- 网站不能本机安装。安装只发生在你显式运行的 CLI。文件存在不是 Agent 已加载，也不是工作流已跑通。

### 最短可执行教程（初学者）

1. 准备：Node ≥ 20、Git；容器、浏览器测试或 Eval 场景需要项目里已有对应工具。
2. 选路线：`node tools/xeng.mjs recommend --text "给现有项目加登录功能"`，或直接 `--task feature`。输出只有一个主工作流。
3. 先预览：`node tools/xeng.mjs upstream plan --task feature --target ../your-project --agent claude-code`。网站生成的安装命令会带上同样的 `--task`、已设置的 `--scope` / `--risk` 与最终 `--workflow`，CLI 不会自行改选。
4. 确认后安装：`node tools/xeng.mjs upstream install --task feature --target ../your-project --agent claude-code --apply --confirm-reviewed`。只安装选中的那一个上游方案。

**AI Hero（常规功能）**

5. 首次在目标项目运行 `/setup-matt-pocock-skills`：选择 Issue Tracker（GitHub / GitLab / 本地 `.scratch`），写入五个 triage 标签（`needs-triage`、`needs-info`、`ready-for-agent`、`ready-for-human`、`wontfix`）与 domain docs（`GLOSSARY.md`、`docs/adr/`）。
6. 需求尚未确认：先 `/grill-with-docs`（或 `/grilling`），一轮轮质询直到达成一致，同时产出 ADR 与 glossary。需求已在会话中确认：直接 `/to-spec`（只综合、不再质询）→ `/to-tickets` → `/implement`。`/implement` 会在约定 seam 调用 `/tdd`，完成后再调用 `/code-review`。
7. 进度：GitHub / GitLab 看远端 issue；本地 markdown 看 `.scratch/<feature>/spec.md` 与 `issues/NN-*.md`。`xeng status` 只读本地 `.scratch`。
8. 恢复：AI Hero 用 `skills-lock.json` + 官方 `skills install --frozen-lockfile`，即 `node tools/xeng.mjs upstream restore --target ../your-project --agent claude-code --apply --confirm-reviewed`。它不升级 commit，默认拒绝覆盖本地修改。

**Spec Kit（新产品 / 大范围 / 可追溯）**

9. 首次：`xeng upstream install` 会运行 `specify init`；再 `/speckit-constitution` 固化项目原则。
10. 需求未定：`/speckit-specify` 先写 spec，再用 `/speckit-clarify` 做最多 5 个针对性澄清。需求已确认：直接 `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`。可选 `/speckit-analyze`、`/speckit-checklist`、`/speckit-converge`。
11. 进度：`specs/<n>-<feature>/{spec,plan,tasks}.md`；`xeng status` 读取这些文件。
12. 恢复：Spec Kit 没有锁恢复。用 Git 恢复项目，或在空的干净目录重新 `specify init`；`xeng upstream restore` 只适用于 AI Hero。

AI Hero 的这些入口是用户显式调用的 slash command（`disable-model-invocation: true`），不会被模型自动触发；Spec Kit 的 `/speckit-*` 同样由你显式运行。

`assemble` 与 `skill-kit` 已随内置 Skills 一起退役；新任务使用上面的 `upstream` 安装，或用 `xeng status` 读取原生进度。

## 完整开发范式：AI-Native Spec-Driven Harness & Loop Engineering

**中文：AI 原生规格驱动的 Harness–Skills–Loop 全栈工程范式。** 本仓已维护完整的 [方法定义与 Workbench 映射](docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md)、[Matt Pocock / Harness / Ralph 的固定版本上游参考](docs/methods/UPSTREAM-SOURCES.md)、[真实全栈灯塔项目试点 SOP 和模板](docs/methods/PROJECT-PILOT.md)、[AI 原生产品与 Agent 架构设计](docs/methods/AI-NATIVE-PRODUCT-AGENT-DESIGN.md)、[Skill Engineering Factory 与代码专家 Skill 生成方法](docs/methods/SKILL-ENGINEERING-FACTORY.md)。它不是原作者或招聘方的官方命名，也不是新的第二套生命周期。

**学习入口**：[完整开发流程与 Skills 学习体系](docs/learning/START-HERE.md) — 18 活动知识、阶段到 Skill 矩阵、可复制提示词、四类产品指南、L1–L6 学习路线、30+60 天路线与[文档验收清单](docs/learning/ACCEPTANCE-CHECKLIST.md)。

```text
需求 → Discovery → Spec/AC → Tracer Tickets → Skills → Harness
     → 单任务 Bounded Loop（实现→测试→双轴评审→证据）→ 全栈 Demo → 授权发布/复盘
```

```bash
node tools/xeng.mjs method          # 完整范式（只读）
node tools/xeng.mjs method sources  # 上游固定版本、许可与对应关系
node tools/xeng.mjs method pilot    # 项目纵切 SOP、Harness/Loop 记录模板与启动提示词
node tools/xeng.mjs method design   # AI 原生产品和 Agent 架构设计
node tools/xeng.mjs method skills   # Skill 工厂/代码专家 Skill 创建与评测方法
```

**完成度边界**：方法文档与离线 CLI 已纳入本仓版本控制；Skill Factory 自动生成器、Harness/Loop 独立 Runner **未实现**；外部 Skills **未安装**；真实项目 Dogfood、Provider/设备与消费者验收仍为 `NOT_RUN`。文档和 CI 不证明产品已交付。

## 三分钟运行

需要 Node.js 20+。零运行时依赖，无需 `npm install`，无需数据库或 API Key。

~~~bash
git clone https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench.git
cd X-SuperPlay-Dev-Workbench
npm run verify
npm run security
npm run dev
~~~

打开 <http://127.0.0.1:4173>（仅监听本机）。

## 四个入口

| 入口 | 作用 |
|---|---|
| **项目启动器** | 项目类型 → 新/旧项目 → 任务类型 → Tier / 技术栈 / 扩展 → 生成路线、阶段 Gate、路线 SOP；并用与 CLI 相同的规则推荐唯一主工作流 |
| **工作流浏览器** | 11 个唯一阶段、4 条路线 SOP 与路线包、13 种任务路由、17 个 Profile、Git 工作流、L0–L6 成熟度、A/B/C/D 等级义务 |
| **工程 Playbook** | 4 份操作手册：AI 应用日常研发、企业 RAG、企业 Agent，以及存量工程（Brownfield）治理 |
| **证据与改进** | 证据状态机、本地报告导入（不上传）、阶段摘要与改进闭环 |

## 四条路线 SOP

4 条交付路线复用同一套 11 阶段生命周期，各自增加前置条件、平台不可替代环节、必须覆盖的负例、Gate、失败处理与回退：

- **SaaS**：租户隔离、认证会话、迁移升降级、订阅/支付幂等、备份与监控；并覆盖 OIDC/SAML、SCIM、会话撤销、审计保留、DPA/数据驻留、DSAR、Webhook 签名与重放保护、灰度与恢复演练；必须证明租户 A 无法读取或修改租户 B 的数据。
- **企业自研**：业务访谈、流程与权限矩阵、SSO/RBAC、集成契约、审计、数据迁移、UAT 与运行交接；并覆盖 OIDC/SAML、SCIM 开通停用、ABAC、职责分离、审计 WORM、电子签收、双跑切换与供应商退出。
- **微信小程序**：AppID/资质、登录与服务端会话、合法域名、隐私授权、真机、提审与发布；并覆盖 ICP 备案与主体一致、公安备案、付费认证、《隐私保护指引》与实际接口 1:1、`wx.getPrivacySetting` / `wx.requirePrivacyAuthorize`、内容安全 API、TLS 1.2+、分包体积、灰度与注销删除；平台审核和资质不能由本地测试替代。
- **移动 APP**：在 Flutter / React Native / Android / iOS 中择一，覆盖导航状态、设备权限、安全存储、离线恢复、签名与商店审核；并覆盖 Android API 36 与 16 KB page size、AAB 密钥、Xcode 26 / iOS 26 SDK、隐私清单与 ATT、Data Safety、账号删除、年龄分级与分阶段发布；不同时强制四套技术栈。

路线 SOP 会进入方案导出；平台不可替代的环节必须标 `BLOCKED` / `NOT_RUN`，不得用本地测试冒充平台回执。

### 路线包：开工前检查、11 阶段流程与 Skill 侧重

每条路线另有一份**路线包**（`src/route-packs.mjs` 为唯一真值，`docs/routes/<type>.md` 由代码生成）：

- **开工前检查（PREFLIGHT，不是第 12 阶段）**：主体与资质、备案、隐私与 DPA、账号与密钥、UAT/审核资源，每项有负责人、证据和是否阻塞开工。
- **11 阶段流程**：每个阶段在该路线下的具体动作、产物与退出标准；阶段 Skill 由 catalog 推导，core 标记表示该路线主用。
- **平台与合规 Gate**：Gate 文本仍以 `ROUTE_SOPS` 为准，路线包只补阶段、证据与“不能替代什么”。
- **负例与能力侧重**：必须覆盖的失败场景，以及能力导航在该路线上的 core / strengthen / reference 划分（导航，不是安装）。

```bash
node tools/xeng.mjs route-pack                 # 列出四条路线
node tools/xeng.mjs route-pack saas --json     # 单条路线包
```

## 四份工程 Playbook

四份操作手册复用 11 阶段，不建立第二套生命周期：

- **AI 应用日常研发**：Feature / Bug / RAG 质量 / Agent 调错工具 / 性能成本 / 事故的任务分流，接管陌生代码的 Call-chain Map，最小变更合同，分层诊断与 Definition of Done。
- **企业 RAG 从零**：业务与数据 SPEC、B1–B7 最小端到端链路、Golden Set 与检索/生成/运行指标、企业加固、失败诊断树、发布与回退。
- **企业 Agent 从零**：P0–P10 阶段、Tool/State/Authorization Spec、HITL 风险分级、L1–L4 评测证据分层、故障恢复与可观测性。
- **存量工程（Brownfield）**：只读接管、架构审计、技术债排序、行为基线、渐进式重构、遗留现代化、架构迁移与 fitness function；含变更类型区分（行为保持 / Bug Fix / 安全纠正 / 功能变更 / 迁移 / 仓库整理）、按技术栈的工具选型与停止条件。技术栈无关，不绑定单一 Profile。

手册状态固定为 `ADVISORY_PLAYBOOK_NOT_VERIFIED`：不新增 Gate、不自动安装 Skill、不提升任何证据状态。网站「工程 Playbook」与 `node tools/xeng.mjs playbook <id>` 使用同一份数据。示例均为合成/脱敏契约。

存量工程的唯一方法入口是 [docs/methods/BROWNFIELD-ENGINEERING.md](docs/methods/BROWNFIELD-ENGINEERING.md)；能力与工具的机器可读数据在 `src/brownfield.mjs`，可用 `node tools/xeng.mjs brownfield [--lang <stack>]` 只读查看。

## 方法视图：8 宏阶段 / 18 活动 / 商业交付 Gate

在 11 阶段权威生命周期之上，新增一层**兼容视图**（`src/delivery.mjs`），不建立第二套状态机：

- **8 宏阶段 G0–G7**：机会接入、产品定义、工程设计、Tickets 与执行环境、纵向实现、工程验证、发布交付、运营复盘。
- **18 项详细活动 A01–A18**：每项映射回 1–3 个权威阶段，带知识、输入、人类决定、Agent 操作、主用/替代 Skill、工具、工件、正负验收、停止条件、可确定性化控制与 Greenfield/Brownfield 要求。
- **商业交付状态**：`CODE_TESTED → CI_VERIFIED → STAGING_VERIFIED → RELEASED → CONSUMER_ACCEPTED`，五层不可互相替代。
- **有界 Loop**：`PREPARE → RED → IMPLEMENT → GREEN → REFACTOR → VERIFY → REVIEW → RECORD → STOP/NEXT`，终止原因写入结构化 `stop_reason`。
- **Ticket Harness 契约**：`ticket_id / spec_id / base_sha / accepted_AC / allowed_files / allowed_commands / negative_tests / budgets / rollback / evidence_paths / reviewer` 等字段；当前为 `CONTRACT_DEFINED_NOT_RUNTIME_ENFORCED`。

~~~bash
node tools/xeng.mjs method --template   # 8 宏阶段 × 18 活动 × 11 阶段矩阵
node tools/xeng.mjs method activities   # 列出 G0–G7 与 A01–A18
node tools/xeng.mjs method A04 --json   # 单项活动的完整字段
node tools/xeng.mjs matrix --json
node tools/xeng.mjs delivery --json
node tools/xeng.mjs skills-matrix --json
~~~

映射校验接入 `npm run check`：8 宏阶段恰好覆盖 11 阶段一次，18 活动覆盖全部阶段，每项活动只有一个主用 Skill。详见 [docs/METHOD.md](docs/METHOD.md) 与 [三报告整合](docs/research/2026-10-31-ai-native-fullstack-synthesis.md)。

## 支持范围

- 交付对象：SaaS、企业自研系统、微信小程序、移动 APP。
- APP 技术栈：Flutter / React Native / Android / iOS，择一。
- 小程序技术栈：原生 / Taro / uni-app / 微信云开发。
- 可选叠加：AI Application、RAG、Agent、订阅与支付。
- 任务路由：idea、feature、bug、refactor、architecture、investigation、performance、security、documentation、migration、dependency-update、release、incident。
- 工程等级：A 生产级 / B 交付验证 / C 学习实验 / D 一次性试验。

## xeng CLI（Node，离线）

~~~bash
node tools/xeng.mjs init ../your-project --profile saas,web,backend --tier B --task feature --mode new --dry-run
node tools/xeng.mjs audit ../your-project --json
node tools/xeng.mjs doctor ../your-project
node tools/xeng.mjs maturity ../your-project --json
node tools/xeng.mjs playbook rag
node tools/xeng.mjs playbook brownfield
node tools/xeng.mjs brownfield --lang python --json
node tools/xeng.mjs recommend --task refactor --scope small --risk low
node tools/xeng.mjs method
node tools/xeng.mjs validate-registry
node tools/xeng.mjs task bug --type=saas --tier=B
~~~

## Agent 编排适配（已退役）

外部多 Agent 编排注册表（Orca / Herdr / Multica / Tern）已于 2026-11-30 退役。它只有只读注册表和 `PLAN_ONLY` 计划，从未有真实 Provider 执行；工作台不管理执行 Runtime。协作模式与人工 Gate 仍以只读方式保留在网站和 `src/collaboration.mjs`。

Git 历史保留旧实现，可自行恢复；不要重新引入 provider 注册表或第二套生命周期。

`init` 默认不覆盖任何已有文件；冲突时写入 `*.suggested.md` 供人工合并。`audit` 检查 README、Agent 规则、工程 Profile、测试、CI、密钥、env 配对、迁移、回滚与例外有效期。`doctor` 检查坏链接、失效脚本路径、过期当前事实和 env 漂移。`maturity` 复用 audit 的实际检查输出 L0–L6 缺口，不把等级当质量分数，L6 不由静态审计宣称。

`init` 还会生成建议性的 `docs/git-workflow.md` 与 `.github/pull_request_template.md`：前者覆盖 base SHA、分支、worktree、提交粒度、PR 检查与合并后清理；项目本地规则始终优先。

### 上游装配、进度与专项

~~~bash
node tools/xeng.mjs recommend --task feature --scope large
node tools/xeng.mjs upstream plan --task feature --target ../your-project --agent claude-code
node tools/xeng.mjs upstream install --task feature --target ../your-project --agent claude-code --apply --confirm-reviewed
node tools/xeng.mjs status --target ../your-project --json
~~~

- `recommend` 与网站使用同一套规则：任务、范围、风险、模式决定 `direct` / `ai-hero` / `spec-kit` / `specialist`；关键词无法唯一识别时返回 BLOCKED，要求澄清而不是猜参数。
- `upstream install/restore` 只调用固定版本的官方安装器，默认 dry-run；`--apply` 需要 `--confirm-reviewed`。网站不安装、不联网。
- `status` 只读取原生文件：AI Hero 的 `.scratch/<feature>/spec.md` 与 `issues/*.md`，Spec Kit 的 `specs/<n>-<feature>/tasks.md`，加上 Git 状态。它不建任务数据库，不把摘要当权威来源。
- 专项代表场景：Docker Compose、Playwright Web 测试、AI/RAG/Agent Eval。优先复用项目已有工具；缺失时给出官方按需安装方式，由你决定是否安装。
- 验证层级分开：`FILES_VERIFIED`（文件/锁/hash）≠ `AGENT_DISCOVERY` ≠ `DOC_FOLLOWED` ≠ `NATIVE_INVOCATION` ≠ `WORKFLOW_VERIFIED`。

## 已有工程：只读基线

~~~bash
npm run probe -- --target ../your-project --type saas --output project-baseline.json
~~~

只读检查 Git HEAD / dirty 状态、常见工程标记，并给出 stack / profile / task 建议；**不读取业务代码、`.env`、凭证，不运行测试，不上传**。网页可本地导入该 JSON，导入后仍为 `NOT_RUN`。

## 证据模型

状态：`NOT_RUN → IN_PROGRESS / BLOCKED → UNKNOWN / VERIFIED`。`VERIFIED` 必须带 command、result、artifact 且使用已执行层；状态只能按允许的迁移前进，`VERIFIED` 不可回退，禁止静默升级。

必需 Gate 按项目类型、任务、Tier、Profile 与阶段推导（REQUIRED / RECOMMENDED / OPTIONAL / NOT_APPLICABLE），不再把目录中的全部证据种类当作所有项目的强制项。Tier C/D 只降低非安全义务；已有项目与安全 Gate 不因降级被弱化。

层：代码检查 / 真实环境 / 消费者验收，三层不可互相替代。

网页“证据与改进”可导入 `LOCAL_EVIDENCE_REPORT`（schemaVersion 1），导入结果为 `IMPORTED_NOT_TRUSTED`，按当前路线契约显示缺失 Gate；声明完整不等于真实验收。

## 仓库边界

- 本仓库拥有：生命周期导航、路由、Profiles、标准摘要、CLI、证据模型、网站。
- 产品代码、真实测试回执、客户数据、发布凭证留在各项目仓或受控环境。
- 不包含私有 SKILL.md 正文、私有治理文档、客户证据、凭证或第三方受限代码。
- 不提供浏览器端 GitHub Token、远程脚本安装器或自动部署动作。

## 历史来源与迁移

- 历史来源（只读溯源，不是运行依赖）：`Xander-Xai/X-SuperPlay-AI-Engineering-OS@8553124f238ab463d4a50debad34e871ef8de060`。该仓已标记 superseded 并退役；退役状态不改变冻结快照。
- 来源当前 HEAD（仅观测）：`34bce00cfc18db73bac59aa44c4df42ef9110ba9`（`src/catalog.mjs` 的 `PROVENANCE.currentHeadObserved` 为同一值）；早期 3 个提交见 [migration/eng-os-delta-audit-20261031.json](migration/eng-os-delta-audit-20261031.json)，安全与退役增量见 [migration/eng-os-post-freeze-increments-20261031.json](migration/eng-os-post-freeze-increments-20261031.json)。
- 通用治理参考（未复制正文）：`Xander-Xai/AI-Native-Work-Learning-OS@15beebf955d1f2a515e2791dc8b375806598d36a`；PR #57 已于 2026-10-31 合并，契约正文未复制，采用状态仍为 `PARTIAL`。
- 迁移清单：[migration/eng-os-split-20261031.json](migration/eng-os-split-20261031.json)
- 文件级语义对账：[migration/eng-os-semantic-reconciliation-20261031.json](migration/eng-os-semantic-reconciliation-20261031.json)（冻结快照 106/106 文件，逐项 `disposition`）
- 迁移说明：[docs/MIGRATION.md](docs/MIGRATION.md)
- 最终迁移审计：[FINAL_ENGINEERING_MIGRATION_AUDIT.md](FINAL_ENGINEERING_MIGRATION_AUDIT.md)
- 安全与独立验收：[SECURITY_AND_MIGRATION_INDEPENDENT_ACCEPTANCE.md](SECURITY_AND_MIGRATION_INDEPENDENT_ACCEPTANCE.md)

迁移 PR #12 已合并为 `74402bf`；Windows CRLF 修复 PR #13 已合并为 `32e0342`。两者 CI 通过，Pages 已部署。旧仓已由所有者标记 superseded 并批准退役；Workbench 不依赖其内容，GitHub 侧的具体处置以所有者决定为准。

## 验证状态

| 项 | 状态 |
|---|---|
| `npm run check` / `npm run verify` / `npm run build` | 本地 Windows 11、Node 24.16.0：`feat/catalog-migration`（PR #48）`check` / `scan` / `security` / `build` 通过，167 passed / 0 failed / 0 skipped；CI 以 PR 头提交的 `verify` 为准 |
| 学习体系与交付整合 | 学习体系 PR #31 已合并为 `1b5cfc8`；交付整合 PR #30 已合并为 `0a6e49b`；两者均不代表真实项目验收 |
| 浏览器交互与移动端布局 | 本轮只做 HTTP 冒烟（index / app / oss-first 200，`tools/check.mjs` 404）；当前 harness 无浏览器截图工具，视觉截图 `NOT_RUN`。旧 1440/390 截图不代表本分支 |
| 上游安装与文件校验 | AI Hero 39/39、Spec Kit 1.4.5、restore 39/39 已由 `FILES_VERIFIED` 验证；原生调用仍 `NOT_RUN` |
| 原生工作流入口（`/setup-matt-pocock-skills`、`/to-spec`、`/speckit-*`） | `NOT_RUN`：本次会话未加载已安装 Skill；最短人工步骤见 [docs/AGENT_SKILL_LOAD.md](docs/AGENT_SKILL_LOAD.md) |
| 真实项目 Dogfood / 真机 / 生产发布 | `BLOCKED`：没有获得授权的真实小程序 / SaaS 项目 |
| GitHub Pages | 已部署：<https://xander-xai.github.io/X-SuperPlay-Dev-Workbench/>（`main@7651f35`，含 v0.5 路线包；部署不代表真实项目验收） |
| 工程内容迁移（G-01…G-05、三份 SOP） | PR #19 合并为 `b2e29ae`；main CI run 41179291809 通过；Pages 已部署（run 41179291799）；文件级对账 106/106 |

**CI 通过只说明本仓库代码检查通过，不代表用户项目、真实设备或生产交付已验收。**

## 文档

- [架构与所有权](docs/ARCHITECTURE.md)
- [Agent 协作模式与人工 Gate](docs/COLLABORATION.md)
- [方法视图（8/18/11 与交付 Gate）](docs/METHOD.md)
- [完整开发流程与 Skills 学习体系](docs/learning/START-HERE.md)
- [18 活动知识指南](docs/learning/FULLSTACK-LIFECYCLE-GUIDE.md)
- [阶段到 Skill 矩阵](docs/learning/STAGE-TO-SKILL-MATRIX.md)
- [Agent 提示词配方](docs/learning/AGENT-PROMPT-RECIPES.md)
- [四类产品开发指南](docs/learning/PRODUCT-GUIDES.md)
- [知识学习路线 L1–L6](docs/learning/KNOWLEDGE-ROADMAP.md)
- [学习文档验收清单](docs/learning/ACCEPTANCE-CHECKLIST.md)
- [三报告整合与证据对账](docs/research/2026-10-31-ai-native-fullstack-synthesis.md)
- [迁移与兼容表](docs/MIGRATION.md)
- [跨仓治理契约对齐](docs/CONTRACT_ALIGNMENT.md)
- [实际开发 SOP](docs/PLAYBOOK.md)
- [AI 原生 Spec–Skills–Harness–Loop 完整开发范式](docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md)
- [Matt Pocock / Harness / Ralph 固定上游来源](docs/methods/UPSTREAM-SOURCES.md)
- [灯塔项目全栈实战及验收模板](docs/methods/PROJECT-PILOT.md)
- [AI 原生产品设计与 Agent 架构设计模板](docs/methods/AI-NATIVE-PRODUCT-AGENT-DESIGN.md)
- [Skill Engineering Factory 与代码专家 Skill 示例](docs/methods/SKILL-ENGINEERING-FACTORY.md)
- [工程 Playbook](docs/PLAYBOOKS.md)
- [存量工程方法（Brownfield）](docs/methods/BROWNFIELD-ENGINEERING.md)
- [项目级 Git 工作流](docs/GIT_WORKFLOW.md)
- [开发协作与委派](docs/COLLABORATION.md)
- [路线合规 Gate](docs/ROUTE_COMPLIANCE.md)
- [路线包：SaaS](docs/routes/saas.md) · [企业自研](docs/routes/enterprise.md) · [微信小程序](docs/routes/mini-program.md) · [移动 APP](docs/routes/app.md)（由 `src/route-packs.mjs` 生成）
- [CLI 参考](docs/CLI_REFERENCE.md)
- [部署与 Pages](docs/DEPLOYMENT.md)
- [上游 Skill 与工作流验证](docs/AGENT_SKILL_LOAD.md)
- [贡献指南](CONTRIBUTING.md)
- [v0.4 需求](docs/requirements/2026-11-01-v0.4-gap-closure.md)
- [2026-11 Skill 与流程对抗审计](docs/research/2026-11-01-skill-and-flow-audit.md)
- [工程成熟度 L0–L6](docs/MATURITY.md)
- [演进路线](docs/ROADMAP.md)

## 许可

本仓库尚未声明开源再分发许可（Skills 标记为 `UNLICENSED-PROPRIETARY`）。商业分发或接受外部贡献前，需仓库所有者确定许可。
