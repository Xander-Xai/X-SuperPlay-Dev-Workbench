# WB-REQUIREMENT-GUARD-001 · 需求守护与独立验收能力沉淀（2026-12-14）

> 状态：`CONTRACT_DOCUMENTED`；`PILOT_NOT_RUN`。本文件是 Owner 提交的 `SPEC-WORKBENCH-REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE` 在本仓的执行合同、能力对照账本与验证记录。
>
> 范围：**仅文档与模板**。未修改代码、测试、CI、工具、受保护清单或发布配置；未 push、未 merge、未 release、未部署。缺失能力中需要改核心执行引擎或新增治理门禁的部分，按 SPEC 要求另提最小方案，本记录不实施。
>
> 权威边界：需求与任务状态的权威仍是目标项目的原生 Spec / 任务 / Owner 指定治理总账。本文件是 Workbench 自身的能力沉淀记录，不是第二套任务数据库，也不构成运行时依赖。

## 0. 验收合同

| 字段 | 值 |
|---|---|
| `contract_id` | `WB-REQUIREMENT-GUARD-001` v1 |
| `requirement_source` | Owner 于 2026-12-14 提交的 SPEC 全文（本仓外输入，未复制敏感内容） |
| `requirement_ids` | `WB-01` … `WB-12`（见 §2） |
| `base_sha` | `d1576dbfdfc5fc66704f578a32ee8ab39fb7a093`（`main`，2026-12-14；本分支起点） |
| `candidate_sha` | `71c2b8d7ca606da8ac188f05c6ae4ee3debfeb32`（被验收的 docs-only 候选；本地，未推送）。本文件的后续证据提交只记录该 SHA，不改变候选内容 |
| `allowed_paths` | `docs/`、`README.md`、`AGENTS.md`（仅一行入口链接） |
| `forbidden_actions` | 修改 `src/`、`tools/`、`test/`、`.github/`、`governance/`、`package.json`；push / merge / deploy / release；安装依赖；联网安装或外部写入 |
| `non_goals` | 新建多 Agent 编排平台、数据库/服务、管理界面、向量记忆、验收平台；批量新建 Skill；同时改造所有接入仓库；重构 Workbench |
| `budget` | 单活动任务；整改复验 ≤2 轮；无真实试点证据时不报告效率提升百分比 |
| `stop_conditions` | 完成能力核对、最小文档/模板补齐、`npm run verify` 通过、生成本地候选提交后停止 |
| `change_rule` | 目标、非目标、验收标准或门禁变更需 Owner 明确决定并升级合同版本；旧结论不自动继承 |

## 1. 审计方法（可复核）

1. **只读审计**：10 个只读子代理，先按能力对分组审计 `WB-01`…`WB-12` 与横切基础设施（规则入口、Skill 加载、Harness、任务/进度、worktree、审查/验收/回归、人工 Gate、CI、历史冻结、既有模板资产），再交叉复核结论。
2. **对抗复核**：3 个独立复核代理逐条打开被引用的 `path:line`，检查文档措辞与实际入口、导出、CLI 分发、测试是否一致；只信实读代码，不信文件名与摘要。
3. **基线验证**：改动前在本机执行 `npm run verify`，`check / scan / security / test` 全部通过，`362` 项测试 `PASS`（§7）。
4. **本机约束**：外部链接（SPEC §11）在本环境不可访问，未作为权威引用（§7.3）。

判定口径：`EXISTING` = 有真实入口且被测试/CI 覆盖；`PARTIAL` = 有部分机制但缺少 SPEC 要求的关键契约或不能端到端证明；`MISSING` = 确认不存在；`DUPLICATE` = 新增会重复现有能力；`DEFERRED` = 暂不值得投入；`BLOCKED` = 权限/环境/证据不足。文档措辞、文件名存在本身不构成 `EXISTING`。

## 2. A. 能力对照矩阵（WB-01 … WB-12）

判定见 §1 口径。所有条目都写了“本次补齐”，因为**没有一项能在不改代码的前提下达到完整 `EXISTING`**：已有的是可执行片段，缺的是把片段固定成单一合同/矩阵并在合并前强制。逐条对抗复核见 §2.1。

