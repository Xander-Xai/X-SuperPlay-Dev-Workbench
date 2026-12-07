# Roadmap · Evidence over Features

> 当前基线（2026-12-07 核查）：稳定 Release v0.7.1，tag 指向 `3b1783673e79f5319c26a312cc0f25e5950fe915`；原生工作流及真实产品试点仍以 [AGENT_SKILL_LOAD](AGENT_SKILL_LOAD.md) 和 [Issue #3](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/issues/3) 的证据为准。以下为按版本保存的历史里程碑；历史命令/退役组件/待办不作为现行入口或重新开工的授权。现行入口见 README、CLI_REFERENCE 与 METHOD。

## 2026-12-02 v0.7.1 License Publication & CLI Packaging

目标：让 MIT LICENSE 随 Pages 静态产物发布，并把 v0.7.1 作为首个携带许可证的稳定补丁版本。

- [x] `tools/build-site.mjs`：`LICENSE` 纳入 `FILES` 白名单与产物校验；`dist/LICENSE` 与仓库根 `LICENSE` 字节一致。
- [x] `tools/serve.mjs`：本地开发服务器精确允许 `/LICENSE`，以 `text/plain; charset=utf-8` 返回；`tools/`、`bin/`、`test/`、`package.json` 与点文件仍拒绝。
- [x] `index.html` 页脚增加 MIT License 链接；`test/build.test.mjs` 增加许可发布、字节一致性与 Content-Type 断言。
- [x] 版本同步：`package.json`、`src/catalog.mjs`、`ENGINEERING_PROFILE.yaml`、README、`docs/CLI_REFERENCE.md` 统一为 `0.7.1`。
- [x] `v0.7.1` Tag / Release：已于 2026-12-02 发布，[Release](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/releases/tag/v0.7.1)，tag `3b1783673e79f5319c26a312cc0f25e5950fe915`（2026-12-07 API 复核）。

## 2026-12-02 v0.7.0 Xander CLI Brand Unification & Legacy `xeng` Retirement

目标：确立 `xander`（品牌展示 `Xander`）作为唯一正式 CLI 入口并彻底退役旧 `xeng` 机制（不再保留兼容别名或转发文件），实现跨目录全局调用体验，不引入额外运行时依赖或重构架构。

- [x] `tools/xeng.mjs` → `tools/xander.mjs` 核心实现迁移，`bin/xander.mjs` 作为唯一正式 npm CLI 入口直接复用 `main()`，保留全部子命令、退出码、LF 换行符与 `realpathSync` 符号链接解析；移除 `tools/xeng.mjs` 与 `xengDryRun` 兼容导出。
- [x] `package.json`：`bin` 仅注册 `xander`（`./bin/xander.mjs`），`scripts` 保留 `npm run xander`（`node bin/xander.mjs`），彻底删除 `bin.xeng` 与 `scripts.xeng`，保持 `private: true` 与零新增运行时依赖。
- [x] 全项目与前端一致化：`RUNTIME.cli = "xander"`、`RUNTIME.version = "0.7.0"`，Web/Markdown/Manifest/Agent 交接/现行文档统一使用 `xander` 与 `node <workbench>/tools/xander.mjs` 备用入口；历史审计与迁移记录保持原始事实不变。

## 2026-12-01 v0.6.1 Integration, Diagnostics & Isolated Validation

目标：完成 PR #52 合入后的最终能力补齐、安装器诊断加固、工程契约治理与隔离环境补充验证，然后冻结 Workbench 架构等待真实项目试点。

- [x] 安装器诊断加固（`tools/oss-install.mjs`）：`formatDiagnosticOutput()` 先脱敏再过滤 ANSI/进度条/回车覆写噪声，超长时保留首尾上下文（默认 8000 字符上限），失败摘要保留退出码与脱敏末尾错误行。
- [x] Workbench 自身工程契约治理：`ENGINEERING_PROFILE.yaml`（`tier: B`、`profiles: [web, cli]`，诚实记录静态站点 + 零依赖 CLI 分类缺口）、`.env.example`（仅记录可选预览端口 `PORT=4173`）、`tools/serve.mjs` `resolvePort()` 范围校验（`1–65535`）。
- [x] 隔离环境补充验证（`ISOLATED_FIXTURE_VALIDATION`）：Claude Code `2.1.296` 自动发现与原生 `Skill` 工具调用（Spec Kit `/speckit-constitution`、AI Hero `/setup-matt-pocock-skills`）；Codex `0.159.0` 宿主环境有界诊断；Specialist（`container` / `eval` / `incident` / `security` / `web-test` / `release`）最小隔离验证。
- [ ] 真实业务项目 Dogfood（Issue #3 保持 `OPEN`）：Beauty-Saas 与微信小程序真机试点继续延期，等待所有者单独指定项目与授权。

## 2026-12-01 Brownfield capability & 0.6.0 convergence

目标：让工作台同时支持 Greenfield 与 Brownfield，收敛信息架构与校验一致性，不新增第五个主工作流。

- [x] `src/brownfield.mjs`：10 个能力分类、6 类变更、按技术栈的工具矩阵、fitness functions、8 步 SOP（映射 11 权威阶段）；已通过 `validateBrownfield()` 接入 `validateCatalog()`。
- [x] `src/oss-first.mjs`：`refactor` 细分（small+低风险→direct，其余→ai-hero，可追溯/大范围→spec-kit）；推荐结果附着 brownfield 导航；修复 `upstreamInstallCommand` 与 `toManifest` 对 `opencode` / `direct` / `specialist` 的命令一致性。
- [x] `src/playbooks.mjs`：新增任务型 `brownfield` 手册（`taskOriented`，不绑定单一 Profile）。
- [x] CLI：只读 `xeng brownfield [--lang] [--json]`、`recommend`、`playbook brownfield`、`status`（含 Windows 盘符大小写一致性与 `--target` 参数校验）。
- [x] Web：重组项目启动器信息架构（项目类型 → 统一任务/范围/风险配置 → 实时主工作流决策与命令 → 阶段路线与交接），折叠方法说明，补齐键盘 tablist 支持与导入错误反馈。
- [x] 安全与冗余清理：修复 `tools/serve.mjs` 反斜杠路径绕过、加固 `parseSimpleYaml` 原型污染防护、移除未引用导出并收敛 README 与方法文档。
- [x] 文档：[methods/BROWNFIELD-ENGINEERING.md](methods/BROWNFIELD-ENGINEERING.md) 为唯一方法入口；[research/2026-12-01-brownfield-capability.md](research/2026-12-01-brownfield-capability.md) 记录案例核验与工具取舍；吸收 PR #46（需求质询协议）、PR #45（跨会话目标对齐）、PR #40（多宿主参考要点）。
- [ ] P1 候选（未实现）：静态诊断工具自动接入、Git 热点分析导航、真实目标仓库的只读工具发现、跨会话恢复增强。
- [ ] P2（仅登记，不实现）：全语言自动重构执行、企业级集中扫描平台、大规模迁移执行集群。
- [ ] 参考案例 `Customer-Service-AI-Agent` 的审计分支尚未并入其 `main`；本仓未重跑其评测（`NOT_RUN`），仅复用已记录的静态事实。

## 2026-12-01 Catalog migration（历史里程碑）

- 删除 `tools/skill-kit.mjs`、`src/install-contract.mjs`、`src/starter.mjs`、`src/workspace.mjs`、`skills/`，以及 `assemble`/`agent-check` CLI 与对应测试。
- `SKILLS` 从“内置候选 Skill”改为只读能力映射；移除 14 个 Skill 的固定数量断言。
- 网站移除 Skills 能力库与项目工作区视图，加入与 CLI 同一规则的 Open Source First 选型面板。
- 新增 `xeng status`：只读 AI Hero / Spec Kit 原生进度，不建任务数据库。
- 收尾：网站与 CLI 共用 `upstreamInstallCommand`，命令携带 `--task/--scope/--risk/--workflow`，选型不再漂移；修正 AI Hero setup/质询/Issue Tracker 与 Spec Kit 原生入口的初学者指南；修正 `status` 的 Git 干净状态；原生调用仍为 `NOT_RUN`。
- 完成上述收尾后停止架构重构，仓库转入真实使用驱动的维护阶段；不再新增工具、治理层、文档体系、安装器或 Agent Runtime。
- 旧内容见 Git 历史；不建立 archive 目录。

## v0.1 已实现（历史）

- 四路线 / 四种 APP 技术选择；基础 + AI 扩展 Profiles 组合。
- 11 阶段可点击视图、8 候选 Skills 搜索和映射。
- 项目需求 / 工具 / Tier 配置、xeng dry-run 命令、Markdown / JSON 浏览器下载。
- 静态本机预览服务器、Node 逻辑测试、CI 计划。
- 工程验收状态阶梯、反馈回流说明、公共 / 私有 Source of Truth 边界。

## v0.2 运行时整合（2026-10-31，已合并）

目标：把旧私有 Engineering OS 的运行时能力语义迁移进 Workbench，并消除运行时依赖。

- [x] 11 阶段 / 13 任务 / 17 个 Profile（13 基础 + 4 叠加）/ 8 候选 Skills 在 `src/catalog.mjs` 中重建。
- [x] 任务路由：type × task × tier × mode × stack → 有序阶段 + Skill 依赖闭包（`src/routing.mjs`）。
- [x] 显式证据状态机与本地报告导入，全部初始 `NOT_RUN`（`src/evidence.mjs`）。
- [x] 7 件项目工作区产物：manifest、ENGINEERING_PROFILE.yaml、Spec、Tickets、ADR、验证计划、发布检查单（`src/workspace.mjs`）。
- [x] 9 件工作区资产：新增路线 SOP 与共享 project_id / base_sha 的完整资产包。
- [x] 4 条路线独立 SOP：前置条件、平台不可替代环节、负例、Gate、失败处理与回退。
- [x] 8 个 Skill 的标准化元数据与 `CANDIDATE` 状态阶梯；无证据不晋级。
- [x] 自包含 8 个 Skill bundle；安装器从本仓 `skills/` 读取，拒绝 `--source`。
- [x] 锁文件 v2 + SHA-256 校验 + 回执 + 受控卸载 / 回滚。
- [x] `tools/xeng.mjs` Node CLI：init / audit / doctor / validate-registry / selftest / task / version。
- [x] 只读项目基线探测，输出 stack / profile / task 建议。
- [x] 五视图网站：启动器、工作流、Skills、工作区、证据。
- [x] `npm run scan` 区分活跃旧仓依赖与历史溯源。
- [x] 迁移清单 `migration/eng-os-split-20261031.json` 与 `docs/MIGRATION.md`。
- [x] 分支合并、CI 与 Pages 回执：PR #12 → `74402bf`；PR #13 → `32e0342`；CI 成功，Pages 已部署。
- [x] 浏览器真实交互与移动端截图复核：1440px / 390px 无头 Chrome。
- [ ] 三个 Agent 的真实 Skill 加载路径：`NOT_VERIFIED`。
- [ ] 真实项目 Dogfood：`BLOCKED`（没有获得授权的真实小程序 / SaaS 项目）。

## v0.2.1 工程内容补全（2026-10-31）

目标：逐文件核对旧仓，补齐尚未承接的工程内容；不重做网站、不新增第二套生命周期。

- [x] 文件级语义对账：冻结快照 106/106 文件，逐项 disposition。
- [x] 三份 Profile 操作手册（AI 应用日常、RAG 从零、Agent 从零）重构为 `src/playbooks.mjs`、网站视图与 `xeng playbook`。
- [x] 工作区新增实施计划、复盘、外部需求简报、PR 模板、Git 工作流、工程 Playbook；条目 10 → 16。
- [x] G-01：`src/git-workflow.mjs`、`docs/GIT_WORKFLOW.md`、仓库级 PR 模板、`xeng init` 项目级 Git 指南。
- [x] G-02：worktree 与 Claude Code / Codex / OpenCode 操作要点。
- [x] G-03：postmortem、implementation-plan、external-demand、PR 模板。
- [x] L0–L6 保留为 `xeng maturity` 缺口诊断；L6 不由静态审计宣称。
- [ ] 独立第三方复核（`INDEPENDENT_REVIEW_NOT_RUN`）。

## AI-Native Spec–Skills–Harness–Loop 方法完整落盘（2026-10-31；按提交、CI 与 PR 验证）

- [x] 将原方法名称、五组件定义、全流程及 Workbench 唯一模块映射写入 `docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md`。
- [x] 建立带原始 SHA 的 Matt Pocock Skills / Ralph / OpenAI Harness 来源清单和许可证边界；不 Vendor 任何第三方代码。
- [x] 建立端到端灯塔试点 SOP（样例 Spec、Tracer Tickets、Harness Contract、Loop 记录、Agent 启动提示词及验收清单）。
- [x] 补充 AI 原生产品设计与 Agent Architecture Card（用户任务、价值指标、非 AI baseline、Tool/State/HITL/Eval、负例）。
- [x] 补充 Skill Engineering Factory（Skill 结构、Code Expert Skill 样例、正负触发/行为评测、供应链与证据晋级）。
- [x] 使 Workbench 站点首页及 CLI 可发现完整开发范式与上述两类新增资料。
- [x] `xeng method [overview|sources|pilot] [--json]` 只读 CLI 入口与回归测试。
- [ ] 在真实产品仓实测 Harness 反馈链/一张 Ticket 的有界 Loop，保存可复核证据。
- [ ] 历史候选：将迭代预算转为可执行的单任务锁/超时/成本 Gate。当前不建设独立 Loop Runner；仅在真实试点有重复阻断并另获 Owner 批准时评估最小控制。
- [ ] Agent 实际调用第三方 Skill 的兼容性、许可证和供应链试验；未经批准不安装。
- [ ] Code Expert Skill 自动生成器与跨项目行为评测工具（此次仅落盘生成 SOP、模板和评测契约）。
- [ ] 真实全栈 Demo、用户验收、跨项目模式晋级；不得使用 Workbench 的 CI 代替。

状态：`METHOD_DOCUMENTED_AND_ROUTED`（仓库方法与入口层；与真实执行分层）；`HARNESS_LOOP_RUNTIME_NOT_IMPLEMENTED`；`REAL_PROJECT_DOGFOOD_NOT_RUN`。详情见[方法定义](methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md)。

## v0.2.2 AI-Native 全栈交付整合（2026-10-31；已合入 PR #30）

> 交付整合分支已合入 `main`（merge commit `0a6e49b`）。PR #31 是学习体系文档，不是交付整合。`[x]` 表示已实现并通过 CI `verify` 与本地 `npm run verify`。

目标：在方法文档之上补齐可执行的兼容视图；不新增第二套生命周期。

- [x] `src/delivery.mjs`：8 宏阶段 G0–G7、18 项活动 A01–A18，全部映射回 11 权威阶段。
- [x] 四路线覆盖清单 + AI Overlay 权限规则（不能绕过平台 Gate）。
- [x] 商业交付状态 `CODE_TESTED → CI_VERIFIED → STAGING_VERIFIED → RELEASED → CONSUMER_ACCEPTED`。
- [x] 有界 Loop 阶段与 7 个终止状态，映射到既有证据状态，额外原因用 `stop_reason`。
- [x] Ticket Harness 契约字段生成到 `src/starter.mjs`（`CONTRACT_DEFINED_NOT_RUNTIME_ENFORCED`）。
- [x] Skills 冲突矩阵与上游 pin/许可证核验（更正 Matt Pocock v1.3.1 commit；不替换既有 `5beb35b` 研究 pin）。
- [x] 扩展 `xeng method`（`activities` / `activity <id>` / `matrix` / `--template`），并新增 `xeng matrix / delivery / skills-matrix`。
- [x] `validateDelivery()` 接入 `validateCatalog()` 与 `npm run check`。
- [x] 三报告整合文档 `docs/research/2026-10-31-ai-native-fullstack-synthesis.md` 与 `docs/METHOD.md`。
- [ ] 工具层强制 `allowed_files` / `allowed_commands`（当前仅字段）。
- [ ] 真实项目执行 `CODE_TESTED` → `CONSUMER_ACCEPTED` 证据链。

## v0.2.3 Agent 编排适配（2026-10-31；已合入 PR #32）

> 目标：让同一套交付契约可选择不同 Agent 执行环境，不新增第二套生命周期。`[x]` 表示已实现并通过 CI `verify` 与本地 `npm run verify`（merge commit `1f9ebf0`）。
>
> 2026-11-30：本层已退役（`src/orchestration.mjs`、`xeng orchestrator`、`docs/ORCHESTRATION.md`）。它从未有真实 Provider 执行，工作台不再管理执行 Runtime。以下保留为历史记录。

- [x] `src/orchestration.mjs`：Orca / Herdr / Multica / Tern 只读能力注册表与 OMP / Claude Code / Codex / OpenCode 运行时清单。
- [x] 上游核验：固定 commit、许可证、平台与 OMP 支持，逐项标记 `VERIFIED_UPSTREAM / UNVERIFIED / BLOCKED`。
- [x] `xeng orchestrator list|doctor|plan|receipt`：默认只读；未安装如实报告，不报成功。
- [x] `PLAN_ONLY / DRY_RUN` 交接计划：复用 16 字段 Ticket Harness 契约；不执行命令、不写文件、不联网。
- [x] 静态隔离检查：单写入者、`allowed_files` 冲突、依赖成环、审查者独立性。
- [x] 外部回执导入固定 `UNTRUSTED`；不得自称 `VERIFIED`，不得自动提升证据状态。
- [x] 安全负例：路径穿越、绝对路径、Shell 链接 / 重定向注入、错误 SHA、未授权组合均被拒绝。
- [x] `validateOrchestration()` 接入 `validateCatalog()` 与 `npm run check`；网站新增只读「Agent 编排」页签。
- [ ] 真实 Provider 安装与执行（当前 `REAL_PROVIDER_NOT_TESTED`）。
- [ ] 运行时锁、自动重试与失败恢复（当前只有计划检查）。
- [ ] Multica 许可证、部署成本、数据流与鉴权审查通过后再评估可执行依赖。
- [ ] Tern 结束闭测并给出 Windows / WSL2 支持声明后再评估。

## v0.4 文档真实性、流程/Skill 现代化与协作装配（2026-11-01）

目标：把审计发现落成可复核的文档、14 个候选 Skill、按产物的 2026 Gate 与可校验的协作模型；不新增第二套生命周期。

- [x] 对抗审计 `docs/research/2026-11-01-skill-and-flow-audit.md` 与需求 R1–R20。
- [x] Skills 8 → 14，现有 8 个重写，frontmatter 迁移到 agentskills.io 标准。
- [x] catalog/delivery 阶段与活动主用 Skill 修复；每阶段至少 1 个 required Skill。
- [x] 四条路线 SOP + AI Overlay 增加 2026 平台/合规 Gate 与 token 测试。
- [x] `src/collaboration.mjs`、`delegation-plan.md`、`intent.md` 与人工 Gate。
- [x] `clampStageIndex`、`xeng task --json`、`xeng assemble` 推荐 Skill、CI `scan`。
- [x] 文档真实性修正与 `docs/DEPLOYMENT.md` 等六份缺失文档。
- [x] 六阶段 crosswalk 与 `docs/METHOD.md` 对照。
- [x] `npm run verify`、`npm run build`、1440/390 截图与 PR #34（已合并为 `9584142`，Pages 已在合并后部署）。

## v0.5 四条常见应用路线的完整开发流程与 Skill 装配（2026-11-01）

目标：让 SaaS、企业自研、微信小程序、移动 APP 四条路线各自回答“开工前要什么、从哪一步做到哪一步、每步用什么 Skill、缺什么证据就不能继续”；11 阶段仍是唯一生命周期。

- [x] `src/route-packs.mjs`：开工前检查、11 阶段流程、Gate 阶段归属、负例、Skill 侧重；Gate 引用 `ROUTE_SOPS` 不复制。
- [x] `validateRoutePacks()` 接入 `validateCatalog()`；阶段、Skill、Gate 覆盖与唯一性断言。
- [x] 工作区新增 `<slug>-route-pack.md`（产物 19 / 17 / 18）。
- [x] `xeng route-pack [type] [--json]`，`task --json` 增加 `routePack`。
- [x] 站点「路线与路线包」页签内展示路线包；不新增视图、页签或 DOM id。
- [x] `docs/routes/*.md` 由 `npm run routes:docs` 生成，`npm run check` 拒绝漂移。
- [x] 文档同步：README、ARCHITECTURE、METHOD、ROUTE_COMPLIANCE、CLI_REFERENCE、CATALOG_CHANGES、PRODUCT-GUIDES。
- [ ] 真实项目验证路线包：每条路线至少一次真实项目走完并记录哪些检查项无效或缺失。

> 状态：`MERGED_NOT_REAL_PROJECT_VERIFIED`。PR #35 已合并为 `7651f35`；`main` 的 Workbench checks 与 Pages 部署成功。路线包内容仍未经真实项目验证。

## v0.3：真实项目 Dogfood

- [ ] 已有微信小程序真实仓库：固定 base SHA，导出 Spec + 3 张可执行 Ticket。
- [ ] xeng init 对目标实际目录 dry-run 成功；人工批准写入，产生项目局部配置。
- [ ] 端到端真机测试产生用户可查验回执；问题反馈保留在项目仓。
- [ ] 第二个 SaaS 项目验证多租户负例、迁移、部署 / 回滚，审查 Profile 兼容性。
- [ ] 用真实项目验证 Skill bundle 的 references/ 深度、许可证与目标仓库公开性检查。
- [ ] Claude Code / Codex / OpenCode 的实际消费路径及负例测试。
- [ ] 可导出的项目 starter bundle，兼容原项目本地规则。

## v1.0：可信工程系统

- [ ] 正式可追溯的本地项目进度及证据导入，状态模型不允许 UNKNOWN→PASS。
- [ ] 真实跨项目试点证明流程重用收益；量化开发工时、返工与错误阻断。
- [ ] 改进反馈 → 候选规则 / Skill → 真实复用 → 源仓 PR → 版本化发布。
- [ ] 安全、私有源边界、可访问性、移动端与用户体验的综合复核。
- [ ] 旧仓退役：需所有者确认、两个项目验证、只读归档与回滚方案（`DECOMMISSION_NOT_VERIFIED`）。

**不要以文档数量、Skills 数量或网站 UI 完成度代替生产交付。**
