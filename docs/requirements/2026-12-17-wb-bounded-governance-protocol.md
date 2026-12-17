# R01–R15 需求验收矩阵 · 有界治理协议

> 状态：`PARTIAL_DOCUMENTED_AND_LOCALLY_VERIFIED`（2026-12-17）。本矩阵验收的是**本次协议文档与自然路由约定**，不声称宿主自动加载、真实双 Agent 试点或业务交付已完成。
>
> 基线：`466f0a22bb91fa2fb48572d228312ca57ea4f893`（当前隔离分支起点，`git status` 干净时记录）。候选：`9019061c5af6ff0fda421d9c5816ea9045c4e227`（被验收的 docs-only 候选；本地，未推送）。本文件此刻的 SHA 更新只是证据回填，不改变被验收内容。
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

**冲突项**：用户希望“自动加载、跨宿主一致”，既有冻结明确 `globalHostConfig: NOT_AUTHORIZED`，且 ChatGPT 网页端无本地仓库访问。处理方式是提供可复制的最小接入指令并如实标记限制，不擅自写全局配置或宣称自动同步。

## 1. R01–R15 矩阵

| ID | 需求 | 判定 | 现有/本次证据 | 验证状态与限制 |
|---|---|---|---|---|
| R01 | 自然语言自动路由 | `DOCUMENTED` | [协议 §2](BOUNDED-GOVERNANCE-PROTOCOL.md#2-自然语言意图--最小规则集) 把六类意图映射到已有规则集；用户无需记命令 | 路由语义由 Agent 按入口加载，不是可执行分类器；全新会话自动加载需宿主实测（场景 11 `NOT_RUN`） |
| R02 | 需求合同与范围冻结 | `PARTIAL` | 复用[合同模板](REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md#5-固定验收合同模板)；协议 §5 增加轻量合同；`xander plan` 批准门 | 合同语义是文档约束；冻结变更由 Owner 人工执行；未新增机器不可变机制 |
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
| R14 | 跨宿主统一接入 | `PARTIAL` / `BLOCKED` | [宿主接入](CROSS-HOST-ONBOARDING.md) 只写当前可核实机制；不修改全局配置 | ChatGPT 无本地仓访问；Codex 本机执行历史 BLOCKED；Antigravity 专属机制 `UNKNOWN`；各宿主真实验证互相不可替代 |
| R15 | 防止治理过度工程化 | `EXISTING`（本轮） | 本次仅新增/修改 Markdown；无新仓库、服务、数据库、状态机、Skill、依赖或受保护文件 | 以文件清单与 `git diff --stat` 为证；后续若新增代码需另立方案 |

## 2. 验收场景（要求 12 项）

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
| 11 | 全新会话仅自然语言自动加载 | [宿主接入](CROSS-HOST-ONBOARDING.md) + 项目规则 | 尚未在干净会话/各宿主实测 | `NOT_RUN`：不能据此宣称自动路由已实现 |
| 12 | 已完成任务不重复开启整改 | 协议 §8/§10；`STOP`、通过即停 | 停止条件与旧 PASS 不继承规则 | `PARTIAL`：无真实闭环回执 |

## 3. 本轮实际执行的验证

基线：`466f0a22bb91fa2fb48572d228312ca57ea4f893`。候选 SHA：待提交后记录（证据提交不改被验收文档内容时另行说明）。

| 命令 | 退出码 | 结果 |
|---|---|---|
| `npm run verify`（在 `9019061c` 工作树干净时执行） | 0 | `CHECK PASS`；`PASS_NO_ACTIVE_DEPENDENCY`；`SECURITY GATE PASS`（142 working-tree files + 3 staged index entries）；362/362 tests pass |
| `node --test test/agent-contract.test.mjs test/delivery.test.mjs test/harness-guard.test.mjs test/governance-check.test.mjs` | 0 | 95/95 定向治理测试通过；含预算耗尽、独立审查、停止、保护文件与授权边界 |
| `npm run check && npm run scan && npm run security` | 0 | 目录/依赖/安全门禁各自通过（与 verify 中结果一致） |
| Host research: Claude Code / Codex / ChatGPT / Antigravity | N/A | 仅官方文档核验，写入 [CROSS-HOST-ONBOARDING.md](CROSS-HOST-ONBOARDING.md)；`DOCUMENTED_NOT_HOST_VERIFIED`，未运行宿主会话 |

`git diff --stat` 与 `git status --short` 在提交前记录；候选只改 6 个 Markdown 文件（286 insertions / 2 deletions），未触及受保护文件。证据回填提交后的 HEAD 会变化，但被验收内容仍为 `9019061c`。

## 4. 未解决问题与限制

1. 没有可执行自然语言分类器；R01 是“入口约定 + Agent 按文档加载”，不是确定性路由引擎。新增分类器会违反 R15。
2. 三套宿主没有统一强制层；ChatGPT 网页端无法读取本地仓库，Codex 本机历史 BLOCKED，Antigravity 专属机制待核实。
3. 角色独立性、验收矩阵机器校验、运行时轮次计数均为既有记录中的未实现项；本轮不重复建设。
4. 没有真实业务试点；协议效果、效率提升和交付成功率均无实证，不能报告百分比。
5. 本次只在隔离分支形成候选；未 push、未开 PR、未合并、未发布、未修改全局宿主配置或受保护文件。

## 5. 停止声明

协议与矩阵写完、自测完成、候选 SHA 记录后即停止。P2/P3 与宿主未验证项进入独立待办或限制清单，不开启新一轮无边界整改。
