# 存量工程方法（Brownfield Engineering）

> 唯一权威的 Brownfield 方法入口。它复用 11 阶段生命周期与所选上游主工作流，不新增生命周期、任务系统、证据系统、Skill 安装器或 Agent Runtime。机器可读数据在 `src/brownfield.mjs`；任务型手册在 `src/playbooks.mjs` 的 `brownfield`；CLI 导航为 `xander brownfield` 与 `xander playbook brownfield`。

## 1. 权威边界

- 11 阶段、任务路由、Profiles、证据模型与项目本地规则仍是权威（见 [ARCHITECTURE.md](../ARCHITECTURE.md)）。
- 一次任务只选一个主工作流：`direct / ai-hero / spec-kit / specialist`（见 [../research/2026-11-30-oss-first.md](../research/2026-11-30-oss-first.md)）。
- 本方法只做分类、导航与决策建议。它不安装工具、不扫描目标仓库、不执行改造、不提升证据状态。
- 能力分类（Onboarding / Architecture Review / Refactoring …）是导航，不是十个强制 Skill，也不是第二套状态机。

## 2. Greenfield 与 Brownfield 的区别

| 维度 | Greenfield | Brownfield |
|---|---|---|
| 起点 | 空白或近乎空白 | 已运行的代码、数据、配置与使用者 |
| 主要风险 | 需求不清、过度设计 | 破坏现有行为、数据/契约兼容、隐性依赖 |
| 第一动作 | 定义范围与 AC | 只读还原现状并固定行为基线 |
| 验证重点 | 新功能正确 | 行为等价 / 兼容 / 回滚 |
| 合法结论 | 继续实现 | 也可能 `NO_CHANGE_RECOMMENDED` |

同一套 11 阶段可以承载两者；区别在证据与停止条件，而不是另建流程。

## 3. 重构、修复、清理、迁移、重写的区别

必须先声明变更类型（`src/brownfield.mjs` 的 `CHANGE_CLASSES`），再动手：

| 类型 | 含义 | 验收要求 |
|---|---|---|
| 纯行为保持型重构 | 公共行为不变，只改内部结构 | 前后等价测试；有意的行为变化单独列出 |
| Bug Fix | 修正缺陷行为 | 失败用例转绿 + 根因 + 回归 |
| 安全行为纠正 | 例如风险分类从放行改为拒绝 | 独立负例 + fail-closed 证明 + 安全回归 |
| 功能变更 | 新增或改变可观察行为 | 独立 AC + 负例 + 影响范围验证 |
| 配置与数据迁移 | 扩展/迁移/收缩 | 双向兼容 + 升降级验证 + 回滚 |
| 仓库整理 | 只整理代码/文档/配置 | 无引用证据 + 静态检查 + 命令一致 |

**安全行为纠正不是纯重构。** 把「放行」改为「拒绝」会改变业务行为，必须有自己的契约与验收，不能伪装成行为保持型重构。

## 4. 如何判断是否真的需要重构

依次回答：

1. 业务目标或可靠性目标是否明确？没有目标就只是「感觉乱」。
2. 问题是否有源码证据（file:line、调用链、真实失败样本），而不只是行数、文件数或复杂度分数？
3. 维护成本是否可量化（改动频率、缺陷密度、上手时间）？
4. 最小变更能否在不改变主架构的前提下解决问题？
5. 收益是否明显高于回归风险？

任一关键问题答不上来时，正确输出是 `NO_CHANGE_RECOMMENDED` 并停止，而不是启动全仓重写。代码行数、文件数量、复杂度分数、静态工具告警只作线索，不直接认定为架构缺陷。

## 5. 接管陌生项目（Codebase Onboarding）

只读步骤：

1. 读 `README`、`AGENTS.md`、`CLAUDE.md`、ADR、CI 配置与锁文件。
2. 标注技术栈与真实运行入口。
3. 还原模块职责、依赖方向与关键调用链。
4. 标注数据流、状态归属、外部接口与副作用边界。
5. 记录 Git 分支、HEAD、dirty、开放 PR 与并行工作树。
6. 记录现有测试与真实部署证据。
7. 显式列出 `UNKNOWN`。

