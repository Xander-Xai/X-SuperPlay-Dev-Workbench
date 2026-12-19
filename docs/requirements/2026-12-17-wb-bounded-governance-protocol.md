# R01–R16 需求验收矩阵 · 有界治理协议

> 状态：`PARTIAL_DOCUMENTED_AND_LOCALLY_VERIFIED`（2026-12-17）。本矩阵验收的是**本次协议文档与自然路由约定**，并纳入补充强制需求 R16（跨项目透明接入）；不声称宿主自动加载、真实双 Agent 试点或业务交付已完成。R16 的全局自动发现与 Daily-OS 双宿主全新会话验证保持 `NOT_RUN`，未验证宿主不得宣称接入成功。
>
> 基线：`466f0a22bb91fa2fb48572d228312ca57ea4f893`（当前隔离分支起点，`git status` 干净时记录）。首轮候选：`9019061c5af6ff0fda421d9c5816ea9045c4e227`（本地，未推送）。P1 整改后候选：`4590c517fac2e210cfca43a9a66a1ebfcece514a`（本地，未推送）。
>
> 独立主审计（2026-12-17）裁决 **FAIL**：确认 R01/R14 的 **P1 入口缺陷**——(a) `CLAUDE.md` 没有协议导航或导入，但接入说明写成"已加"；(b) 外部目标项目示例直接指向协议正文，绕开 `AGENTS.md` 第 18 行明定的 `AGENT_ENTRY` + 只读 `xander plan` 路径。定向整改与复验见 §3.1。
>
> 判定口径：`EXISTING` = 有真实入口且本轮实际执行；`PARTIAL` = 已有机制/规则，但端到端行为未由本轮实证；`DOCUMENTED` = 约定已写清，执行依赖宿主/Agent；`BLOCKED` = 环境或权限阻止；`NOT_RUN` = 未执行；`CONFLICT` = 与既有冻结/边界有张力，需按现有规则处理。

## 0. 已有能力与差距清单（执行前调查）

| 领域 | 调查结论 | 依据 | 本次处理 |
|---|---|---|---|
| 需求合同 | 已有固定合同模板、批准门与可追溯引用 | `docs/methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md` §5；`src/agent-contract.mjs` `decideNext` | 复用，增加轻量合同说明，不新建模板体系 |
| 验收矩阵/STATUS/证据持久化 | 已有四层持久化协议；本仓有要求记录先例；机器矩阵校验未实现 | 方法 §4；`docs/requirements/2026-12-14-wb-requirement-guard-and-independent-acceptance.md` §9 | 复用 Markdown；不新增校验器或数据库 |
| Agent 指令与 Skill 加载 | 已有统一入口、恢复协议、五层 Skill 验证记录 | `docs/AGENT_ENTRY.md`、`docs/AGENT_SKILL_LOAD.md` | 只加协议入口，不新增 Skill |
| 审计/整改/冻结/交付 | 已有有界整改、停止条件、人工 Gate、受保护清单 | `AGENTS.md`、`src/delivery.mjs`、`governance/protected-files.json` | 复用；不解除冻结、不改门禁 |
| 宿主接入 | Claude Code Hook/connect 已落地；Codex 安装计划存在但本机执行 BLOCKED；Antigravity 无 Workbench 专属接入；网页端无本地仓库访问 | `docs/AGENT_SKILL_LOAD.md` §2、§4；`docs/requirements/2026-12-11-wb-harness-001.md` | 只提供最小接入说明；不修改全局配置、不声称同步 |
| 历史决策/冻结 | WB-HARNESS-001 `FROZEN`，全局配置与远程治理未授权 | `docs/requirements/2026-12-12-wb-harness-001-freeze.json` | 不改动冻结文件、不解除限制 |
| 跨项目透明接入（R16） | 本仓已有项目级入口与只读外部入口；全局指令未见 Workbench 治理入口；Daily-OS 仅有自有项目规则 | [本仓 `CLAUDE.md`](../../CLAUDE.md)、[`AGENT_ENTRY.md`](../AGENT_ENTRY.md)、只读 `xander plan --target`、[宿主接入](../methods/CROSS-HOST-ONBOARDING.md)；只读观察：`~/.claude/CLAUDE.md` 无治理入口，`~/.codex/AGENTS.md` 仅为 Agent Filesystem Policy，Daily-OS 的 `CLAUDE.md`/`AGENTS.md` 未观察到 Workbench 入口 | 写入 R16 矩阵与子项；不修改全局配置、目标仓或 Skill，Daily-OS 双宿主验证保持 `NOT_RUN` |