| ID | 判定 | 现有机制（代码/文档证据） | 本次补齐（文档/模板） | 可复核检查 | 剩余限制 |
|---|---|---|---|---|---|
| WB-01 Requirement Guard | `PARTIAL` | `decideNext` 的批准门：未批准不实现、已批准需可追溯引用（`src/agent-contract.mjs:379-398`）；需求引用与总账处理（`normRequirement`，`:701-768`）；`REQUIREMENT_REF_NOT_TASK_INPUT` 防止把需求引用当作任务完成（`:494-496`）；`EXISTING_APPROVED_RESUME` 区分存量续跑与新 intake（`:505-508`）；Owner 授权把 `requirementRef` 绑定到写入范围（`src/harness-guard.mjs:248-369`）；交接中的需求原文区块（`src/handoff.mjs:56-59`）；总账只做只读索引（`docs/AGENT_ENTRY.md` 恢复协议第 3 条） | 四类来源分类：Owner 明确需求 / 后续调整 / Agent 建议 / 工程实现细节；调整必须留下 Owner 批准记录（方法 §3、§5、§6） | `node --test test/agent-plan.test.mjs`；`xander plan --requirement unknown` 返回 `NEEDS_CLARIFICATION`，`draft` 或 `approved`（无引用/总账）返回 `AWAITING_APPROVAL` | 需求内容不做语义解析；分类是文档约束；低风险有界任务按设计可先做；`CONTRACT_ALIGNMENT.md` 的 `originalRequest` 冻结声明已无代码对应，属历史快照漂移 |
| WB-02 Acceptance Contract | `PARTIAL` | `TICKET_CONTRACT_FIELDS`（`src/delivery.mjs:490`）；`plan` 输出 `baseSha`、阶段门禁与 `stopConditions`；`xander connect authorize` 用 Spec 摘要 + 基线 SHA + 允许路径做可执行钉住（`tools/connect-cli.mjs`、`src/harness-guard.mjs`）；`guard-context` 在宿主未提供时从 guard-config 绑定 `taskId`/`requirementRef`（`tools/guard-context.mjs:132-138`）；`xander governance` 可本地只读校验受保护资产（`tools/xander.mjs:1657`）；冻结记录带 `revisions[]`（`docs/requirements/2026-12-12-wb-harness-001-freeze.json`） | 单任务合同模板：需求版本、基线 SHA、AC、非目标、允许范围、安全门禁、停止条件、变更规则（方法 §5） | `node --test test/delivery.test.mjs`；`node --test test/harness-connect.test.mjs` | `plan` 无 AC 列表、非目标、`allowedPaths`；票据合同是 `CONTRACT_DEFINED_NOT_RUNTIME_ENFORCED`；AC 不可变仅在 opt-in 授权记录存在时生效；受保护资产治理工作流 `disabled_manually`（E-16：单一必需检查） |
| WB-03 Developer Role | `PARTIAL` | `validateDelegation()`：写者 ≠ 审者、独立 worktree、文件所有权不重叠（`src/collaboration.mjs:81-129`，仅测试调用）；静态契约 `validateCollaboration()` 由 `npm run check` 执行（`src/engine.mjs:309`）；`DELEGATION_FIELDS` 与 `collaborationPlan()` 已是委派模板（`src/collaboration.mjs:41,131-153`）；开发测试保护策略 `ACCEPTANCE_TEST_POLICY`（`src/delivery.mjs:505`）；Guard 限定允许路径与操作（`src/harness-guard.mjs`）；`evidence-hardening` 拒绝测试退化（`src/evidence-hardening.mjs:32-114`） | Developer 权限矩阵与“不得修改已批准需求/验收裁决”（方法 §3.1） | `node --test test/collaboration.test.mjs`；`node --test test/harness-guard.test.mjs` | 把写者绑定到 `allowed_files/allowed_commands` 需要把 `validateDelegation` 接入 CLI/CI，属代码改动，**需 Owner 决定**；角色身份是字符串而非已验证主体；本地 Hook 可被特权 Agent 修改；治理工作流非必需检查 |
| WB-04 Independent Reviewer Role | `PARTIAL` | 独立审查判定：reviewer/implementer 同时给出且不同（`src/agent-contract.mjs:174-195`）；审查证据门禁与 `NEEDS_INDEPENDENT_REVIEW`（`:635-652`）；`review` 证据类型（`src/evidence.mjs`）；`AGENTS.md:33` 记录没有强制 reviewer | Reviewer 只读边界、不新增门槛、回执字段与 `reviewed_sha`/`evidence_sha` 区分（方法 §3.2、§6） | `node --test test/agent-contract.test.mjs`；`xander plan --reviewer x --implementer x` 不构成独立审查 | 字符串不同不是两个真实执行者的证明（本仓 SPEC E-11 已记录）；PR 模板无 reviewer 签署字段；Guard 在强制路径把 reviewer/implementer 传为 `null`，只升级为 `REQUIRE_OWNER_DECISION`；E-16 记录 CI 只有单一必需检查 `verify`；远端必需审查者 `BLOCKED` |
| WB-05 Evidence-based Acceptance | `PARTIAL` | 证据状态机：`VERIFIED` 终态且必须有 command/result/artifact 与已执行层（`src/evidence.mjs:5-41`）；`stageGateSummary` 要求每个必需门禁都 `VERIFIED` 且无冲突（`:94-137`）；导入报告默认不可信；身份链绑定 `sourceCommit`（`src/evidence-identity.mjs:15-59`）；`xander evidence audit` 重建 artifact digest 绑定候选字节（`tools/evidence-audit-cli.mjs:88-102`）；契约版本由 `validateAgentContract` 校验（`src/agent-contract.mjs:921-926`）；五层交付状态常量（`src/delivery.mjs:436-444`） | 验收项记录模板：需求 ID、合同版本、候选 SHA、源码、测试、实际证据 + 五层状态（方法 §5、§6） | `node --test test/evidence.test.mjs`；`node --test test/evidence-hardening.test.mjs`；`xander evidence audit` | 证据项 schema 不含 `requirementId/contractVersion/testRef/sourceRef`（`src/evidence.mjs:42-64`）；`gates.deliveryState` 固定 `NOT_INFERRED`；digest 只证明字节一致 |
| WB-06 Persistent Acceptance Matrix | `PARTIAL` | 本仓已有 RTM 与冻结 revisions 先例（`docs/requirements/2026-12-11-wb-harness-001.md` §12、freeze JSON `revisions[]`）；过期证据拒绝（`src/evidence-hardening.mjs:32-39`）；`decideNext` 同时阻断缺失身份、未知目标 SHA、脏工作树与冲突证据（`src/agent-contract.mjs:445-469`）；`stageGateSummary` 防静默聚合（`src/evidence.mjs:94-137`）；`transition()` 历史在内存中且时间为 `UNRECORDED` | 验收矩阵模板：逐项状态 + `supersededBy/correctsPrior/previousCandidateSha/reason`（方法 §4、§6） | `node --test test/evidence-hardening.test.mjs`；`node --test test/evidence.test.mjs` | 没有持久化/机器校验的矩阵；跨任务聚合明确未实现（`docs/CONTRACT_ALIGNMENT.md:93`）；现有矩阵靠手工维护 |
| WB-07 Evidence-based Handoff | `PARTIAL` | `stageHandoff()` 生成含项目身份、基线与 `NOT_RUN` 的交接（`src/handoff.mjs:4-81`，身份块见 `src/identity.mjs:26-43`）；前端只写剪贴板（`src/app.mjs:251-262`）；会话回执追加写入（`tools/harness-hook.mjs:135-154`）；`connect` 清单持久化 baseSha 与绑定摘要（`tools/connect-cli.mjs:451-473`）；`xander status` 读取原生进度 | 持久化回执模板与 `reviewed_sha` 规则（方法 §6）；把“交接 = 回执 + 原地更新”写成固定协议（方法 §7） | `node --test test/handoff.test.mjs` | 交接是复制文本，不含真实变更集/测试结果；会话回执不含 HEAD/改动文件/证据定位；`connect` 清单是接入级、非单任务回执；回执默认不能共享给验收会话 |
| WB-08 Progressive Context Loading | `PARTIAL` | `SessionStart` 注入最小上下文（`tools/harness-hook.mjs:156-180`）；`ConfigChange` 在 Hook 被移除/篡改时 fail closed（`:196-216`）；`xander doctor` 校验四个 Hook 事件与 guard/connect 新鲜度（`tools/harness-doctor.mjs:56-94`）；`xander plan` 只读最小契约；`docs/AGENT_ENTRY.md` 恢复协议；按路径/任务加载（`docs/AGENT_SKILL_LOAD.md` §4） | 启动只读“规则 + 当前进度 + 当前任务”，再按需加载（方法 §10）；明确第二调用 `xander status` | `node --test test/harness-connect.test.mjs`；`node --test test/harness-hook.test.mjs`；`xander plan --target <repo> --json` | 注入内容只序列化 gitRoot，不含 HEAD/原生 done/pending/next（虽然 `native-progress` 已返回 HEAD/dirty）；仅 Claude Code 接入；无 token 预算；无法阻止 Agent 读取全部历史 |
| WB-09 Regression Asset Conversion | `PARTIAL` | `bug-fix` 变更类契约：先复现为失败测试再修根因（`src/brownfield.mjs:190-195`）；`bug` 任务要求 `test`+`review` 证据并由路由强制执行（`src/catalog.mjs:725-729`、`src/routing.mjs:110-145`）；`characterization-testing` 先补契约测试（`src/brownfield.mjs:73-84`）；A13 活动要求补回归测试（`src/delivery.mjs:268-292`）；`evidence-hardening` 拦截删除测试/新增 skip/删断言/降阈值（`src/evidence-hardening.mjs:26-80`）；`xander evidence audit` 把结果接到 CLI（`tools/evidence-audit-cli.mjs:139`）；真实实例：WB-F01…F06 各自映射到新增回归套件（`docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md:355-362`） | “确认缺陷 → 回归测试”优先，不能自动化则登记人工 UAT 与通过判据（方法 §9） | `node --test test/evidence-hardening.test.mjs`；`xander evidence audit`；`xander task bug` | 只能发现既有测试退化，不能区分“新增回归”与“既有测试”；`bug-fix` 契约与 UAT 义务是建议性语义；Bug/任务模板未加回归字段（`.github` 变更留待 Owner）；Workbench 不拥有目标项目测试 |
| WB-10 Bounded Remediation | `PARTIAL` | `LOOP_DEFAULTS.maxReviewFixRounds = 2`、`stopWhenNoNewEvidence`（`src/delivery.mjs:478-485`）；`iteration_budget/time_budget/external_cost_budget` 属 16 个票据字段（`:490-500`）；`xander delivery` 暴露 loopDefaults（`tools/xander.mjs:1498-1505`）；`--budget-exhausted`/`--no-progress` → `STOP`（`src/agent-contract.mjs:365-374`），已批准目标闭合时自动 `STOP`（`closureStop`，`:205-218,566`）；合同 `stopConditions[]`（`:900-908`）；Guard 把 STOP 映射为 `DENY`（`test/harness-guard.test.mjs:200-207`）；审查指导：Finding 不自动变需求、建议性 Finding 进入后续工单（`src/git-workflow.mjs:92-96`）；真实实例：2 轮止损、Round 1 FAIL → Round 2 PASS（`docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md:88-119`） | 两轮整改上限、超轮交 Owner、非阻断入待办（方法 §8）；合同中的 `budget` 字段（方法 §5） | `node --test test/delivery.test.mjs`；`xander delivery --json`；`xander plan --no-progress` | 轮次/预算 STOP 由调用者显式信号（闭合 STOP 是自动的）；没有运行时轮次计数，第三次不会被自动阻断；非阻断分类靠审查指导而非结构化捕获 |
| WB-11 Stop Gate | `PARTIAL` | `STOP_REASONS`（`src/agent-contract.mjs:40`）与 7 个 `LOOP_TERMINAL_STATES`（`src/delivery.mjs:460-485`）；任何非 `CAN_EXECUTE/CAN_ADVANCE` 的决策被 Guard 拒绝（`src/harness-guard.mjs:481-488`）；`xander guard` 独立 CLI，退出码 `0/10/20/30/2`（`tools/guard-cli.mjs:1-20`）；`PreToolUse` Hook 以 exit 2 阻断（`tools/harness-hook.mjs:221-277`）；N15 测试（`test/harness-guard.test.mjs:198-206`）；闭合后停止但不关闭仍有 pending 原生任务的项目（`test/agent-contract.test.mjs:458-470`）；发布/生产留在人工 Gate | 通过即停、不自动开下一阶段、不扩大审计、严重风险阻断发布（方法 §8） | `node --test test/agent-plan.test.mjs`；`node --test test/delivery.test.mjs`；`xander guard` 返回 `ALLOW/DENY/REQUIRE_OWNER_DECISION` | 无自动 Loop Runner；预算/无进展由调用者声明；停止约束只覆盖已接入宿主，不能约束所有运行时 |
| WB-12 State and Version Reconciliation | `PARTIAL` | 只读基线 `normalizeBaseline` 记录 HEAD/dirty（`src/baseline.mjs:32-59`）；`targetRepoState()`（`tools/native-progress.mjs:17-83`）；五类证据身份（`src/evidence-identity.mjs:3-9,39-59`）；`STALE_EVIDENCE`/`UNKNOWN_TARGET_SHA`/`DIRTY_TARGET_EVIDENCE` 阻断（`src/agent-contract.mjs:450-469`）；`AUTHORIZATION_STALE`/`AUTHORIZATION_SPEC_CHANGED`/`AUTHORIZATION_SPEC_UNVERIFIED` 拒绝旧基线或变更/不可测 Spec 的授权（`src/harness-guard.mjs:291-305`）；`DELIVERY_STATES` 声明层间不可替代（`src/delivery.mjs:436-453`）；`xander governance` 固定在候选提交上检查并有 R01–R04 测试（`tools/governance-check.mjs:208-292`、`test/governance-check.test.mjs:109-460`）；`target.upstream` 只报本地 remote-tracking（`UNKNOWN_LOCAL_REF_ONLY`） | 五状态对账表（基线/候选/合并/部署/运行），明确运行态与实时部署 `NOT_IMPLEMENTED`（方法 §11） | `node --test test/baseline.test.mjs`；`node --test test/evidence.test.mjs`；`node --test test/governance-check.test.mjs`；`xander plan --json` 的 `target/evidence` | 层间“不可替代”是声明 + 单测，`canAdvanceDelivery()` 无运行时调用方；没有工具观测真实运行进程或线上部署；`runtime_receipt` 只是身份标签；Workbench 不拥有部署与进程生命周期 |