不要在只读阶段运行未知仓库中的脚本、构建、安装、Git Hooks 或网络请求。无法访问真实系统时保留 `UNKNOWN`，不猜测。

## 6. 架构审计（Architecture Review）

`improve-codebase-architecture` 是首选原生入口（AI Hero 主工作流下）。它做的是：选择审计范围、看 Git 热点、做 Deep Module 诊断、生成 HTML 候选报告、让用户选择、质询方案。

离线/只读约束：

- 只执行获准的只读审计部分。
- 上游报告若引用 CDN、打开本地浏览器或修改领域文档，不视为只读；在受限环境中跳过并记录。
- 原生工具不可用时，允许 Coding Agent 直接依据项目事实做轻量只读审计，不要求先安装工具再审计。

审计输出应包含：带 `file:line` 的证据索引、按收益/风险排序的候选、明确「无需处理」的观察、是否迁移的结论与停止点。单个重点问题可按「证据 → 影响 → 最小修复 → 风险 → 收益」记录。

## 7. 行为基线（Characterization Testing）

改动前记录：

- base SHA、工作树与环境状态。
- 公共接口与可观察行为。
- 核心业务不变量与已知失败。
- 现有测试基线、依赖版本与数据/配置版本。

无测试的旧代码先补 characterization / contract 测试。**不得修改原测试以掩盖回归。** 已知缺陷不应被永久固化；如需纠正，单独记录期望的行为变化与验收条件。

## 8. 如何选择成熟开源工具

原则：

1. 先复用项目已有工具与版本，不新增长期双 linter / 双 codemod。
2. 只读优先，批量修改必须支持预览或 dry-run。
3. 核对许可、维护状态、是否需要网络、退出码与已知误报。
4. 不用 GitHub Stars 决定选型。

`xander brownfield --lang <stack>` 与工作台「存量工程」页列出候选工具。代表性选择：

| 技术栈 | 侦测/结构 | 架构防退化 | 机械改造 |
|---|---|---|---|
| Python | Ruff、Vulture、Radon、ast-grep | import-linter | LibCST、Rope |
| JS / TS | dependency-cruiser、Knip、ast-grep | dependency-cruiser | ts-morph、jscodeshift、TS Language Service |
| Java / Kotlin | PMD、SpotBugs | ArchUnit | OpenRewrite（`rewrite:dryRun` 先预览） |
| Go | Staticcheck、go vet、gopls | go test / go vet 的 import 图断言 | gopls |
| C# / Rust | Roslyn analyzers / Clippy、cargo-machete | 项目测试框架 | `dotnet format` / `cargo clippy --fix` |

明确不采用：托管式全仓自动重写（需上传源码/凭据）、仅按 Stars 选型、强制引入 Clean Architecture / DDD 框架、自研跨语言架构规则引擎。

## 9. 局部重构

- 一个任务解决一类明确问题。
- 在可测试接口后改善内部结构。
- 删除无价值的重复与抽象。
- 用 TDD 或先建行为保护测试。
- 纯机械变更优先成熟 codemod / LSP；批量转换先预览差异，再授权应用。
- 采用可独立验证、可回滚的小步 commit。
- 禁止把目录搬迁等同于架构改善。

## 10. 安全迁移重大架构

只有确认需要迁移时才考虑兼容层、双跑、Feature Flag、Strangler Fig 或 Branch by Abstraction：

1. 扩展：新旧路径并存，写兼容。
2. 迁移：把流量/数据逐步切换，双向兼容。
3. 收缩：删除旧路径，保留回滚窗口。

迁移必须有回滚方案；没有回滚方案不得开始。高风险的数据库、状态、并发与持久化变更要在真实依赖上验证，而不是只跑 mock 单测。

## 11. 并行 Coding Agent 冲突