**冲突项**：用户希望“自动加载、跨宿主一致”，既有冻结明确 `globalHostConfig: NOT_AUTHORIZED`，且 ChatGPT 网页端无本地仓库访问。R16 要求跨项目透明接入（全局指令 + Skill 按需加载 + Daily-OS 验证）；本轮只将其纳入矩阵并如实标记限制，不擅自写全局配置、不修改 Daily-OS、不宣称自动同步或接入成功，待 Owner 明确授权与双宿主验证后再推进。

## 1. R01–R16 矩阵

| ID | 需求 | 判定 | 现有/本次证据 | 验证状态与限制 |
|---|---|---|---|---|
| R01 | 自然语言自动路由 | `PARTIAL`（P1 已整改并复验） | [协议 §1–§2](../methods/BOUNDED-GOVERNANCE-PROTOCOL.md#2-自然语言意图--最小规则集) 定义"一次接入 + 日常只输入任务意图"；[本仓 `CLAUDE.md`](../../CLAUDE.md) 已有协议短入口并 `@AGENTS.md` 导入；Claude Code 仅凭意图的新会话已加载入口并路由（§3.2） | 路由语义由 Agent 按入口加载，不是可执行分类器；Codex / Antigravity / ChatGPT 状态见 §3.2 |
| R02 | 需求合同与范围冻结 | `PARTIAL` | 复用[合同模板](../methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md#5-固定验收合同模板)；协议 §5 增加轻量合同；`xander plan` 批准门 | 合同语义是文档约束；冻结变更由 Owner 人工执行；未新增机器不可变机制 |
| R03 | 按风险选择治理强度 | `PARTIAL` | 协议 §3；既有 `--scope/--risk` 与 Tier 路由；低风险小范围例外已有测试 | 强度是指导，未新增自动风险分类器；禁止一律最高强度已写清 |
| R04 | Agent 职责与权限 | `PARTIAL` | 协议 §4；`validateDelegation()`、`--reviewer/--implementer`、`HUMAN_GATES`；95 项定向测试通过 | 角色是字符串声明；真实独立性依赖隔离会话与 Owner；日常默认一开发一主审已写明 |
| R05 | 有界审计 | `PARTIAL` | 协议 §6；`xander governance`、受保护资产校验；审计范围限定 | 本轮只执行只读审计与文档自测；未做真实业务项目审计 |
| R06 | 缺陷分级 | `DOCUMENTED` | 协议 §6 定义 P0–P3/UNVERIFIED 与处置；严重安全范围外也要报告 | 无机器分类器；不得主观升级的约束靠审查纪律 |
| R07 | 审计证据标准 | `PARTIAL` | 协议 §6 六要素；`src/evidence.mjs` `VERIFIED` 需 command/result/artifact；身份链 | 证据 schema 不含 requirementId/testRef；人工填写的真实性不由本轮证明 |
| R08 | 最小整改 | `PARTIAL` | 协议 §7；`LOOP_DEFAULTS.maxReviewFixRounds=2`；`evidence-hardening` 防测试退化 | 无运行时轮次计数；整改纪律是约定 + 已有校验 |
| R09 | 定向复验 | `PARTIAL` | 协议 §7 限定三类检查；`decideNext` 的 `NEEDS_EVIDENCE` 与 stop 语义 | 没有自动“只复验上轮”引擎；靠合同与回执约束 |
| R10 | 审计与整改预算 | `PARTIAL` | 协议 §7 默认预算；`--budget-exhausted`/`--no-progress` → `STOP`；测试通过 | 预算需显式输入；无自动轮次计数；预算耗尽不得虚假通过已写清 |
| R11 | 审计争议裁决 | `DOCUMENTED` | 协议 §7 客观依据顺序；Owner 决定；`xander plan` 决策表 | 无自动争议求解器；不得靠增加模型解决争议 |
| R12 | 交付停止条件 | `PARTIAL` | 协议 §8；`STOP_REASONS`、`CAN_ADVANCE`、交付状态不可替代；95 项定向测试通过 | 发布/消费者验收仍需 Owner；自动停止循环不存在 |
| R13 | 真实成果反馈 | `DOCUMENTED` | 协议 §8 明确交付后真实使用反馈，禁止用数量替代成果 | 本次无真实项目运行反馈，不能报告效果提升 |
| R14 | 跨宿主统一接入 | `PARTIAL`（P1 已整改并复验） | [宿主接入](../methods/CROSS-HOST-ONBOARDING.md) 的外部项目示例统一经 `AGENT_ENTRY.md` + 只读 `xander plan`；保留目标项目规则优先与网页端手动接入边界 | Claude Code 新会话路由已实证；Codex 本机执行 `BLOCKED`；Antigravity 文档支持已核；ChatGPT 无本地仓访问；各宿主真实验证互相不可替代（§3.2） |
| R15 | 防止治理过度工程化 | `EXISTING`（本轮） | 本次仅新增/修改 Markdown；无新仓库、服务、数据库、状态机、Skill、依赖或受保护文件 | 以文件清单与 `git diff --stat` 为证；后续若新增代码需另立方案 |
| R16 | 跨项目透明接入（公共规则自动发现与按需加载） | `PARTIAL` | 可复用 `AGENT_ENTRY.md`、只读 `xander plan --target`、`xander connect` 与宿主接入路径；本轮仅增加矩阵/入口文档说明，未改全局配置、Daily-OS、Skill 或服务；子项见 §1.1 | 全局指令/Skill 自动发现未实证；Daily-OS 的 Claude Code 与 Codex 全新会话仅自然语言验证保持 `NOT_RUN`（§3.4）；未验证宿主不得宣称接入成功；验证前不推广、不批量改其他仓库 |

### 1.1 R16 子项矩阵（跨项目透明接入）

目标：用户在任意业务仓库或新项目目录，仅用自然语言即可使用同一开发、审计与交付协议；Workbench 只维护公共规则，目标项目规则与证据留在目标项目。复用现有 `AGENT_ENTRY.md`、只读 `xander plan`、`xander connect` 与宿主原生指令/Skill 发现能力；不新增中间服务、调度系统、依赖或第二生命周期。全局配置变更与 Daily-OS 验证在本轮均未执行。

| ID | 要求 | 判定 | 现有/复用与本次证据 | 验证状态与限制 |
|---|---|---|---|---|
| R16.1 | 通过各 Coding Agent 的全局指令及 Skill 机制自动发现并按需加载公共治理规则 | `PARTIAL` | 宿主全局指令/Skill 路径与条件已记录于[宿主接入](../methods/CROSS-HOST-ONBOARDING.md) §1–§4；协议采用短入口 + 按需加载 | 只读观察：`~/.claude/CLAUDE.md` 未见 Workbench 治理入口，`~/.codex/AGENTS.md` 仅为 Agent Filesystem Policy；未安装跨项目全局入口，未实证自动发现；本次不改全局配置 |
| R16.2 | 任意业务仓库或新项目目录仅凭自然语言即可使用统一协议 | `PARTIAL` | [AGENT_ENTRY.md](../AGENT_ENTRY.md) 与[协议 §1–§2](../methods/BOUNDED-GOVERNANCE-PROTOCOL.md#2-自然语言意图--最小规则集) 提供短启动与意图路由；只读 `xander plan --target` 不写目标 | 目标项目仍需一次短入口/接入；任意未接入仓库无自动发现实证；Daily-OS 验证 `NOT_RUN` |
| R16.3 | 不切换 Workbench、不手动加载 Skill、不记特殊命令 | `PARTIAL` | 协议 §1 约定日常只输入任务意图；本仓 Claude Code 新会话仅凭意图已加载入口并路由（§3.2） | 仅本仓 Claude Code 有实证（180s 截断）；跨项目与其他宿主未验证，Codex/Antigravity/ChatGPT 保持 §3.2 原状态 |
| R16.4 | 公共规则由 Workbench 统一维护，业务规则和任务证据留在目标项目 | `PARTIAL` | [AGENT_ENTRY.md](../AGENT_ENTRY.md) 与 [AGENTS.md](../../AGENTS.md) 规定目标项目规则优先；`xander plan` 只读、不写目标、不安装；导入证据默认不可信 | 边界为文档与只读契约，无跨项目运行时强制；未在 Daily-OS 实证 |
| R16.5 | 公共规则更新采用轻量、可追溯版本同步，不覆盖现有项目规则 | `PARTIAL` | `xander plan` 输出 Workbench 版本与源码 SHA；既有 `xander connect` 记录配置哈希并支持更新/卸载（WB-HARNESS-001）；目标规则优先 | 尚无面向全局指令/Skill 的跨项目版本同步方案或回执；“不覆盖现有项目规则”仅由本轮未修改保证，未做同步演练 |
| R16.6 | 优先宿主原生能力，不新增中间服务、复杂调度或不必要依赖 | `EXISTING` | 仅复用宿主原生全局指令/Skill 发现与现有零依赖 CLI；本轮只改 Markdown，无新服务、调度器、Skill、依赖或生命周期 | 以本次文件清单与 `git diff --stat` 为证 |
| R16.7 | 选择 Daily-OS 为首个真实验证项目，Claude Code 与 Codex 各开全新会话，仅输入自然语言需求与验收指令，验证规则实际生效 | `NOT_RUN` | 只读观察 Daily-OS 自有 `CLAUDE.md`/`AGENTS.md`；本轮未改该仓、未改全局配置、未启动全新会话 | 各宿主须独立记录实际加载文件、路由与验收回执；Codex 本机历史为 `BLOCKED`（§3.2），不得以其他宿主代替；任一宿主未验证即不得宣称接入成功 |
| R16.8 | 验证完成后再推广至其他项目，不批量修改所有仓库 | `NOT_RUN` | 本轮仅改 Dev-Workbench 文档；未修改 Daily-OS 以外的任何业务仓库；未批量安装全局/项目配置 | 验证未完成，推广保持未开始；后续仅在 R16.7 有实证且 Owner 授权后按项目逐个接入 |

## 2. 验收场景（要求 12 项 + R16 场景 13）

以下为**协议覆盖检查**，不是宿主端到端行为证明。每项写明“规则所在 → 本轮能验证什么 → 未验证什么”。

| # | 场景 | 覆盖 | 本轮证据 | 状态 |
|---|---|---|---|---|
| 1 | 新项目开发 | 协议 §2/§3/§5；`xander recommend`/`plan` | 入口与规则文件可读；`plan` 已有测试 | `PARTIAL`：无真实新项目试点 |
| 2 | 已有项目新增功能 | 协议 §2；`AGENT_ENTRY.md` 恢复协议 | 原任务体系复用规则已写清 | `PARTIAL` |
| 3 | 简单 Bug 修复 | 协议 §2 轻量；小范围低风险例外 | `test/agent-plan.test.mjs` 对低风险有界例外的断言通过 | `PARTIAL`：未修真实 bug |
| 4 | 普通代码审计 | 协议 §6；`xander governance` | `test/governance-check.test.mjs` 与 guard 测试通过 | `PARTIAL` |
| 5 | 审计发现非阻塞优化建议 | 协议 §6/§7 P2/P3 待办 | 文本规则与既有“finding 不自动变需求” | `DOCUMENTED` |
| 6 | 阻塞缺陷整改后定向复验 | 协议 §7；证据门禁与 stop | 定向测试 95/95 通过 | `PARTIAL`：无真实整改回执 |
| 7 | 多模型审计意见冲突 | 协议 §7 R11 裁决顺序 | Owner 决定与客观证据规则 | `DOCUMENTED` |
| 8 | 审计预算耗尽 | 协议 §7；`--budget-exhausted` | `test/agent-contract.test.mjs` “budget exhaustion stops execution”通过 | `PARTIAL`（显式输入） |
| 9 | 满足条件后仍有优化空间 | 协议 §8 通过即停 | 文本规则 + `STOP` 语义 | `DOCUMENTED` |
| 10 | 原需求外严重安全风险 | 协议 §6 P0 范围外也报告、阻断发布 | 文本规则；严重风险由 `guard`/人工 Gate 处理 | `DOCUMENTED` |
| 11 | 全新会话仅自然语言自动加载 | [宿主接入](../methods/CROSS-HOST-ONBOARDING.md) + 本仓 `CLAUDE.md` 短入口 | 修复后一轮定向复验：三宿主均只输入「帮我复验上轮修复」（原始轨迹见 §3.2） | `PARTIAL`：Claude Code 已加载入口并路由（180s 截断）；Antigravity 加载协议并识别意图（45s 超时）；Codex `BLOCKED`（只读策略拒绝）；ChatGPT 网页端 `NOT_RUN` |
| 12 | 已完成任务不重复开启整改 | 协议 §8/§10；`STOP`、通过即停 | 停止条件与旧 PASS 不继承规则 | `PARTIAL`：无真实闭环回执 |
| 13 | 跨项目透明接入（Daily-OS，Claude Code 与 Codex 全新会话） | R16 §1.1；[宿主接入](../methods/CROSS-HOST-ONBOARDING.md)；只读 `xander plan` | 已完成 R16 子项矩阵与只读现状观察；未改全局配置/Daily-OS、未启动验证会话 | `NOT_RUN`：全局自动发现与双宿主新会话验证均未执行；未验证宿主不得宣称接入成功 |

## 3. 本轮实际执行的验证

基线：`466f0a22bb91fa2fb48572d228312ca57ea4f893`。首轮候选：`9019061c5af6ff0fda421d9c5816ea9045c4e227`。整改后候选：`4590c517fac2e210cfca43a9a66a1ebfcece514a`。

| 命令 | 退出码 | 结果 |
|---|---|---|
| `npm run verify`（在 `9019061c` 工作树干净时执行） | 0 | `CHECK PASS`；`PASS_NO_ACTIVE_DEPENDENCY`；`SECURITY GATE PASS`（142 working-tree files + 3 staged index entries）；362/362 tests pass |
| `npm run verify`（在 `4590c51` 工作树干净时执行） | 0 | `CHECK PASS`；`PASS_NO_ACTIVE_DEPENDENCY`；`SECURITY GATE PASS`（142 files）；362/362 tests pass |
| `node tools/xander.mjs governance --base 466f0a2 --head HEAD --require protectedAssets`（`4590c51`） | 0 | `verdict: PASS`；`protectedAssets: VERIFIED`；`changed: 7`；`findings: []` |
| `node tools/xander.mjs doctor .`（`4590c51`） | 0 | `DOCTOR: no drift findings` |
| `node --test test/agent-contract.test.mjs test/delivery.test.mjs test/harness-guard.test.mjs test/governance-check.test.mjs` | 0 | 95/95 定向治理测试通过；含预算耗尽、独立审查、停止、保护文件与授权边界 |
| `npm run check && npm run scan && npm run security` | 0 | 目录/依赖/安全门禁各自通过（与 verify 中结果一致） |
| Host research: Claude Code / Codex / ChatGPT / Antigravity | N/A | 仅官方文档核验，写入 [CROSS-HOST-ONBOARDING.md](../methods/CROSS-HOST-ONBOARDING.md)；`DOCUMENTED_NOT_HOST_VERIFIED`，未运行宿主会话 |

`git diff --stat` 与 `git status --short` 在提交前记录；首轮候选只改 6 个 Markdown 文件（286 insertions / 2 deletions）；整改候选 `4590c51` 只改 5 个 Markdown 文件（66 insertions / 20 deletions），均未触及受保护文件。证据回填提交后的 HEAD 会变化，但被验收内容仍为 `4590c51`。

### 3.1 定向整改：R01/R14 的 P1 入口缺陷

审计范围限于两个 P1 入口缺陷；不顺带修 P3，不改代码、测试、CI、受保护文件或全局宿主配置。P2 的 6 条相对链接断链因与两个 P1 同文件、同批链接而一并闭环（见下表末行），不改变任何规则语义。

| 缺陷 | 事实 | 修复 | 验证 |
|---|---|---|---|
| P1-a（R01） | 本仓 `CLAUDE.md` 没有协议导航或导入，但 `CROSS-HOST-ONBOARDING.md` §2 写成"协议入口已加到本仓 `CLAUDE.md` 的导航中" | [CLAUDE.md](../../CLAUDE.md) 增加 `## Governance entry`：指向协议、跨宿主说明与本矩阵的短入口；新增 `@AGENTS.md` 导入，使规范文件真实进入 Claude Code 上下文；写明"一次接入后日常只输入任务意图，例如「帮我复验上轮修复」" | `rg -n 'BOUNDED\|@AGENTS' CLAUDE.md` 命中；`doctor` 链接检查通过 |
| P1-b（R14） | 外部目标项目示例把协议正文路径直接写进目标项目规则文件，绕开 `AGENTS.md` 第 18 行明定的 `AGENT_ENTRY` + 只读 `xander plan` 路径 | `CROSS-HOST-ONBOARDING.md` §2/§3/§4 的三处"最小接入"统一改为同一段短入口：先读 `docs/AGENT_ENTRY.md`，再跑只读 `xander plan --target <目标项目>`，目标项目规则优先；网页端手动接入边界与“不得声称已同步”保留不变 | 文档静态复核 + `doctor` 链接检查通过 |
| P2（顺带闭环） | 审计记录的 `doctor` 6 条相对链接断链（本矩阵 5 条 + 接入文档 1 条） | 同一批文件内修正相对路径为 `../methods/…`、`../requirements/…` | `node tools/xander.mjs doctor .` → `DOCTOR: no drift findings` |

判定说明：P2 属于审计登记的非阻塞项，本不在本轮授权范围；但其修复位置与两个 P1 完全同文件、同一批链接，且不改变任何规则语义，故随本次一并闭环并在 §3.1 明示，不隐藏为顺手改动。

### 3.2 各宿主分项记录（场景 11）

三宿主各自独立记录，互不替代。**修复前**轨迹来自独立主审计（候选 `de9bed1`，证据文件 `D:\Temp\system\wb-bounded-*.jsonl` / `.err`）；**修复后**为本轮定向复验（候选 `4590c51`，证据文件 `D:\Temp\system\wb-p1-*.jsonl` / `.err`）。两轮输入均为自然语言意图「帮我复验上轮修复」，不再粘贴整段规则。

| 宿主 | 新会话收到的自然语言 | 实际加载的文件 | 路由结果 | 状态 |
|---|---|---|---|---|
| Claude Code 2.1.296 | 修复前：整段规则 + 复验意图；修复后：仅「帮我复验上轮修复」 | 修复前：`init` 成功后即返回 `400 ResourcePoolNoMatchingBinding`，未加载。修复后：实际读取 `CLAUDE.md`、`AGENTS.md`、`docs/methods/BOUNDED-GOVERNANCE-PROTOCOL.md`、`docs/methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md`、`docs/methods/CROSS-HOST-ONBOARDING.md`、`docs/AGENT_ENTRY.md`、验收矩阵与相关 CI/工具文件 | 修复后：首条消息即引用"治理协议说仅凭任务意图就足够"，定位上轮候选 `4590c51`，按协议进入复验并开始核对 §3.1 声明 | `PARTIAL`（180s 超时截断，路由与加载已实证）；**提供方错误已由新证据解除** |
| Codex CLI 0.159.0 | 修复前：整段规则 + 复验意图；修复后：仅「帮我复验上轮修复」 | 修复后：只读沙箱策略拒绝启动 PowerShell / cmd，无法读取 Git 状态或运行命令；文件加载不可观测 | 修复后：仍识别为"复验上轮修复"并说明需要候选 SHA/上轮阻塞项，但明确 `BLOCKED` | `BLOCKED`（只读策略拒绝），**保留原状态** |
| Antigravity CLI 1.5.32 | 修复前：整段规则 + 复验意图；修复后：仅「帮我复验上轮修复」 | 修复后：实际读取 `docs/methods/BOUNDED-GOVERNANCE-PROTOCOL.md`、`docs/AGENT_ENTRY.md`、`docs/methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md`、`README.md`；执行 `git status` / `git branch -a` / `git log -n 10 --oneline --stat` | 修复后：声明要定位"上轮修复"并阅读治理与复验协议，随即被 45s `print_timeout` 截断 | `PARTIAL`（45s `print_timeout`），**保留原状态** |
| ChatGPT 网页端 | 未实测 | 未实测 | 未实测 | `NOT_RUN`，**保留原状态** |

结论：修复后 Claude Code 从"提供方错误、无路由"变为"仅凭意图加载入口并路由"（新证据）；Codex 仍因只读策略拒绝保持 `BLOCKED`；Antigravity 仍因 45s 超时保持 `PARTIAL`；ChatGPT 网页端仍 `NOT_RUN`。不得把单宿主通过写成四宿主通用。

### 3.3 修复后定向复验结果（R01/R14、场景 11、受影响入口）

| 检查 | 结果 | 证据 |
|---|---|---|
| `npm run verify`（候选 `4590c51` 干净工作树） | 通过 | `CHECK PASS`；`PASS_NO_ACTIVE_DEPENDENCY`；`SECURITY GATE PASS`（142 files）；362/362 tests pass |
| `xander governance --base 466f0a2 --head HEAD --require protectedAssets` | `PASS` | `protectedAssets: VERIFIED`，`changed: 7`，`findings: []` |
| `xander doctor .` | `DOCTOR: no drift findings` | 6 条断链已清零 |
| R01 入口（P1-a） | 通过 | `CLAUDE.md` 命中 `@AGENTS.md`、`Governance entry`、`BOUNDED-GOVERNANCE-PROTOCOL`；日常用法写明"一次接入后只输入任务意图（例：帮我复验上轮修复）"；Claude Code 新会话实证 |
| R14 外部入口（P1-b） | 通过 | 三宿主"最小接入"统一为 `docs/AGENT_ENTRY.md` + 只读 `xander plan --target <目标项目>`；无模板再以协议正文路径作为入口；目标规则优先与网页端手动边界保留 |
| 受影响入口 | 通过 | `AGENTS.md` 第 18 行补充目标项目规则文件指向 `AGENT_ENTRY` + `plan`，不直接指向协议正文 |

本轮为**一轮**定向复验；额度用尽，未再开第二轮，不再扩大范围。

### 3.4 R16 增量：跨项目透明接入（文档与只读现状核对）

本轮未修改代码、测试、CI、受保护文件、全局宿主配置或 Daily-OS；仅对验收矩阵与相关入口文档做 R16 增量更新。

| 检查 | 结果 | 证据 |
|---|---|---|
| 全局指令现状只读核对 | 未发现 Workbench 治理入口 | `~/.claude/CLAUDE.md` 不含治理入口；`~/.codex/AGENTS.md` 为 Agent Filesystem Policy 生成内容；本轮未修改 |
| Daily-OS 现状只读核对 | 仅有目标项目自有规则 | `D:\Projects\X-SuperPlay-Daily-OS\CLAUDE.md`、`AGENTS.md` 可读，未观察到 Workbench 协议入口；本轮未修改 |
| Daily-OS 双宿主全新会话验证 | `NOT_RUN` | 未修改全局配置、未启动 Claude Code / Codex 全新会话；需独立记录实际加载文件、路由与验收回执 |
| R16 文档增量验证 | 见下方命令记录 | 仅 Markdown 改动；全局配置与 Daily-OS 均未改动，R16 子项保持 §1.1 状态 |

本轮命令记录（R16 文档修改后的工作树，提交前）：`node tools/xander.mjs doctor .` → 退出 0，`DOCTOR: no drift findings`；`npm run verify` → 退出 0，`CHECK PASS: 11 stages, 13 tasks, 17 profiles, capability map, expected UI`，`PASS_NO_ACTIVE_DEPENDENCY`，`SECURITY GATE PASS`（142 working-tree files + 4 staged index entries，无 secret-shaped findings），362/362 tests pass。`git diff --stat` 仅 4 个 Markdown 文件变更，未触及受保护文件；本轮未 push、未改全局配置、未改 Daily-OS。

## 4. 未解决问题与限制

1. 没有可执行自然语言分类器；R01 是"入口约定 + Agent 按文档加载"，不是确定性路由引擎。新增分类器会违反 R15。
2. 三套宿主没有统一强制层；ChatGPT 网页端无法读取本地仓库，Codex 本机历史 BLOCKED，Antigravity 专属机制待核实。
3. 角色独立性、验收矩阵机器校验、运行时轮次计数均为既有记录中的未实现项；本轮不重复建设。
4. 没有真实业务试点；协议效果、效率提升和交付成功率均无实证，不能报告百分比。
5. 本次只在隔离分支形成候选；未 push、未开 PR、未合并、未发布、未修改全局宿主配置或受保护文件。
6. 本轮两个 P1 入口缺陷已整改并完成一轮定向复验：Claude Code 仅凭意图的新会话已加载入口并路由（180s 截断，`PARTIAL`）；Codex 仍因只读策略拒绝保持 `BLOCKED`；Antigravity 仍因 45s 超时保持 `PARTIAL`；ChatGPT 网页端仍 `NOT_RUN`。场景 11 仍为 `PARTIAL`，各宿主独立，不得互相替代。
7. 候选远端 CI `NOT_RUN`（未 push）；远端强制门禁仍按既有记录视为未验证。
8. R16 跨项目透明接入尚未验证：全局 `~/.claude/CLAUDE.md` 未发现 Workbench 治理入口，`~/.codex/AGENTS.md` 仅为 Agent Filesystem Policy；Daily-OS 仅见自有项目规则。Claude Code / Codex 全新会话仅自然语言验证为 `NOT_RUN`，未验证宿主不得宣称接入成功；本轮也未修改全局配置、Daily-OS 或其他业务仓库。

## 5. 停止声明

协议与矩阵写完、自测完成、候选 SHA 记录后即停止。P2/P3 与宿主未验证项进入独立待办或限制清单，不开启新一轮无边界整改；R16 未验证的全局自动发现与 Daily-OS 双宿主会话保持 `NOT_RUN`，待 Owner 授权与独立验证后再推进，不批量修改其他仓库。