### 2.1 对抗复核结论

3 个独立复核代理各复核 4 项，逐条打开 `path:line`、检查导出/CLI 分发/测试，并主动搜索漏项。结果：

- **10 项 `CONFIRMED`**：WB-01、WB-02、WB-05、WB-06、WB-07、WB-08、WB-09、WB-10、WB-11、WB-12 的判定（全部 `PARTIAL`）与主要机制成立。
- **2 项 `CORRECTION_REQUIRED`**：WB-03 的**完整闭环**需要代码（把 `validateDelegation` 接入 CLI/CI），仅靠模板不能把写者绑定到 `allowed_files/allowed_commands`，本次仍只提交角色文档；WB-04 的支撑材料中一处提交 SHA 引用有误（`docs/methods/PROJECT-PILOT.md:207` 记录的是 `2bece4e`），判定与补齐类型不变。
- **措辞更正**：闭合 STOP 是自动的（`closureStop()`，WB-10）；层间“不可替代”是声明 + 单测、`canAdvanceDelivery()` 无运行时调用方（WB-12）。上表已按复核结果改写。
- **复核补充的漏项机制**已并入上表：`REQUIREMENT_REF_NOT_TASK_INPUT`、`EXISTING_APPROVED_RESUME`、`guard-context` 的 task/requirement 绑定、`xander governance` 可本地只读运行、`validateCollaboration()` 随 `npm run check` 执行、`collaborationPlan()` 已存在、`closureStop()`、`AUTHORIZATION_SPEC_CHANGED`、`canAdvanceDelivery()` 无运行时调用方等。
- **重复建设复核**：12 项的新增建议若落地为“新矩阵 / 新角色系统 / 新停止门禁 / 新验收引擎”，均被判为 HIGH 重复；本次只采用文档/模板形式，因此不构成重复建设。
- **复核实际执行**：复核代理独立运行了 `node --test test/evidence-hardening.test.mjs`（8/8）与 `node --test test/agent-contract.test.mjs`（49/49），并运行了 `xander plan`、`xander evidence audit` 等只读命令。