- 开工前记录 base SHA 与工作树状态。
- 使用独立 worktree；不覆盖其他 Agent 的进行中改动。
- 发现开放 PR、dirty worktree 或重叠文件时，提示冲突并缩小范围，不强行覆盖。
- 写者不得审批自己的变更；合并需要项目所有者明确批准。

## 12. 影响范围测试

| 变更 | 最低验证 |
|---|---|
| 文档/格式 | 链接、一致性、必要静态检查 |
| 局部纯逻辑 | 单元测试 + 相关调用者回归 |
| 公共 API / 跨模块 | 契约测试 + 集成测试 |
| 数据库/状态/并发/持久化 | 真实依赖 + 故障场景 |
| 权限/安全/支付/副作用 | 独立负例 + 安全门禁 |
| 模型行为（AI） | 相关 Eval（仅当输入/工具/状态/检索/行为变化时） |

复用目标项目自身验证规则，禁止降低其必需安全与 CI 门禁。不以代码变短或测试数量增加冒充业务收益。

AI 项目按影响范围区分：`--impact docs|deterministic` 可把 Eval 降为建议，但 `unknown`（默认）、`contract`、`state`、`security`、`model-behavior` 仍要求 Eval；未提供影响范围时保持 required，不擅自取消。Eval 是证据种类，不等于默认全量真实模型评测。

## 13. 架构防退化（Fitness Functions）

只保护真实存在且已被项目接受的约束。常见可执行规则：

- 领域层不得依赖基础设施实现。
- 禁止 API 跳过授权直接执行高风险操作。
- 禁止多个模块重复实现同一核心状态转换。
- 禁止新增循环依赖。
- 禁止已退役接口重新进入生产调用路径。
- 禁止配置权威来源再次分裂。

复用 `import-linter`（Python）、`dependency-cruiser`（JS/TS）、`ArchUnit`（Java）或目标项目测试框架。历史违规可用基线逐步收敛，但不得允许新增违规，也不得掩盖安全问题。不因加规则而引入大量无价值测试。

## 14. 验收与停止

交付时说明：

- 变更前后对比与已解决问题。
- 保留的架构决策。
- 受影响行为与有意的行为变化。
- 测试环境、命令、结果和准确 SHA。
- PR 与 CI 状态。
- 回滚方案。
- 尚未验证的事项。
- 剩余技术债与最终停止原因。

达到批准范围即停止，不自动开展下一轮全仓审计。状态固定为 `BROWNFIELD_NAVIGATION_NOT_EXECUTED`；任何真实测试、CI、发布与验收记录留在目标项目，不在本仓伪造。

## 15. 跨会话恢复

恢复时优先读取目标项目已有的：

- Git 分支、HEAD、dirty、open PR 与 worktree。
- 项目审计报告与 ADR。
- 上游原生 Spec / Tickets / Tasks（AI Hero `.scratch/`、Spec Kit `specs/`）。
- `xander status --target <dir>` 的只读进度。

需要知道：当前治理目标、已选主工作流、base SHA、已批准范围、已完成/未完成、阻塞项、下一项最小任务、已达成的停止条件。不建立第二套任务数据库，不把派生摘要当作事实来源；无法获取外部 Issue 状态时明确限制。

## 16. 参考案例（脱敏）

`Xander-Xai/Customer-Service-AI-Agent` 的 2026-11-30 存量治理是可核验的真实参考：先只读架构审计，确认主架构自洽、无需整体迁移；模块级 import 环为零；只对少数高收益问题做定点重构（模式结果合并、风险判定收敛、状态/配置单一来源），保留原业务架构、公共接口与并行工作树，其余登记为剩余技术债。

该审计与三个提交位于分支 `refactor/arch-convergence-20261130`，截至 2026-12-01 **尚未并入 `main`**。核验细节与证据级别见 [../research/2026-12-01-brownfield-capability.md](../research/2026-12-01-brownfield-capability.md)。案例只用于提炼通用方法，不复制其业务规则、状态结构或数据库选型。

## 17. 相关入口

- 机器可读数据：`src/brownfield.mjs`
- 任务型手册：`xander playbook brownfield` / 网站「工程 Playbook → 存量工程」
- 选型：`xander recommend --task refactor --scope small --risk low`
- 工具导航：`xander brownfield [--lang <stack>]`
- 现有方法导航：[../METHOD.md](../METHOD.md)、[UPSTREAM-SOURCES.md](UPSTREAM-SOURCES.md)

## 18 个质量审查维度与按风险选择（2026-12-07）

这是检查视图，不是新生命周期、强制任务列表或 18 个新 Skill。以 [既有阶段与 Gate](../METHOD.md)、项目 Profile/合同为准。发现问题不等于必须整改；按用户目标、严重度、可复现证据、影响、成本排序。

| 维度 | 检查 | 实际验证示例 |
|---|---|---|
| 产品价值 | 真实需求、可用结果 | 用户试用/反馈 |
| 需求完整性 | 遗漏、范围漂移 | Spec、REQ/AC→任务→证据 |
| 功能正确性 | 主流程、边界、异常 | 单元/集成/E2E |
| 架构 | 职责、依赖、耦合、契约 | 调用链、ADR、fitness functions |
| 代码质量 | 重复、复杂度、维护性 | Review、Lint、静态分析 |
| 接口 | schema、参数、错误码、兼容 | OpenAPI、契约测试 |
| 数据 | 一致性、事务、迁移、恢复 | 真实测试库、迁移/恢复演练 |
| 安全 | 鉴权、越权、密钥、漏洞 | ASVS、独立主体负例 |
| 隐私合规 | 授权、日志、个人信息 | 数据流/留存/脱敏检查 |
| 可靠性 | 并发、幂等、故障、恢复 | Soak、故障注入、副作用检查 |
| 性能成本 | 延迟、吞吐、资源、费用 | 控制变量、重复实测 |
| 测试可信度 | 弱断言、删改、跳过、作弊 | 独立审查、负控、必要时变异测试 |
| UI/UX | 空/错误/加载态、响应式、可访问性 | 浏览器、截图、真实设备 |
| 供应链 | 漏洞、许可证、构建来源 | SCA、SBOM、固定依赖 |
| 部署发布 | 环境、迁移、回滚 | CI/CD、预发、发布回执 |
| 可观测运维 | 日志、指标、告警、恢复 | 真实运行与演练 |
| 工程资产 | Git/Issue/PR/版本、证据、文档 | SHA 对账、保全、一致性 |
| AI 专项 | 模型/RAG/Agent/工具、标签、成本、授权 | 真实 Provider Eval、Oracle、Trace、HITL |

低风险检查 diff、相关回归、必要构建；中风险增加 Spec、集成/E2E、代码审查及受影响的安全/性能；高风险增加威胁分析、权限/副作用负例、真实依赖、故障恢复、独立验收、发布回滚及 Owner 风险决策。不得借此降级已有 Profile 强制 Gate。安全、数据、支付或生产访问不按代码行数定风险。

存量治理顺序（映射已有生命周期）：冻结目的/范围/基线 → 只读真实调查与 characterization → 风险/影响分析 → 固定发现 ID 及验收（复用已有治理总账或原生任务）→ 批准有限整改 → 定点修复和独立回归 → 原始发现逐项处置/最终验收 → 发布或冻结、记录残余风险。每条发现保留原始证据、复现、根因或待查项、责任、处置、停止条件；已修复只核验，不重复开发。未解决、外部阻塞、批准不做、接受限制分别记录，不冒充 PASS。不可恢复历史证据降级旧声明，不虚构。达到批准的交付标准停止，不以零 Issue、100% 分数或无限全仓审计为目标。

工具按现有栈和风险选用：Python pytest/Ruff/import-linter；Java JUnit/ArchUnit；JS/TS 原生测试、dependency-cruiser、Playwright；安全参考 ASVS/SSDF，依赖扫描、SBOM；项目已有 CI、真实日志、监控与回滚。此清单不构成安装授权。