### 2.2 实际执行、重复建设与投入判断

- **实际执行**：表中列出的全部测试文件属于本次 `npm test` 的 `362` 项通过集合；`xander plan` 的三种输入（`unknown` / `approved` 无引用 / `approved`+引用+reviewer）已在 §7.2 实际运行并记录。未逐一单独运行的命令保留为复核清单，不声称已执行。
- **重复建设**：所有“本次补齐”均为文档/模板，复用 `collaboration`、`delivery`、`handoff`、`evidence*`、`agent-contract`、`harness-guard` 与既有 RTM/freeze 先例；没有新增 Skill、Runner、任务库、状态机或权限引擎。审计明确标注：任何“新建验收矩阵/角色系统/停止门禁”的实现都会重复上述四层既有机制。
- **投入判断**：
  - 值得先做有界试点：WB-01、WB-02、WB-06、WB-12——缺口主要在“合同/矩阵/回执”的持久化与合并前可见性，试点能直接检验。
  - 可试点但不能由模板闭环：WB-04——隔离会话 + Owner 复核能验证流程；真正的“审查者访问真实源码”和合入前强制需要代码 + 远端必需审查设置。
  - 需 Owner 决定的代码改动（本次不做）：WB-03 把 `validateDelegation` 接入只读预合并检查；WB-05 的逐项验收 schema；WB-06 的机器矩阵校验；WB-07 的持久回执；WB-08 注入 HEAD/原生进度。
  - 暂不投入：WB-09/10 的 `.github` 模板字段（改动面大于当前收益）。
  - 无需投入：WB-11 的自动 Loop Runner；本仓明确不拥有自动执行。

## 3. B. Daily-OS 教训（脱敏）与通用原则

以下是参考案例仓（独立产品仓，不属于本仓库依赖）在真实使用与治理中暴露的问题。只记录模式，不复制私人会话、个人内容、凭据或生产数据。

### 3.1 已暴露的模式

1. **审计者脱离源码与运行上下文**：网页端审核只能看转述，误判无法被源码反驳，历史误判持续累积。
2. **多次转述导致需求变形**：需求经“用户复制提示词/报告”多跳后，编号与原文定义发生漂移；参考仓的验收矩阵后来需要明确写“编号已按原始定义纠正”。
3. **验收标准在过程中增长**：每轮新增验收项或门槛，没有固定合同，开发与验收都缺少稳定停止点。
4. **长会话遗忘最初需求**：状态散落在聊天与多份报告中，新会话无法从仓库恢复唯一断点。
5. **已完成审计没有资产化**：重复问题以文字报告反复出现，而不是先转化为回归测试或可执行门禁。
6. **候选、合并、部署、运行混同**：同一时间存在候选代码、`main`、已部署版本与仍在加载旧模块的常驻进程；若不显式分层，就会把候选验证当成生产事实。
7. **测试通过被当作业务通过**：单测、容器集成、真实客户端渲染、真实用户路径是不同层，参考仓用分层标签与 `NOT_RUN` 显式区分。
8. **治理规模膨胀**：反复“定向修复 + 再审计”扩大文档与流程，但没有对应验证真实用户价值。
9. **责任边界模糊**：开发与验收没有稳定分工，写者容易自证，审查者容易被要求“顺手改代码”。
10. **状态文件需要唯一权威**：参考仓最终以 `AC-MATRIX`、`STATUS`、版本锁、证据目录与原生任务为稳定事实源，并明确“当前状态看 STATUS，矩阵是历史快照”。

### 3.2 可迁移的通用原则

Agent 是可替换的执行者；Context 是临时工作内存；Repository 是项目持久化事实来源；Spec 是经过批准的需求合同；Git 是真实实现历史；Tests 是可执行的行为约束；Acceptance Matrix 是持久化验收状态；Handoff 是可恢复的执行断点；Runtime Evidence 是实际运行事实的依据；Owner 是最终需求及高影响操作决策者。仓库内文档也可能过时，因此必须通过代码、Git、测试和运行证据交叉验证。

## 4. C. 本次复用与补齐清单

| 能力面 | 复用（既有权威） | 本次补齐（文档/模板） | 是否新增代码 |
|---|---|---|---|
| 角色协议 | `docs/COLLABORATION.md`；`validateDelegation()`；`HUMAN_GATES` | Developer / Reviewer / Owner 权限矩阵与“不得”清单（方法 §3） | 否 |
| 需求合同 | `xander plan --requirement/--requirement-ref/--ledger`；`decideNext` | 固定合同模板、变更规则、`base_sha` 冻结（方法 §5） | 否 |
| 验收矩阵 | `docs/requirements/*` RTM 先例；冻结记录 revisions 先例 | 逐项状态、更正关系、禁止静默继承（方法 §4、§6） | 否 |
| 交接回执 | `src/handoff.mjs` 的交接结构；`xander status` | 验收绑定字段、`reviewed_sha` 与 `evidence_sha` 区分（方法 §6） | 否 |
| 独立审查 | `--reviewer/--implementer`；`NEEDS_INDEPENDENT_REVIEW` | Reviewer 只读边界与“不新增门槛”规则（方法 §3.2） | 否 |
| 有界整改/停止 | `STOP`、`STOP_REASONS`、每假设 2 次修复 | 两轮整改上限、通过即停、风险时停止发布（方法 §8） | 否 |
| 回归资产 | `test/`；项目原生测试 | 缺陷 → 回归测试 / 人工 UAT 的转化规则（方法 §9） | 否 |
| 渐进上下文 | `xander plan` 最小契约；`SessionStart` hook；`AGENT_SKILL_LOAD.md` | 启动只读规则/进度/当前任务的分级加载（方法 §10） | 否 |
| 状态对账 | `baseline`、证据身份链、`STALE_EVIDENCE`、`target.upstream` 边界 | 五状态（基线/候选/合并/部署/运行）区分（方法 §11） | 否 |

**未做**：没有新增 Skill、Runner、编排器、数据库、管理界面或第二生命周期；没有为统一命名创建新目录体系。

### 4.1 横切基础设施核对（SPEC §3）

| 领域 | 判定 | 关键机制 | 限制 |
|---|---|---|---|
| 规则与 Agent 入口 | `EXISTING` | `AGENTS.md`、`CLAUDE.md`、`docs/AGENT_ENTRY.md`；`xander plan` 为真实入口 | 规则本身不由仓库强制；GitHub 设置不可从 checkout 验证 |
| Skill 注册与加载 | `PARTIAL` | `SKILLS` 为只读能力映射；`oss-first`/`oss-install` 只安装一个 pinned 上游 | 无内置 loader/runtime；宿主原生调用 `PARTIAL`/`BLOCKED`（E-18） |
| Harness | `PARTIAL` | `harness-guard`、PreToolUse/SessionStart Hook、`connect`、`doctor`、受保护清单、治理工作流 | 本地 Hook 可被特权 Agent 修改；远端治理 `disabled_manually`；`verify` 不校验清单摘要 |
| Spec / 任务 / 进度 | `EXISTING` | `xander plan`、`xander status`、`native-progress`、总账只读索引 | 只读观测；任意 Markdown 总账不解析；`plan` 在 BLOCKED 决策时仍退出 0 |
| Worktree 与多 Agent 协作 | `PARTIAL` | 5 种协作模式、11 个委派字段、7 个人工 Gate、`validateDelegation()` | 纯校验、无 CLI/CI 调用方；不自动创建 worktree |
| 审查 / 验收 / 回归 | `PARTIAL` | 证据状态机、身份链、`evidence-hardening`、独立审查门禁 | 无持久回执/矩阵；能检测既有测试退化，不能检测“没有新增回归” |
| Owner 审批与停止门禁 | `PARTIAL` | Guard 三态决策、`STOP`、冻结记录与 scope lock | 冻结记录不是运行时门禁；预算/无进展由调用者声明 |
| CI 与测试 | `EXISTING` | `ci.yml`：check → scan → security → test → build → dev-server smoke；`362` 项测试 | `npm run verify` 不含 build/smoke；治理工作流不是必需检查 |
| 历史计划与冻结范围 | `EXISTING` | `docs/requirements/`、`docs/history/`、`migration/`、freeze JSON `revisions[]` | 运行时只做存在性检查，不读取冻结语义 |
| 角色/模板资产 | `PARTIAL`（本次提升） | `collaborationPlan()`、`DELEGATION_FIELDS`、`TICKET_CONTRACT_FIELDS`；本次新增角色/合同/回执模板 | 新资产是文档；机器校验与自动回执未实现 |

## 5. D. 资产位置

| 资产 | 位置 |
|---|---|
| 角色协议 A/B | [方法文档 §3](../methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md#3-三个角色--一个客观门禁) |
| 持久化与上下文恢复协议 C | [方法文档 §4、§10](../methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md#4-四层持久化协议) |
| 固定验收合同与回执模板 D | [方法文档 §5、§6](../methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md#5-固定验收合同模板) |
| 需求变更、验收争议与停止条件 E | [方法文档 §5、§8](../methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md#8-停止与有界整改) |
| 八阶段最小工作流 | [方法文档 §7](../methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md#7-八阶段最小工作流) |
| 两个启动提示词 | [方法文档 §13](../methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md#13-两个可直接使用的启动提示词) |

入口：README 文档导航、`docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md` 的入口列表、`AGENTS.md` 的证据驱动交付一节各加一条链接；不复制正文。

## 6. E. 双 Agent 最小使用说明

1. **Owner**：把原始需求原文放到目标项目已有权威位置（PRD/Spec/总账），按方法 §5 写 `CONTRACT-<ID> v1`，填 `base_sha`、AC、非目标、允许路径、门禁与停止条件。
2. **验收会话（Reviewer）**：在 Contract 冻结后开始；只读原始需求与真实仓库，确认 AC 可测、负例与证据计划，不修改业务实现。
3. **开发会话（Developer）**：独立 worktree/分支，只做合同内当前一张任务卡；先复现或写失败测试，最小实现，运行获批检查。
4. **开发者回执**：按方法 §6 报告 `candidate_sha`、命令/退出码、证据、风险、阻塞与下一步。
5. **验收会话**：打开 `reviewed_sha` 的真实源码、diff、测试与运行证据，逐项裁决；在矩阵原地更新；新问题只登记不扩范围。
6. **Owner**：只看回执与矩阵做合并/发布/停止决定；超过两轮整改、范围变更或严重风险时由 Owner 决定；达到合同目标即停止。

可由不同模型或同模型的两个隔离会话承担；模型品牌与 Agent 数量不是可靠性证据。

## 7. F. 实际验证结果

### 7.1 改动前基线（`d1576db`）

```text
npm run verify
CHECK PASS: 11 stages, 13 tasks, 17 profiles, capability map, expected UI
PASS_NO_ACTIVE_DEPENDENCY
security gate: pass
tests 362 / pass 362 / fail 0
```

### 7.2 本次改动后

```text
npm run verify
CHECK PASS: 11 stages, 13 tasks, 17 profiles, capability map, expected UI
PASS_NO_ACTIVE_DEPENDENCY
SECURITY GATE PASS: 139 working-tree files + 3 staged index entries, no secret-shaped findings
tests 362 / pass 362 / fail 0
```

同工作树上的只读契约检查（`node tools/xander.mjs plan --target . ... --json`）：

| 输入 | decision | 观察 |
|---|---|---|
| 默认（需求状态 `unknown`） | `NEEDS_CLARIFICATION` | `baseSha=d1576dbf…`、`dirty=true`、`upstream=UNKNOWN_LOCAL_REF_ONLY`、`stopConditions=7`、`deliveryState=NOT_INFERRED`、`consumerAccepted=false` |
| `--requirement approved`（无引用/总账） | `AWAITING_APPROVAL` | `canProceed=false`；已批准但不可追溯时不放行 |
| `--requirement approved --requirement-ref REQ-… --reviewer alice --implementer bob` | `EXTERNAL_BLOCKED` | 本仓未安装所选工作流；契约给出“先安装 pin 或取得 Owner 批准”的动作，未把外部阻塞读成可执行 |

### 7.3 外部来源核对

SPEC §11 列出的外部实践来源，在本机执行环境被网络策略阻断（`WebFetch` 无法验证域名）。因此：**本次未引用它们的结论、未把其中任何主张当作权威**；仅保留来源清单，待 Owner 在有网络的环境自行核对：

- OpenAI · Harness Engineering：`https://openai.com/index/harness-engineering/`
- Anthropic · Effective Harnesses for Long-running Agents：`https://www.anthropic.com/research/effective-harnesses-for-long-running-agents`
- Anthropic · Harness Design for Long-running Apps：`https://www.anthropic.com/research/harness-design-long-running-apps`
- Anthropic · Demystifying Evals for AI Agents：`https://www.anthropic.com/research/demystifying-evals-for-ai-agents`
- GitHub Docs · About protected branches：`https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches`

GitHub Protected Branches 的行为也未在本仓验证；本仓的分支保护结论仍以 `AGENTS.md` 记录及其 SPEC E-16 的平台观测为准。

### 7.4 未执行项

- 双 Agent 真实闭环试点：`NOT_RUN`（需 Owner 授权在目标仓写入；见 §10）。
- 真实部署/生产/客户端验收：`NOT_RUN`（本任务无发布授权）。
- 效率对比：无可比基线，不报告百分比。
- 机器可读的验收矩阵校验：`DEFERRED`（见 §9）。

## 8. G. 修改文件、候选 SHA、风险

| 文件 | 变更 | 说明 |
|---|---|---|
| `docs/methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md` | 新增 | 角色、四层持久化、合同/回执模板、八阶段工作流、停止与对账规则 |
| `docs/requirements/2026-12-14-wb-requirement-guard-and-independent-acceptance.md` | 新增 | 本执行合同、能力矩阵、教训、验证与试点状态 |
| `README.md` | 一行导航 | 文档导航表加入新方法入口 |
| `docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md` | 一行入口 | §4 入口列表加入新方法 |
| `AGENTS.md` | 一行入口 | 证据驱动交付一节加入新方法链接 |
| `docs/COLLABORATION.md` | 一句更正 | `validateDelegation()` 明确为纯校验函数，不是运行时门禁（§9.1） |

`candidate_sha`：`71c2b8d7ca606da8ac188f05c6ae4ee3debfeb32`（被验收的 docs-only 提交，本地未推送）。记录该 SHA 的提交是**证据提交**：它只改本记录，不改变被验收内容；按方法 §6，`reviewed_sha` 仍指向 `71c2b8d`。

风险与边界：

- 全部为文档；不影响运行时、构建产物、CI 或发布；`governance/protected-files.json` 未改动，受保护清单内文件未改动。
- 方法文档是建议性契约，不提供强制隔离；“两个不同字符串不等于两个真实执行者”的限制已写明。
- 新文档提到参考案例的公开事实与脱敏模式，未包含私人会话、凭据或生产数据。

## 9. H. 尚未验证、延期与无需开发事项

| 事项 | 状态 | 说明 |
|---|---|---|
| 真实双 Agent 试点 | `NOT_RUN` | 需要 Owner 在目标仓授权写入与两个隔离会话 |
| 新会话接管实测 | `NOT_RUN` | 恢复协议与入口已写入；未用独立会话验证“只靠仓库即可恢复断点” |
| 开发/验收职责实跑 | `NOT_RUN` | 角色、回执与合同已定义；未真实分工执行 |
| 验收矩阵机器校验 | `DEFERRED` | 现在用 Markdown 矩阵已足够；强行加校验器会违反“不新增复杂数据协议” |
| 需求守护的强制门禁 | `DEFERRED` | 需要改核心执行引擎/新增门禁，须另提最小方案并经 Owner 批准 |
| Reviewer 独立性证明 | `BLOCKED` | 只能证明声明分离；真实独立性依赖宿主权限与人工复核 |
| 新增 Skill / 编排平台 / 数据库 | 无需开发 | 现有能力已覆盖；新增会重复建设 |
| 接入仓批量改造 | 无需开发 | SPEC 明确禁止；试点有效后再由 Owner 决定 |

### 9.1 审计发现的文档漂移

以下为审计中发现的“文档强于代码”之处。只登记与最小更正，不改写历史证据：

1. `docs/COLLABORATION.md` §8 原写“以下情况会被拒绝”，易被读成运行时门禁。`validateDelegation()` 是纯校验函数，只被测试调用，没有 CLI/CI/Guard 调用方。**已更正为准确表述**（本次唯一的历史文档措辞更正）。
2. `docs/AGENT_SKILL_LOAD.md` §2 称 Claude Code 的 AI Hero `NATIVE_INVOCATION` 已验证；但 `docs/requirements/2026-12-11-wb-harness-001.md` 的 E-18 记录 `to-spec`/`to-tickets` 日志中没有 `Skill` `tool_use`。该行至多部分成立。未改写历史记录，待 Owner 决定更正方式。
3. `docs/ARCHITECTURE.md` 把 `.github/workflows/governance.yml` + `governance/protected-files.json` 描述为独立 CI 强制层；实际该工作流 `disabled_manually`，且 `npm run verify` 只检查受保护清单存在、不校验摘要。`xander governance` 仍可手工运行。
4. `AGENTS.md` 中的 GitHub 分支保护条件（required `verify`、`required_approving_review_count=0`、`delete_branch_on_merge`）是平台设置，无法从 checkout 验证；本仓 SPEC 的 E-16 记录了 2026-12-11 的平台观测（`contexts=["verify"]`、`strict=false`、`enforce_admins=true`、approvals=0、无 Rulesets/CODEOWNERS）。本次未改动这些设置。

## 10. I. Daily-OS 试点状态

`PREPARED_NOT_STARTED`。

- 参考仓已具备四层持久化实践（验收矩阵、当前状态、版本锁、分层证据、决策账本），说明协议并非空想。
- 本次只做**只读**观察，未修改该仓任何文件、未读取或复制私人内容、未在其工作区运行有副作用命令。
- 启动试点需要：Owner 在 Daily-OS 中指定一个真实需求、批准写入范围、给出两个隔离会话（开发/验收），并按方法 §5 冻结合同。未获授权前保持 `NOT_RUN`。

## 11. J. 下一步最小 Owner 决策

| 选项 | 内容 | 代价 | 建议 |
|---|---|---|---|
| A（推荐） | 授权一个**有界试点**：选 Daily-OS 一个真实小需求，冻结 `CONTRACT-… v1`，开发/验收两个隔离会话各一次，记录轮次、用户介入次数、需求漂移与回归资产 | 需要目标仓写入授权与时间 | 能验证 SPEC 的真正成功标准 |
| B | 接受本次文档沉淀，试点延期 | 无额外成本 | 可接受；但方法仍未实证 |
| C | 若希望自动校验矩阵/门禁 | 单独提出最小代码方案，含测试与回滚 | 不建议与本次混做 |

## 12. 停止声明

按 SPEC §16：能力核对与最小文档补齐完成、`npm run verify` 通过、本地候选提交生成后停止。不继续开发自动编排、管理界面、向量记忆、验收平台或更多 Skill；不以新增文件数量或代码规模衡量成果。
