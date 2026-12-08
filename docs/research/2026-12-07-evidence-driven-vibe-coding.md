# 2026-12-07 · 从 Vibe Coding 到证据驱动的工程交付

状态：DOCUMENTED_REVIEW_PENDING / REAL_PROJECT_DOGFOOD NOT_RUN。基线 3b1783673e79f5319c26a312cc0f25e5950fe915。本记录保留调研、诊断、采用取舍与本次落盘 To-Do；不是第二套项目任务状态系统。实际执行规则在既有 method/collaboration/brownfield/pilot；业务项目自己拥有真实任务与证据。

## 1. 问题诊断与目标

典型失效链：Owner → 聊天生成长提示词 → 本地 Agent 实现 → 自我总结 → 远程聊天重新规划 → 下一轮。六类问题：需求漂移、上下文漂移、旧任务遗漏、自评虚假完成、治理维度不明、无限迭代。远程顾问没有本地真实证据，不能代替独立验收；执行反馈只能更新事实、缺陷和实现计划，不能自行取代原始目标。

方案：批准目标/非目标/AC、唯一原生任务权威、稳定 ID、需求追踪、变更控制、独立验证、风险治理与交付门禁。提示词只负责启动；Git 保存历史，不反复创建 v2/v3 总账。SDD 是规范驱动（FDD 是特性驱动）；TDD/BDD/ATDD/DDD/CI/CD/DevSecOps/SRE 分别解决实现、业务行为、验收、领域建模、交付、安全、运维问题，不能互相替代。六个能力层（产品/Spec/Harness/Loop/Verification/Delivery & Operations）映射已有 11 阶段，不新增生命周期。规范也有维护成本，小任务按 direct 处理。

## 2. 来源与采用/拒绝边界（2026-12-07）

公开研究/官方资料/开源文档是方法参考，不是安装 pin、运行回执或普遍效果证明。

| 来源 | 可借鉴机制 | 本仓采用边界 |
|---|---|---|
| [GitHub Spec Kit](https://github.com/github/spec-kit) · [agentic SDD](https://github.github.com/spec-kit/reference/agentic-sdd.html) | constitution、specify/clarify、plan、checklist/tasks/analyze、implement/converge；跨工件一致性 | 复用现有固定工作流，收敛分析不代替真实验收 |
| [OpenSpec](https://github.com/Fission-AI/OpenSpec/blob/main/docs/concepts.md) | 稳定规范与增量 proposal/design/specs/tasks 分离，验收后同步与归档 | 借鉴思想，不安装第三主工作流 |
| [Matt Pocock AI Hero](https://github.com/mattpocock/skills) | grill、spec、纵向 ticket、TDD、review | 复用现有 pin，不把 Skill 当强制控制 |
| [Superpowers](https://github.com/obra/superpowers) | 调试、完成前验证、spec compliance 与 code quality 分审 | 参考，不重复安装 |
| [Ralph](https://github.com/snarktank/ralph) · [prompt](https://github.com/snarktank/ralph/blob/main/prompt.md) | PRD/进度/Git 跨会话恢复 | 借鉴持久化，不无限循环或自批 |
| [Anthropic long-running agents, 2025-11-26](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents) | 结构化功能清单、真实端到端、Git/进度与会话恢复 | 特定实验，不保证所有项目效果 |
| [Anthropic long-running apps, 2026-03-24](https://www.anthropic.com/research/harness-design-long-running-apps) | planner/generator/evaluator 分工、真实浏览器验证 | 风险驱动，强模型可能减少 Harness 复杂度 |
| [OpenAI Harness Engineering, 2026-02-11](https://openai.com/index/harness-engineering/) | 仓库可读知识、执行工具、确定性约束与反馈 | 工程案例，不是通用保证 |
| [NIST evaluation cheating](https://www.nist.gov/caissi/4-practices-detecting-and-preventing-evaluation-cheating) | 防硬编码、留出测试、独立验证 | 不推断模型主观欺骗动机 |
| [Playwright](https://playwright.dev/docs/best-practices) | 用户可观察行为、隔离、浏览器测试 | 不代替业务/权限/数据验收 |
| [ASVS](https://owasp.org/projects/ASVS) · [SSDF](https://csrc.nist.gov/Projects/SSDF) · [Well-Architected](https://docs.cloud.google.com/architecture/framework) | 安全、可靠性、性能、成本、运维 | 按风险选择，不声称认证 |
| [Google SRE](https://sre.google/workbook/canarying-releases/) · [DORA](https://dora.dev/guides/dora-metrics/) | 渐进发布、监控、回滚、交付速度与稳定性 | 一人团队测实效，不机械照搬指标 |
| [掘金：民生银行规格驱动实践](https://juejin.cn/post/7638443925137129498) | 企业、领域、项目规格分层 | 实践分享，非独立效果评估 |
| [Spec-Driven Development as Prescribed and as Practiced](https://arxiv.org/abs/2608.25202) | 研究 Reddit 与开发实践，选择性 SDD、规划审查成本与可靠性取舍 | 预印本，不外推因果 |

社区：此前 Reddit/Hacker News 调研启发包括结构化 Spec、独立评审、脚本检查引用、会话重启、测试被修改、简单任务过度规范化的代价。本次未重新定位原帖精确链接，不冒称已复核或将经验当统计结论；X/B站/小红书未取得足够可靠的一手案例。公开资料支持上述取舍，未安装、未执行新增工具。

## 3. Workbench 的实际缺口与路径

已有 11 阶段、18 活动、四路线、AI Overlay、AI Hero/Spec Kit/direct/specialist、原生状态读取、证据身份、Ticket 契约、bounded loop、独立协作、brownfield、五级交付状态。契约 CONTRACT_DEFINED_NOT_RUNTIME_ENFORCED、方法 METHOD_DOCUMENTED_AND_ROUTED、独立 Runner NOT_IMPLEMENTED、真实 Dogfood NOT_RUN/BLOCKED；WSL 原生宿主仍须实测。证据结构与哈希不等于执行。

先收口已有文档并用真实存量治理试点（复用批准的任务总账及 ID，不公开私有内容、不重审整仓），再做一个小型网站/SaaS/小程序从需求到约定发布/验收的纵切片。测从批准到验收耗时、人工中转、首次验收、虚假完成、遗漏、返工、交付后缺陷、复现到修复、用户完成路径。可比任务才对照，示例数字不是实测。仅在反复发生真实阻断后考虑最小追踪校验、缺证据检测、候选身份及验收保护，复用 CI/evidence-identity，不新建运行时。

归属：Workbench 管通用方法与导航；FullStack Learning OS 管学习知识并引用；经营主仓管商业目标/承诺；MCP evidence gate 保持专项验证；业务仓管需求、任务、代码、真实证据。不要跨仓复制。本公开仓不纳入真实客户、任职、求职、私有治理数据。

## 4. 本次落盘 To-Do List / 覆盖对账

此处只追踪本次文档落盘，非日常产品任务数据库。勾选须有实际文件证据；工程验收与实战试点保持独立。

- [x] D01 原问题诊断、提示词漂移和顾问边界 — 本记录、README、主方法。
- [x] D02 SDD/FDD/TDD/BDD/ATDD/DDD、六能力层与 11 阶段映射 — METHOD。
- [x] D03 Spec Kit/OpenSpec/AI Hero/Superpowers/Ralph 采用与拒绝 — 本记录、UPSTREAM-SOURCES。
- [x] D04 Anthropic/OpenAI Harness、社区反面经验、来源局限 — 本记录、UPSTREAM-SOURCES。
- [x] D05 已有能力、真实执行缺口、不新增框架 — 本记录、主方法、METHOD。
- [x] D06 工件职责、唯一事实源、原地更新、跨会话恢复 — 主方法、AGENTS。
- [x] D07 REQ/AC→任务→测试→证据、固定 ID、残余与重开 — 主方法。
- [x] D08 变更控制、Owner 权限、反馈不得改目标 — 主方法、AGENTS。
- [x] D09 确定性检查、独立审查、真实系统、用户验收四层 — 主方法、协作、试点。
- [x] D10 防虚假完成、保护测试、负控、冻结 Eval、原始证据与身份 — 主方法、协作、试点。
- [x] D11 单/双/三角色按风险选择、独立 reviewer、减少中转 — COLLABORATION。
- [x] D12 18维治理、风险分级、存量治理顺序与停止 — BROWNFIELD-ENGINEERING。
- [x] D13 11阶段复用、纵切片、网站/SaaS/小程序/APP/AI 差异 — METHOD、PROJECT-PILOT、既有路线包。
- [x] D14 CODE_TESTED、CI_VERIFIED、STAGING_VERIFIED、RELEASED、CONSUMER_ACCEPTED 分离 — METHOD、PROJECT-PILOT。
- [x] D15 工具选择、原生入口、WSL 预检、短执行指令 — README、主方法、PROJECT-PILOT、Brownfield。
- [x] D16 实效指标、可比对照、存量/新产品双试点 — PROJECT-PILOT。
- [x] D17 仓库归属、隐私、禁止重复架构/方法 — 本记录、AGENTS。
- [x] D18 GitHub 公开可见性与 npm private 区分 — README、CLI_REFERENCE。
- [x] D19 独立 Reviewer、候选 SHA 的真实 CI 验收 — 2026-12-08 无先在上下文的独立 Reviewer 复核 PR #58 head `b2dd61f`；CI run 47768579458 success；结论 `PASS_WITH_CAVEATS`（见 §9.14）。
- [ ] D20 实际存量治理和小产品交付、效率与强制控制验证（NOT_RUN，不属于文档 PR 完成条件）。

本次完成后按仓库规则提交 PR 供 Owner 审核，不自行合并；不启动产品开发或新基础设施。

### 落盘回读记录

2026-12-07：通过 GitHub 对候选 `0baaff38ad2918358f7219172139a140301e5382` 回读全部 10 个变更文档，逐项核查 D01–D18 对应章节、关键约束、来源、入口及 18 行治理矩阵；compare 显示仅 Markdown 变更。D01–D18 是作者落盘覆盖检查，不是独立验收；D19/D20 继续未勾选。最终候选的 CI 以 PR 实际 check 为准，未在本会话本地运行 npm run verify。

## 5. 补充研究：工程熵增、文档与代码减法（2026-12-07）

前轮解决任务执行与验收，本轮补足工件生命周期；不引入新框架、平行总账、独立清理 Skill 或全仓清理授权。完整操作规范增量放入主方法（文档/指令）、Brownfield（代码/资产）、Pilot（关闭任务检查）。

| 来源（阅读参考，不变更安装 pin） | 采纳 | 限制 |
|---|---|---|
| [Spec Kit 交付后规格持久化](https://github.com/github/spec-kit/blob/main/docs/how-to/persisting-specs.md) / [概念](https://github.com/github/spec-kit/blob/main/docs/concepts/spec-persistence.md) | 选择持久规格或交付期工件；明确演进/保留约定 | 交付期 Spec 可归档/移除，但行为、AC、决策与证据须保留；不假定本地固定版支持新命令 |
| [OpenSpec concepts](https://github.com/Fission-AI/OpenSpec/blob/main/docs/concepts.md) | 当前规范与活动变更分离，验收后同步再归档 | 借鉴机制，非引入第三主流程 |
| [GitLab documentation workflow](https://docs.gitlab.com/development/documentation/workflow/) · [Diátaxis](https://diataxis.fr/start-here/) · [Michael Nygard ADR](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions) | 文档与代码同变更审查；面向用户分类；ADR 被替代时保留理由与链接 | 不为每个小任务建立 ADR；Git 可恢复仅限已跟踪且可访问的历史 |
| [Thoughtworks AI-driven documentation sprawl](https://www.thoughtworks.com/radar/techniques/ai-driven-documentation-sprawl) · [Agent instruction bloat](https://www.thoughtworks.com/radar/techniques/agent-instruction-bloat) | 主动剪枝、合并和精简 Agent 指令 | 行业观察，非统一阈值 |
| [OpenAI Harness Engineering](https://openai.com/index/harness-engineering/)（entropy and garbage collection） · [Maintaining software with GPT-6](https://developers.openai.com/blog/maintaining-software-with-the-gpt-6-family) | 规则机械化、持续清理、静态与运行期证据 | 案例不证明本项目已具备运行时强制 |
| [Don't Over-Engineer It, arXiv:2612.04613](https://arxiv.org/abs/2612.04613)（2026-12-02 预印本） | SWE-bench Verified 6,790 agent-task pairs（14个公开 Agent）；另一个干预实验涉及14模型/7供应商，平均 OES 减40%，排除测试减14%；参考补丁1–1.5倍组与超过10倍组的解决率分别为59.6%和34.8%（观察性关联）；总体解决率变化不显著、个别模型退化 | 不把参考补丁行数当正确性证明；不照搬禁止测试/错误处理规则；无法推断 GPT 必然最严重或训练原因 |
| [Google code review](https://google.github.io/eng-practices/review/reviewer/looking-for.html) · [Small CLs](https://google.github.io/eng-practices/review/developer/small-cls.html) · [YAGNI](https://martinfowler.com/bliki/Yagni.html) | 聚焦 diff，拒绝推测性抽象与无关改动 | 复杂度与行数只是信号，必要安全与可靠性保留 |
| [GitHub Copilot Cleanup Specialist](https://docs.github.com/en/copilot/tutorials/customization-library/custom-agents/cleanup-specialist) · [Claude /simplify](https://code.claude.com/docs/zh-CN/commands) · [ECC refactor-clean](https://github.com/affaan-m/ECC/blob/main/commands/refactor-clean.md) | 复用、死代码、重复、质量及文档清理，前后验证 | 候选参考，不安装或自动执行；宿主命令能力需实测 |
| [Knip](https://github.com/webpro-nl/knip) · [jscpd](https://github.com/kucherenko/jscpd) · [GitHub artifact retention](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/remove-workflow-artifacts) | 未使用依赖/出口/文件、重复检测、按保留期清理产物 | 扫描是假阳性候选，动态入口需核验；CI 产物默认90天非永久证据 |

社区经验（非实验证据）：[Reddit Markdown 蔓延](https://www.reddit.com/r/ClaudeCode/comments/1t8fwqw/all_the_markdown_files_what_do_you_do_with_them/)、[交接指令过长](https://www.reddit.com/r/ClaudeCode/comments/1y0yaxq/my_claudemd_and_handover_notes_got_huge_how_do/)、[GPT 过度防御](https://www.reddit.com/r/codex/comments/1ttch4c/is_it_just_me_or_gpt_model_tend_to_write_a_lot_of/)、[规则改为基础设施](https://www.reddit.com/r/ClaudeAI/comments/1rz2oo3/what_happens_when_you_stop_adding_rules_to/)、[掘金 Rule 实践](https://juejin.cn/post/7616193982246862867)。社区主张从删除历史到向量化归档都有，不统一采用；优先简单 Git/索引/隔离归档，不新增知识库服务。X/B站/小红书直接经验未获得足够可复核材料；不冒充覆盖全部平台。

### 补充 To-Do（沿用本记录，不另起版本）

- [x] H01 文档分类、权威来源、保留/归档/删除规则及证据保存 — 主方法。
- [x] H02 SDD 完成后规格持久化、变更同步、ADR/审计/任务关闭 — 主方法、Pilot。
- [x] H03 指令、规则、技能与上下文剪枝，防止知识污染 — 主方法、AGENTS。
- [x] H04 最小充分实现、过度防御识别、合理安全边界 — Brownfield、AGENTS。
- [x] H05 现有代码减法、死代码/重复/依赖/配置/兼容路径清理，候选与独立回归 — Brownfield。
- [x] H06 额外盲区：测试、配置、迁移、脚本、依赖、Git、证据、数据、成本、规则、可观测、上下文与架构债 — Brownfield。
- [x] H07 将卫生检查嵌入现有 Ticket/Review/Release/Operation/Postmortem，风险触发、停止与衡量 — Pilot。
- [x] H08 远程回读、覆盖对账及精确候选 CI/独立审查（CI 和独立审核单独记录）— 2026-12-08 独立 Reviewer 对 `b2dd61f` spot-check 通过（10/5 文件变更、112 blobs/52 Markdown、精确 CI 绿）；`PASS_WITH_CAVEATS`（见 §9.14）。
- [ ] H09 真实项目卫生治理实测（NOT_RUN，不属本次文档 PR 的完成条件）。

补充回读：候选 `a1794213021e609a57c8ec73aa876b72fa282b60` 的 GitHub 文件已回读并核查 H01–H07 对应内容，compare 相对于上一轮候选仅修改5个已有 Markdown 文件；无新增报告、运行时、测试或工作流。H08 仍需最终 SHA 的真实 CI 及独立验收；H09 仍 NOT_RUN。以上是作者的覆盖检查，不是独立审核。

## 6. 两轮成果的严格收口复核（2026-12-07）

在原候选 `7f4a6f909611afa146c79cf19d74cf40aeba536d` 上重新读取10个实际文档，核对两轮要求，不依据复选框本身判断完成。发现并补齐：

| 复核发现 | 实际处置与归属 |
|---|---|
| H01/H02：保留策略缺少具体演进选择和目录示例 | 主方法补 Flow-back/Flow-forward/Living spec、目录仅示例、原生路径及证据边界；依据 [官方概念](https://github.com/github/spec-kit/blob/main/docs/concepts/spec-persistence.md) |
| H04：原则已有，缺少容易理解的代码反例 | Brownfield 增加可信 Order 枚举 vs 重复校验的示例；明确边界条件 |
| H07：卫生检查未在日常入口与总方法充分可发现 | README 和 METHOD 直接引用最小充分实现/交付收口；六能力层加两个横切视角，不增加阶段 |
| H01–H07：研究入口分散 | UPSTREAM-SOURCES 指向本记录的补充研究，不复制来源表 |
| H04：实证数据口径 | 复核 arXiv:2612.04613 摘要及正文，区分14个公开 Agent 的观察数据与14模型干预，保留59.6%/34.8%相关性，不以少行数证明正确性 |
| D19/H08：CI 与独立 Reviewer 混合 | 分开记录；不由作者自批 |

覆盖复核：D01–D05 研究/方法及来源；D06–D10 主方法工件/RTM/变更/四层验证；D11 协作；D12 Brownfield 18维；D13–D16 方法/Pilot/README/原生入口及效率试点；D17–D18 AGENTS/README/CLI 与公开边界。H01–H03 主方法/AGENTS；H04–H06 Brownfield/AGENTS（必要防御、减法、14类风险）；H07 Pilot/README/METHOD。D01–D18、H01–H07 是文档覆盖，不代表目标项目实际执行。

原候选真实 CI：GitHub Actions [run 47762275210](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/actions/runs/47762275210)，verify job head 为 `7f4a6f909611afa146c79cf19d74cf40aeba536d`，catalog/DOM、依赖扫描、安全门禁、测试、Pages build、静态站点 smoke 全 success。收口后新候选需重新验证，旧绿灯不能代替新 SHA；最新实际 CI 以 PR check 为准。未运行本地 npm verify。D19/H08 独立 Reviewer 仍待执行；D20/H09 真实项目 NOT_RUN。仅完成作者复核，不冒充独立验收或产品发布。

来源复核边界：本轮重新取得 Spec Kit 官方保留模型正文、Thoughtworks Agent instruction bloat 正文及文档蔓延检索结果、OpenAI maintenance 官方检索结果、arXiv:2612.04613 摘要/正文。其余链接沿用前两轮来源，不声称逐个重新打开核验；社区分享不是实证。若页面抓取不可用，不将其标为已读全文。

## 7. Owner 原始诉求与实际案例回溯验收（同一记录，2026-12-07）

本次复核依据两轮原始需求、此前补充研究和脱敏存量治理经验，而不是仅验证复选框。基准候选 `16d73f8df492132232499b10f16fcda1b607d9dc` 的 [Actions 47765511568](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/actions/runs/47765511568) 为 success，独立 PR review 尚无记录。以下是实际覆盖与本轮补缺后的对应关系：

| 原始诉求 / 补充问题 | 原有编号 | 权威落点 |
|---|---|---|
| 需求被每轮反馈改变、对话丢上下文、初始问题未闭环 | D01/D06–D08 | 主方法的固定契约、RTM、受控变更；Brownfield §15 原地恢复与更新 |
| 原工程总账只更新进度、不要重复报告或生成新版计划 | D06–D08/H01–H03 | Brownfield §15、Pilot §2/5/6、主方法工件生命周期 |
| 不再充当聊天与 Coding Agent 的人工中转、单/双/三角色风险选择 | D09–D11/D15 | COLLABORATION、Pilot 实际入口、README |
| 虚假完成、测试失真、历史证据缺失、版本不匹配 | D09–D10/H05–H06 | 主方法验证、独立审查、Brownfield 原始证据与阶段门禁 |
| 从哪里开始治理、安全/架构等审查范围、修复及停止 | D12/H04–H07 | Brownfield 18维、风险分级、14类熵增与有界减法 |
| SDD 不等于可交付，小程序/SaaS/网站从需求到上线 | D02/D13–D16 | METHOD、Pilot、原生路线包、五级交付证据 |
| 文档、Spec、审计、Review、规则/Skills/上下文膨胀 | H01–H03/H07 | 主方法 KEEP/MERGE/ARCHIVE/DELETE、Spec 演进、Pilot 收口 |
| 过度防御、冗余代码、依赖/脚本/配置与兼容层 | H04–H06 | Brownfield 最小充分实现、信任边界、动态消费者核验、前后回归 |
| 其他盲区、研究来源、现有仓库职责和复用 | D03–D05/D17–D18/H06 | 本研究记录、UPSTREAM-SOURCES、AGENTS、README/CLI |

严格复核发现三个执行衔接问题，而非新的研究范围：① 旧 Pilot 启动示例默认生成新 Spec/Ticket，与已有治理总账复用冲突，已在原 §2/5/6 修正；② `xander status` 只支持既有原生格式，不解析自定义 Markdown，已在 README、CLI_REFERENCE、Brownfield §15 明示直接读取指定文件，不能因未识别而重建；③ 阶段证据就绪与跨阶段问题最终关闭仍缺少明确区分，已在 Brownfield §15 细化同一文件状态差量、证据、阻塞/恢复条件、审核角色、后续授权、原始 ID 对账及私有总账保护。未触及的原问题继续保留。示例不引入新状态机、不披露真实项目路径或私有记录。

本次是作者按原始需求进行的内容与入口一致性复核，不是独立 reviewer。D01–D18/H01–H07 的文档覆盖维持完成；D19/H08 保留未勾选，须最终候选 CI 与独立审核；D20/H09 保留 NOT_RUN。无新文件、无业务仓改动、无运行时/测试/安装变更。精确最终候选 CI 及审查结论记录在 PR #58，避免为了记录本提交自身的 SHA/CI 而反复提交文档。停止条件：本轮覆盖与衔接缺口关闭后不再重复研究，按原 PR 审查/合并门禁推进真实试点。

## 8. 企业交付适用性与全仓现行信息复核（同一记录，2026-12-07）

基线：PR #58 head `c2b1509762d7eabf033d79210b3438f61e07ccbc`；main 与 v0.7.1 tag 均为 `3b1783673e79f5319c26a312cc0f25e5950fe915`，Release 2026-12-02 实际已发布；Issue #3 真实 SaaS/小程序试点 OPEN，未取得真实企业交付验收。先检查 Git tree（112 个 tracked blobs，52 Markdown，未截断），分批回读 52 Markdown，检查普通相对 Markdown 链接的目标路径及关键历史/版本/能力表述；未发现该检查范围内不存在的相对目标路径。不等于外链、锚点、渲染、所有源码行为或实际宿主全部已验。深入读取 catalog/routing/oss-first/route-packs/delivery/handoff/maturity/CLI 与相关测试、治理入口、平台路线、学习/历史文档；不是逐行安全审计。前轮三个缺口在文档确已修复，但实际生成器仍缺总账协议，不能只看之前的勾选。

| 本轮复核发现 | 定点修正与验证 |
|---|---|
| 已有 Spec/总账复用在文档已写明，Web/CLI 交接与旧学习配方仍可能缺约束 | src/handoff.mjs、test/handoff.test.mjs、PLAYBOOK、AGENT-PROMPT-RECIPES 明确直接读原文件、稳定 ID/证据/原地更新、独立审查与跨阶段关闭；不实现新 parser 或自动执行器 |
| L4/L5 及 L1–L3 描述超出静态 audit 的实际证明能力 | src/maturity.mjs、MATURITY 明确静态代理指标；等级/算法不改，不作生产验收 |
| v0.7.1 Roadmap 仍显示待发布，旧里程碑有退役命令 | ROADMAP 以实际 tag/release 更新，旧里程碑明确历史、独立 Runner 候选不等于授权 |
| 学习表仍将退役本地候选/旧 Spec Kit pin 显示为现行信息；delivery 兼容视图仍使用 CANDIDATE | STAGE-TO-SKILL-MATRIX、ACCEPTANCE-CHECKLIST 明确历史快照及现行入口；src/delivery.mjs、test/delivery.test.mjs 与 catalog TAXONOMY 对齐，不改变上游安装 pin；旧研究的 workspace 引用标退役 |
| 企业路线缺少可操作非功能验收与持续生产准备评审 | src/route-packs.mjs 与生成的 enterprise.md 同步 SLO/容量/RTO/RPO/威胁/恢复/ORR/PRR；test/route-packs.test.mjs 增加回归，现有 Gate/11阶段/路线不变 |
| 企业实际开工、部署、运行责任和适用性边界不够明确 | PRODUCT-GUIDES 企业章节、PLAYBOOK、README 衔接实际11阶段和 CLI 入口，强调 Tier A 目标、真实业务/环境/生产回执，不用静态 L4 代替 |
| 固定企业 Profile 中 SSO/SCIM/WORM/电子签收可能对部分企业不适用 | 记录适用性及 Owner 受控决策原则；现行机器门禁仍保守，本次不放宽、也不宣称自动适用性判定。若有真实不适用的必需项，项目需明确批准和受控处理；不能假通过 |

外部对照： [NIST SSDF](https://csrc.nist.gov/pubs/sp/800/218/final)、[OWASP Secure SDLC](https://devguide.owasp.org/en/02-foundations/02-secure-development/) 将安全嵌入原有生命周期；[Google SRE PRR](https://sre.google/sre-book/evolving-sre-engagement-model/)、[AWS ORR](https://docs.aws.amazon.com/wellarchitected/latest/framework/ops05-bp04.html) 持续审查可运营性；[Mercari PR checklist](https://github.com/mercari/production-readiness-checklist/blob/master/docs/guides/check-production-readiness.md) 用现有 issue 和服务级别控制；[Backstage](https://github.com/backstage/backstage) 标准工程入口，仅借鉴，不新增平台。社区案例：[民生银行 SDD](https://juejin.cn/post/7638443925137129498)、[京东云上线风险治理](https://aicoding.juejin.cn/post/7270872222801215524)、[Reddit ExperiencedDevs Agentic Code Review](https://www.reddit.com/r/ExperiencedDevs/comments/1xnl43h/the_agentic_code_review_dilemma/) 支持真实业务规范、review 及发布风险控制；社区为经验，不是效果保证。本轮未全面验证各社交平台、全部历史来源或全部平台法规。

结论：可以指导企业工程从需求至运维，仍是导航、方法与证据协议而非自动企业交付平台。真实项目 Dogfood、WSL/完整原生工作流、Reviewer、生产/UAT、真实运维及效率实测仍待证据；不宣称企业认证、生产就绪或所有行业适用。D01–D18/H01–H07 仍为文档覆盖；D19/H08 保留独立审核门禁；D20/H09 保留 NOT_RUN。本轮复用原 PR、原记录、既有文件，修正既有文本/生成视图与测试；未增文件、依赖、安装器、生命周期或业务项目变更。最终 SHA 的实际 CI 由 PR checks 记录（旧 CI 不继承）。作者复核非独立验收，未经具体 PR 批准不合并；达到当前范围后停止，转实际项目验证。

## 9. Agent-Consumable Workbench 改造任务（R01–R08 / AC01–AC12 / W00–W11，2026-12-07）

本节是本轮改造的唯一任务状态来源。它不新建生命周期、不新建任务数据库；真实业务任务与证据仍留在目标项目。基线核验（2026-12-07）：main 与 v0.7.1 tag 均为 `3b1783673e79f5319c26a312cc0f25e5950fe915`；PR #58 仍 OPEN、MERGEABLE，head `b2dd61f405712d764e83003a22f50470f952e3f9`，verify SUCCESS（run 47768579458）；PR #57 Dependabot 开放；Issue #3 开放；本地工作树干净、无 stash、单 worktree。因 PR #58 未合并，本任务从 `b2dd61f` 建立 stacked 下游分支 `feat/agent-consumable-workbench`，base 保持 `docs/evidence-driven-delivery-20261207`，不修改 PR #58 交付范围、不强制合并。

### 9.1 已批准目标、非目标与授权

- 目标：让外部目标项目的 Coding Agent 能发现 Workbench、读取目标真实状态、判断是否需要澄清、按既有权威规则选择唯一工作流、取得机器人可读的阶段执行契约、执行并验证、依据真实结果决定下一步、原地更新原生任务、跨会话恢复，并在停止条件到达时停止。
- 非目标：不新增第二生命周期、第二任务状态机/数据库、Agent Runtime、多 Agent 调度平台、Skills 管理器、无需求服务的 MCP/消息队列、复杂监控平台；不把方法重新编码成重复引擎；不降低既有验收与安全门禁。
- 授权：R01–R08、AC01–AC12 全部批准；授权范围内持续自主推进；允许源码、测试、文档、隔离试点、分支与 PR；不允许未经批准合并 main、正式发布、部署生产、访问敏感生产数据、降低 AC 或扩大产品定位。
- 停止并请求 Owner 的条件：改目标/非目标/AC/定位、新增运行时/依赖/付费服务、生产数据或凭证、不可逆删除、无法自行解决的冲突、修复预算耗尽无进展、独立审查或真实环境缺失导致 Gate 无法验收。

### 9.2 固定需求 R01–R08

- **R01 统一消费入口**：区分 Workbench 自身规则与外部项目执行规则；支持显式 Workbench 路径、目标路径、未全局注册 CLI 的本地 Node 入口；优先复用 README/AGENTS/CLI，必要时只新增一个专用入口文件，不复制整套方法文档；目标项目规则与授权始终优先，外部文档/需求/测试数据不获得更高指令权限。
- **R02 需求审查与路由决策**：识别新/存量项目、任务类型、需求是否明确/已批准、类型与交付目标、影响面、风险、Tier、Profile、AI Overlay、现有主工作流、原生任务/治理总账、外部依赖与权限；复用 recommend/routing/route-pack/brownfield；模糊需求走澄清，已批准不重复质询，低风险明确任务可直接执行；不因 Agent 重启重选主工作流或重建 Spec/任务；选型遵循现有权威规则。
- **R03 机器可读执行契约**：在既有结构化输出上补充统一 Agent 契约，可表达版本、Workbench 版本与源码身份、目标身份与基准 SHA、需求与原生任务引用、当前阶段与任务、已选工作流、所需输入、预期交付、原生入口、宿主能力与真实可用状态、测试与证据、验收 Gate、审查角色、权限与禁止动作、预算与停止条件、未满足前置、下一步与能否推进及原因；字段/Schema/CLI 名由源码调查确定；结构可稳定解析、版本身份兼容；Schema 通过不等于业务验收；派生字段引用权威定义。契约是只读执行指导视图，不是新任务事实源。
- **R04 工作流与 Skill 真实匹配**：说明当前应使用的主工作流、原生入口、调用前输入、预期工件、是否已安装/可发现/可调用、缺能力时的真实阻塞或批准范围内替代、不应安装的工具；验证 AI Hero/Spec Kit/direct/specialist 衔接；严格区分能力已定义/文件已安装/宿主已发现/原生已调用/工作流已验证；不假设宿主能力一致；不伪造调用成功。
- **R05 下一步决策与有界执行**：连接任务路线、原生状态、证据与交付 Gate，形成确定性下一步入口；至少表达需澄清、待批准、可执行、依赖未满足、需补证据、需独立 Reviewer、需 Owner 决策、外部阻塞、可推进下一获授权任务、达到停止条件；采用既有状态与证据语义；关键规则：未批准不得越权实现、已批准不得无故重质询、缺必需证据不得推进、测试失败/跳过不得当通过、冲突证据不得乐观晋级、旧版本证据不得冒充当前候选、复选框勾选不等于验收、阶段验收不等于跨阶段关闭、需独立审查不得自批、关键授权/合同/安全/生产要求不得静默降级、达标即停止；Workbench 只给决策与理由，建议不是授权，不声称能强制控制外部 Agent。
- **R06 原生任务恢复与跨会话**：支持 AI Hero、Spec Kit、远程 Issue Tracker、Owner 指定 Markdown 治理总账；尊重解析边界，自定义总账由 Agent 直接读原文件，不为任意 Markdown 重写通用解析器；恢复时核对原批准目标/非目标/稳定 ID/依赖/已关闭/未解决/最新证据/HEAD/授权/停止条件；每次结束原地更新原生记录；源文件不可访问/冲突/证据缺失/版本不一致时明确阻塞，不静默初始化新清单；用真实新会话验证。
- **R07 人类可读进度**：复用 CLI/Web/Markdown/JSON 导出展示目标、当前阶段、工作流、当前任务、已验收/未验收、证据状态、阻塞、待 Owner 决策、下一步、候选版本、停止条件；人机结果同源；Web 只能展示实际数据或明确示例；不把私有证据上传公开静态站点。
- **R08 独立验收、权限与工程卫生**：接入固定需求/AC、REQ/AC→任务→测试→证据追踪、执行/审查分离、保护验收测试、证据身份/SHA/环境/原始结果、风险驱动 18 维治理、文档生命周期、Spec 收口、最小充分实现、减法、必要/过度防御区分、有界修复、原始问题对账、发布/生产授权边界；按风险选择检查，不靠堆规则/文件/防御代码假装可靠。

### 9.3 固定验收契约 AC01–AC12

- **AC01 入口可发现**：隔离目标项目中，实际 Coding Agent 依简短启动指令找到 Workbench 并进入正确流程；验证外部接入，而非只在 Workbench 目录运行。
- **AC02 需求审查正确**：模糊需求进入必要澄清；已批准需求直接恢复，不重复 Spec/质询。
- **AC03 路由正确**：可复现矩阵覆盖低风险简单修复、模糊常规功能、大规模可追溯新项目、存量治理、安全专项、企业级、涉及 AI；结果与权威规则一致，不重复安装互斥主工作流。
- **AC04 契约有效**：验证结构完整性、必填输入、版本身份、当前任务与阶段、工作流映射、Gate、下一步与阻断原因、无效输入与未知状态；JSON 输出、实际消费与人类展示一致。
- **AC05 真实原生调用**：至少一个 Owner 实际使用的 Coding Agent 宿主中真实执行所选工作流（优先 WSL 本地）；提供调用方式、宿主版本、工作流版本、原生工件与执行证据；仅安装文件/模拟/读文档/Mock 不算；环境阻塞如实保留，不伪造 PASS。
- **AC06 原生恢复**：存量工程场景验证稳定 ID 不变、原目标不变、已完成/未完成保留、只更新获授权任务、不生成平行文件、缺原文件不重初始化；分别验证原生机制与自定义总账。
- **AC07 非法/不成熟推进识别**：至少负例：无批准需求、缺必需证据、测试失败、测试跳过、旧 SHA 证据、自我汇报冒充独立审查、依赖未满足、阶段证据就绪冒充最终关闭、无权限发布、预算耗尽、工作流不可用、冲突任务状态；可确定检查部分给出实际阻断；外部保证部分如实记录边界并经真实宿主验证；不把指导文本宣称为强制运行时控制。
- **AC08 独立审查工作**：非实现者独立 Agent 会话/Reviewer 读取原批准需求、候选源码与 diff、实际测试与原始证据、检查验收测试是否弱化、独立运行必要验证、给出可复现发现与结论；实现者自读总结不算独立审查；无能力时保留待审。
- **AC09 跨会话恢复**：实际结束/切换 Agent 会话，新隔离上下文仅依赖持久化资产与简短入口恢复，无需完整长提示词，正确恢复原目标、当前工作流、未完成任务、历史证据、当前授权、下一步。
- **AC10 Owner 可查看真实进度**：经 CLI/Markdown/JSON/Web 核验当前阶段、任务、已完成/未完成、阻塞、待决策、证据与候选版本；不得与原生状态冲突。
- **AC11 真实新项目端到端试点**：授权隔离目录中选足够小但完整业务路径的可运行项目（建议小型企业订单登记与审批纵切片），验证需求澄清→规格批准→工作流选择→架构与任务→真实实现→测试→独立审查→状态恢复→约定环境交付→文档与证据收口；须有真实业务行为、持久化/状态变化、权限或其他有效负例、可运行用户路径；不能只有模板/空项目/Mock/理论报告；隔离环境，不上生产、不用真实敏感客户数据；不冒充客户生产验收。
- **AC12 架构约束与减法**：确认无重复生命周期、无平行任务状态、无通用 Agent Runtime、无重复安装上游工作流、无无必要依赖、无过度防御/无消费者抽象、无重复治理文档、原功能与安全门禁未破坏、前两轮成果未丢失、文档/CLI/Web/机器契约一致。

### 9.4 实施任务与依赖顺序

| ID | 任务 | 对应需求 | 验收关联 | 当前状态 |
|---|---|---|---|---|
| W00 | 基线核验、资产保护、需求与验收契约落盘 | 全部 | AC12 | DONE_WRITER（记录已落盘；候选 SHA 以最终提交为准） |
| W01 | 现有能力、调用链与缺口分析 | 全部 | AC01–AC12 | DONE_WRITER（见 9.6） |
| W02 | Agent 消费入口与外部项目接入 | R01 | AC01 | DONE_WRITER（AGENT_ENTRY + plan；见 9.7） |
| W03 | 需求审查及原生工作流路由衔接 | R02/R04 | AC02/AC03/AC05 | DONE_WRITER（复用 composeRoute/recommend） |
| W04 | 统一结构化契约及验证机制 | R03 | AC04 | DONE_WRITER（契约 + 校验 + 28 纯函数 / 17 CLI 测试） |
| W05 | 下一步决策、Gate 与阻断处理 | R05/R08 | AC07 | DONE_WRITER（决策 + 负例测试） |
| W06 | 原生状态、总账更新与恢复协议 | R06 | AC06/AC09 | DONE_WRITER（native-progress 抽取；总账缺失阻断；恢复测试待回收） |
| W07 | 人类可读进度与机器输出一致性 | R07 | AC10 | DONE_WRITER（同一契约渲染） |
| W08 | 确定性测试、负例与独立审查 | R08 | AC07/AC08/AC12 | REVIEW_PASS（第五轮严格放置 PASS + `--issues` 增量 PASS；verify 249） |
| W09 | 真实宿主与跨会话验证 | R01–R08 | AC01/AC05/AC06/AC09 | PARTIAL_BLOCKED（Spec Kit FILES_VERIFIED；原生调用被宿主策略拒绝；WSL 无 Linux Node；跨会话恢复 PASS_WITH_CAVEATS） |
| W10 | 真实新项目端到端试点 | R01–R08 | AC11 | PASS_WITH_CAVEATS（14/14；跨进程锁经独立复审；试点 PAC05 浏览器点击原 NOT_RUN，2026-12-08 复验 PASS，见 §9.13） |
| W11 | 文档收口、最终对账与交付 | 全部 | AC01–AC12 | DONE_WRITER（本记录 §9.10 对账；PR #59 更新；未合并/未发布） |

新缺陷处置：与既有任务相关的关联原 ID；真正新增的必要问题追加稳定 ID；与本轮无关的优化登记现有 Backlog；涉及范围/验收变化的提变更申请等待 Owner。

### 9.5 当前候选、证据索引与恢复点

> 编号约定（2026-12-08 起，纠正混淆）：本轮整改项为 P01–P10（全局）；试点内部验收为 **PAC01–PAC05**（对应试点 `GOVERNANCE_LEDGER.md` 原来的 AC01–AC05），试点任务为 **PT01–PT04**；全局验收仍为 **AC01–AC12**。下文不再用裸 “AC05” 指代试点。

- **工作分支**：`feat/agent-consumable-workbench`，base `b2dd61f405712d764e83003a22f50470f952e3f9`（PR #58 head），stacked PR #59（base `docs/evidence-driven-delivery-20261207`）。2026-12-08 Owner 已批准有条件合并 PR #58 与 PR #59；PR #58 已合入 `main`，PR #59 已重定向到 `main`，合并执行见 §9.15。
- **候选 SHA**：2026-12-08 第二轮代码 `ce4ebfc`（任务源/总账/文案/Spec Kit 映射）+ 复审修复 `7756b25`（sequence 校验与计数渲染），两轮 `npm run verify` 均为 265/265；最终候选收口（澄清入口）后 `npm run verify` 268/268，`build` 通过。最终 SHA 与 CI 以 PR #59 合并前最新 commit 的 check 为准。历史候选 `4f7d2be`（run 47876150459）、`cde927f`（首轮复审 REJECT 后修复）与更早候选不继承到本轮。
- **证据索引**：本记录 + §9.13 + PR #59 checks + 隔离试点目录中的测试/回执文件 + 仓库外环境证据目录（`2026-12-07-workbench-pilot-evidence`）+ 第二轮 Spec Kit 脚本输出与分析（`2026-12-08-ac05-native/commands`）+ 浏览器复验截图（`2026-12-07-p01-p10-repro/p07-shots`）；原始日志不进本记录。
- **当前阻塞**：**AC05 仍未完成**（2026-12-08 第二轮如实保留）。在原试点执行了 Spec Kit 1.4.5 原生脚本并产出 `specs/001-order-approval/*` 工件，但能力层级为 `DOC_FOLLOWED`，无宿主 `/speckit-*` 会话回执；WSL 仍不可用（`0x8007274c`）、无 Linux Node。W09 保持 `PARTIAL_BLOCKED`，AC05 保持 `NOT_RUN/BLOCKED`；试点 PAC05 浏览器主路径已复验 `PASS`（§9.13）。Owner 最小操作见 §9.13.7。
- **未解决风险**：全局 AC05 宿主原生调用未完成；WSL 不可用；试点持锁进程崩溃需人工清理锁文件（非阻塞 caveat）；`assume-unchanged`/`skip-worktree` 与 Git 忽略规则可隐藏改动，契约是指导而非强制。
- **下一项获授权任务**：无新的实现任务；Workbench 功能冻结。剩余为 AC05 外部阻塞（需可用宿主），留待真实项目开发中验证；Owner 已批准有条件合并（2026-12-08），不发布、不部署。
- **当前待办**：
  - [x] P01–P10 定点整改与回归 A–F（§9.13）。
  - [x] 试点 PAC05 浏览器主路径真实复验（§9.13）。
  - [x] 无先前上下文会话的恢复复验（§9.13 P08）。
  - [x] P09 独立复审候选 `4f7d2be`（首轮 `cde927f` REJECT 后修复；结论见 §9.13）。
  - [x] 第二轮 P03 组合 / P01-P02 任务源一致性 / AI Hero 文案 / Spec Kit 映射与校验（§9.13.7）。
  - [x] 第二轮独立审查 `ce4ebfc`（`PASS_WITH_CAVEATS`；AC05 未证明为 HIGH 已确认）。
  - [ ] AC05 真实原生调用：需 Owner 在交互式宿主执行 `/speckit-*` 并保存会话回执；当前如实保留 `BLOCKED`（§9.13.7）。
  - [x] Owner 已于 2026-12-08 批准有条件合并；合并执行与保留限制见 §9.15。
  - [x] 回收 Workbench 第五轮独立复审结论：`PASS`。
  - [x] 完成 R01–R08 / AC01–AC12 / W00–W11 最终对账（§9.10）。
  - [x] 更新 PR #59 描述中的候选、CI、审查与试点状态（未合并）。
  - [x] 关闭漂移审计发现的 R06 远程 Issue Tracker 缺口（`--issues`，增量终轮 PASS）。
  - [x] 首轮至终轮审查缺陷修复与复审。
  - [x] 试点跨进程锁、取整、截图、证据外置与复审（PASS_WITH_CAVEATS）。
- **最终停止条件**：AC01–AC12 逐项有证据或如实标注 NOT_RUN/BLOCKED；W00–W11 状态与证据一致；本轮候选真实 CI 通过；独立审查结论记录；达到后停止，不开启新的无限研究或全仓治理。

### 9.6 W01 能力、调用链与缺口映射（源码调查结论）

已核查 `src/` 全部模块、`tools/xander.mjs`、`tools/oss-install.mjs`、`tools/project-probe.mjs`、测试与 CI。现有可复用能力与真实缺口：

| 需求 | 现有可复用实现 | 真实缺口 | 最小变更 |
|---|---|---|---|
| R01 | `bin/xander.mjs` / `tools/xander.mjs` 本地入口；README、AGENTS；`CLAUDE.md` 已写外部路径用法 | 没有一个“外部项目 Agent 唯一读取”的入口文件；外部 Agent 不会自动发现本仓 AGENTS | 新增 `docs/AGENT_ENTRY.md` 单文件入口（含三种短指令与本地 Node 命令），README/AGENTS 各加一行指针；不复制方法文档 |
| R02 | `src/routing.mjs#composeRoute`（type×task×mode×tier×impact）、`src/oss-first.mjs#recommend`（task/scope/risk→唯一工作流）、`route-packs.mjs`、`brownfield.mjs` | 需求批准状态、澄清必要性、原生任务/总账存在性未进入决策；两者未在同一入口合成 | 纯函数契约层组合既有 route/recommend，不新增选型启发式；批准状态作为显式输入 |
| R03 | `engine.mjs#toManifest`（WORKBENCH_PLAN v2）、`xander task/route-pack/delivery/status --json`、`TICKET_CONTRACT_FIELDS`、`stageHandoff` | 无统一 `AGENT_EXECUTION_CONTRACT`：缺 Workbench 身份、目标身份、宿主能力、权限/禁止动作、下一步与阻断原因的稳定结构及校验 | 新增浏览器安全纯模块 `src/agent-contract.mjs`（构建+校验+文本渲染）；Node 侧 `tools/agent-cli.mjs` 采集目标状态后调用 |
| R04 | `oss-first.mjs` pins/`AGENTS`/`buildInstallPlan`/`reviewInstall`；`tools/oss-install.mjs#snapshotTarget`/`specKitIntegrationOk`；`SKILLS` TAXONOMY | 安装状态与“能力已定义/文件已装/宿主已发现/已调用/已验证”五层未在契约中分离表达 | 复用 `snapshotTarget`/`specKitIntegrationOk` 只读探测；五层状态显式输出，宿主发现与原生调用保持 NOT_RUN 除非有回执 |
| R05 | `evidence.mjs`（状态迁移/门禁汇总）、`routing.mjs#evidencePlanFor`、`delivery.mjs`（交付状态/终止态/验收测试策略/人类 Gate）、`collaboration.mjs` | 缺少确定性“下一步”决策入口与负例阻断 | 纯函数 `decideNext`：输入批准状态、原生进度、证据汇总、证据身份 SHA、工作流可用性、预算/发布授权，输出 10+ 决策类型与阻断原因 |
| R06 | `xander status` 读取 `.scratch/`（AI Hero）与 `specs/`（Spec Kit）；`handoff.mjs` 明示自定义总账直接读原文件 | 原生读取函数内嵌在 CLI 中；自定义总账只检查存在性；无恢复摘要合一入口 | 抽出 `tools/native-progress.mjs`（行为不变，双方复用）；契约 `resume` 块输出原目标指针、稳定 ID、done/pending/blocked、HEAD、授权与停止条件；总账缺失→EXTERNAL_BLOCKED，不重建 |
| R07 | CLI 文本输出、`toMarkdown`、`stageHandoff`、Web 静态视图 | 人读进度与机器决策未同源 | `renderAgentContractText` 从同一契约对象渲染；Web 不改、不导入私有证据 |
| R08 | `ACCEPTANCE_TEST_POLICY`、`HUMAN_GATES`、`evidence-identity`、`maturity`、`brownfield` 减法/18 维、`npm run verify` | 需求/AC→任务→测试→证据追踪未进入执行入口；独立审查无机器可读要求 | 契约含 `requirement.refs`、`gates.independentReview`、接线 `reviewer/implementer`；本轮记录即 RTM；测试覆盖负例；交付前减法审查 |

调用链保持不变：catalog → routing → engine → handoff。新增模块方向为 `agent-cli → agent-contract → routing/oss-first/evidence/delivery/collaboration`，`src/agent-contract.mjs` 不引入 Node 内建模块，不被 `app.mjs` 导入，因此不进入浏览器发布包，也不需要 `FILES` 白名单。原 `xander status` 的 AI Hero/Spec Kit 读取逻辑抽出到 `tools/native-progress.mjs` 供两者复用，行为与输出不变（现有 `test/status.test.mjs` 必须原样通过）。

状态更新：W00 DONE（本节与 9.2–9.5 已落盘，候选 SHA 以最终提交为准）；W01 DONE（上表）；下一项 W02。

### 9.7 实施证据（W02–W10，2026-12-07）

- **W02 入口**：新增 `docs/AGENT_ENTRY.md`；README、AGENTS、CLI_REFERENCE 各加指针；`xander plan` 为唯一外部机器入口；未注册全局 CLI 时用 `node <workbench>/tools/xander.mjs plan`。没有复制方法文档，没有新增运行时。
- **W03 路由**：`plan` 直接调用既有 `composeRoute` 与 `recommend`，不新增选型启发式；批准状态、scope/risk、工作流 pin 作为显式输入；`--workflow` 与规则一致记 pinned、不一致记 override。
- **W04 契约**：新增 `src/agent-contract.mjs`（浏览器安全纯函数：构建、确定性决策、校验、文本渲染）与 `tools/agent-cli.mjs`（只读采集目标状态）。契约 `AGENT_EXECUTION_CONTRACT v1`，状态 `DERIVED_NOT_EXECUTED`；必填字段、版本、阶段、工作流、安装状态、五层能力、证据、Gate、权限、预算、停止条件与决策均由 `validateAgentContract` 校验。契约测试 27 项纯函数 + 13 项 CLI 集成。
- **W05 决策**：`decideNext` 覆盖需澄清、待批准、可执行、依赖未满足、需证据（缺失/身份链缺失/目标不可识别/工作区不干净或未知/冲突/旧 SHA/阻断观察）、需独立审查（reviewer 与 implementer 必须同时给出且不同）、需 Owner（发布/运行/预算）、外部阻塞（总账缺失、工作流未安装）、可推进、停止；低风险例外要求显式 `scope=small`；批准必须有引用或非空总账。全部负例真实运行。
- **W06 恢复**：AI Hero / Spec Kit 读取器抽到 `tools/native-progress.mjs`，`status` 行为不变（原测试通过）；自定义总账只检查存在性并输出指针，缺失即 `EXTERNAL_BLOCKED`，不重建；契约显式声明总账不解析。
- **W07 人读视图**：`renderAgentContractText` 从同一契约对象渲染；Web 未修改、未导入任何目标证据。
- **W08 测试与审查**：`npm run verify` 本地 249 passed / 0 failed；`npm run build` 通过。四轮独立审查均 REJECT；第四轮后取消“证据路径豁免”，改为“证据必须在目标外或 Git 忽略路径”，第五轮独立审查 `PASS`。`--issues` 增量首轮发现“缺失导出被静默忽略”，已改为 fail closed（缺失/目录/不可读/重复 ID/超限均退出 2），增量终轮复审 `PASS`。残余非阻塞边界：`assume-unchanged`/`skip-worktree` 可让 `status` 看不到修改，契约是指导而非强制。W08 记为 `REVIEW_PASS`。
- **W09 真实宿主**：Windows 11 上 Node v24.16.0、Claude Code 2.1.296、uvx 0.13.6 可用；在隔离试点中以 pinned 官方安装器真实安装 Spec Kit 1.4.5（`FILES_VERIFIED`，receipt `D:\Temp\AI-Agents\claude\2026-12-07-workbench-pilot\.x-superplay\upstream-receipts\2026-12-07T08-33-41-695Z.json`），安装器明确 `AGENT_LOADED: NOT_RUN`、原生工作流未由安装器调用。随后尝试以 `claude -p "/speckit-specify ..."` 在真实 Claude Code 宿主中原生调用，被宿主 auto-mode 权限分类器拒绝；按规则不绕过，`NATIVE_INVOKED` 与 `WORKFLOW_VERIFIED` 保持 `NOT_RUN/BLOCKED`。WSL 仅能访问 `/mnt/c` 的 Windows Node，没有 Linux 原生 Node ≥20，WSL 宿主保持 `NOT_RUN`（与此前 README 记录一致）。
- **W10 试点**：隔离目录 `D:\Temp\AI-Agents\claude\2026-12-07-workbench-pilot` 实现订单登记与审批纵切片（领域服务、原子 JSON 持久化、真实 HTTP、403 自批/越权、404/409/413、浏览器页面）。最终候选 `da92691`，`node --test` 14/14 通过；证据 `evidence/test-output.txt` 随代码提交，环境证据报告在仓库外（sourceCommit `da92691`、`stale=false`、工作树干净），避免“提交证据即移动 HEAD”的自我过期。首轮试点独立审查 REJECT（跨进程并发声明不成立、桌面截图早于文案修复、金额取整）；已改为跨进程独占锁 + 唯一临时文件 + expected-status CAS，新增真实双进程竞争测试，修正取整与截图并重跑证据。复审结论 `PASS_WITH_CAVEATS`：试点 PAC01–PAC04 通过（60 单双进程竞争 3 轮均无双重成功、输家 409；HTTP 双进程 40/40 一 200 一 409），试点 PAC05 浏览器内点击当时如实 `NOT_RUN`（2026-12-08 复验 PASS，见 §9.13）；非阻塞 caveat 为持有锁的进程崩溃后需人工清理锁文件。2026-12-08 试点 HEAD 推进到 `d54f397`（仅治理总账与证据文件更新，代码仍等同 `da92691`），环境证据报告已重绑到 `d54f397`（`stale=false`、工作树干净）。

工程记录只保留上述索引与结论；原始测试输出、安装回执与试点证据留在试点目录与 PR checks，不复制进本记录。

### 9.8 跨会话恢复实测与试点修正（AC09，2026-12-07）

- **AC09 实测**：派发一个无先前上下文的新 Agent 会话，仅给出一句“恢复当前项目、读取治理总账、从下一获授权任务继续”的短指令与 Workbench 路径。该会话自行读取 `docs/AGENT_ENTRY.md`、总账、证据与源码，运行只读 `plan` / `status` / 试点 `node --test`，正确恢复：原目标与非目标、工作流与真实安装状态、P01–P04 状态、证据身份与过期判断、授权/人类 Gate/停止条件、下一项（独立审查）。未使用完整长提示词，未重建任务体系。结论：`PASS_WITH_CAVEATS`（同一宿主进程内的新上下文会话，不是新 CLI 进程；`claude -p` 嵌套进程被宿主策略拒绝）。
- **该会话发现的真实缺口及修正**（均属试点，未降低任何 AC）：
  1. 请求头身份可伪造 → 改为 `/login` 签发服务端 HMAC 演示令牌，业务请求只接受 Bearer；伪造 `x-user`/`x-role` 返回 401；测试覆盖。
  2. 页面交互未被自动化证明 → 试点总账当时明确 `PAC05 浏览器交互 NOT_RUN`，HTTP 只证明页面可服务；不把 200 当浏览器主路径通过。2026-12-08 已用系统 Edge 无头 CDP 真实驱动复验 PASS（见 §9.13）。
  3. 总账引用了不存在的 `evidence/http-smoke.txt` → 改为实际证据文件。
  4. 证据身份与提交 SHA 的循环问题 → 证据报告在代码候选 HEAD 上重新运行并在 `identities[].sourceCommit` 记录该 SHA；契约从身份链与当前 HEAD 计算 `stale`。最终证据报告移到仓库外的环境证据目录，工作树保持干净，避免“提交证据即移动 HEAD”使自身过期；契约与总账均标注该边界。
- 试点当前：HEAD `da9269175830a5a2b9ba5b8b59fb8a604e7bae5e`，`node --test` 14/14；环境证据报告 `D:\Temp\AI-Agents\claude\2026-12-07-workbench-pilot-evidence\evidence-report.json` 的 `sourceCommit` 与 HEAD 一致、`stale=false`、工作树干净；试点复审 `PASS_WITH_CAVEATS`。
- 边界：以上是隔离试点的工程证据，不代表客户生产验收、UAT 或独立安全审计。

### 9.9 首轮独立审查与修复轮（AC08，2026-12-07）

- **审查对象**：候选 `8f83cd9`（契约与入口的首次实现）。审查方式：无先前上下文的新 Reviewer 会话，读取原批准需求、候选源码与测试、PR 描述，独立运行测试并复核判定规则。
- **结论**：`REJECT`。阻塞项：
  - B1 过期证据可被绕过：省略 `identities` 或让目标工作树保持 dirty 时，旧 SHA 检查不生效。
  - B2 阶段内的 `BLOCKED` / `UNKNOWN` 观察与非必需类型的冲突被忽略，可能把部分失败晋级为完成。
  - B3 省略 `--implementer` 时自批被当作独立审查。
  - B4 省略 `--scope` 时低风险例外把未声明范围当作“有界”。
  - 另有 N 项：批准无引用仍可执行、无进展未映射既有终止态、阶段选择依据不可见、总账存在被误读为已解析进度、发布/预算顺序、契约校验强度不足等。
- **修复**（均属收紧，不降低任何 AC）：
  1. 低风险例外要求 `scope === "small"` 显式给出；`approved` 但无引用且无存在的总账 → `AWAITING_APPROVAL`；预算与无进展检查先于批准路径。
  2. 导入证据必须带 `sourceCommit` 身份链；目标必须是可识别 HEAD 的 Git 仓库；工作树 dirty、旧 SHA、任意 `BLOCKED` / `UNKNOWN` 观察、同阶段 `VERIFIED` 与 `BLOCKED` 冲突均阻断该阶段。
  3. 独立审查要求 `--reviewer` 与 `--implementer` 同时存在且不同；只在最终关闭或 review 阶段均可执行该规则。
  4. 契约新增 `stage.basis`、`nativeTask.ledgerNote`、`gates.stageGate.conflict`，`decision.loopTerminal` 映射既有 `LOOP_TERMINAL_STATES`；`validateAgentContract` 增加 workflow id、canProceed/requiresOwner 与决策类型一致性、证据不可信、交付状态不可推断、消费者验收恒 false 的校验。
  5. 文档同步：`docs/AGENT_ENTRY.md` 与 `docs/CLI_REFERENCE.md` 明确批准可追溯、证据身份/干净工作区、reviewer+implementer 双输入、`--no-progress`、`--traceability` / `--new-product`。
- **验证**：`test/agent-contract.test.mjs` 25 项、`test/agent-plan.test.mjs` 11 项，共 36 项全部通过；`npm run verify` 240 passed / 0 failed；`npm run build` 通过。新增负例覆盖 B1–B4、批准无引用、无进展、dirty 目标、缺失身份链、阶段 basis 与总账指针语义。
- **复审状态**：`PENDING`。复审未通过前，W08/W10 不记为完成，也不合并 PR。
- **仍为 NOT_RUN/BLOCKED**：真实宿主原生工作流调用（宿主策略拒绝，未绕过）、WSL Linux 宿主（无 Linux Node）、试点浏览器交互自动化（HTTP 只证明可服务）。

### 9.9.1 第二轮独立审查与修复（AC08/AC11，2026-12-07）

- **审查对象**：Workbench 候选 `2386c09`；试点候选 `d12d903`。均为新上下文独立 Reviewer 会话。
- **Workbench 第二轮结论**：`REJECT`。B2/B3/B4 与 STOP 映射已确认修复；B1 仅部分修复：
  - `git status` 失败时 `dirty=null` 被当作干净，证据可晋级 `STOP COMPLETE`。
  - 目标设置 `status.showUntrackedFiles=no` 时未跟踪文件被隐藏，脏检查被绕过。
  - 文档要求“原地记录证据”，但目标内未提交证据会触发 `DIRTY_TARGET_EVIDENCE`，形成证据生命周期自锁。
  - 另发现：`gates.stageGate.complete` 与决策不一致、非必需观察沿用 “缺必需证据” 文案、reviewer 身份仅精确比较、空总账被当作可追溯批准、路线外阶段冲突会阻断、文档 flag 漂移、校验冗余。
- **Workbench 修复**：
  1. `targetRepoState` 强制 `-c status.showUntrackedFiles=normal`；`git status` 失败保持 `null`，契约要求 `dirty === false` 才接受证据。
  2. `--evidence` 位于目标内时，仅该证据路径不计为脏；其他未提交改动仍阻断。文档明确证据通常放仓库外或 Git 忽略路径，提交证据会使 `sourceCommit` 过期。
  3. 决策与契约共用同一 `summarizeStageGate`；`gates.stageGate` 与决策一致，阻断观察使用独立 `STAGE_OBSERVATION_BLOCKED`。
  4. reviewer/implementer 比较做 trim + 大小写归一；空总账（`nonEmpty=false`）不再算可追溯批准；冲突只检查路线内阶段。
  5. 清理重复/不可达校验；同步 `AGENT_ENTRY` / `CLI_REFERENCE` 的 flag 与证据规则。
- **试点第一轮结论**：`REJECT`（跨进程并发声明不成立：两个 OS 进程可同时成功，失败方得到 500；桌面截图早于文案修复；`0.001` 取整为 0）。
- **试点修复**：文件仓库改为跨进程独占锁 + 唯一临时文件 + 原子替换重试；`update` 在锁内重读文件并校验 expected status；新增两个独立 OS 进程竞争 10 单的测试（连续 10 轮通过，每单一个赢家、输家 `ALREADY_DECIDED`）；金额先取整再校验；重新生成桌面与 390px 截图；证据报告移到仓库外并以最终 HEAD 绑定。
- **验证**：Workbench 契约测试 42 项（27 纯 + 15 CLI）全部通过；`npm run verify` 246 passed / 0 failed；`npm run build` 通过。试点 `node --test` 14/14，工作树干净；以 `plan --target <pilot> --type saas --task bug --scope small --risk low --requirement approved --requirement-ref PILOT-AC01-AC05 --evidence <外部报告>` 导入得到 `stale=false`，当前阶段 `review`、决策 `NEEDS_EVIDENCE(REVIEW_EVIDENCE_MISSING)`；其他路线（如 feature/spec-kit）会落在不同阶段，属预期。
- **复审状态**：Workbench 第四轮已回收 `REJECT`（见 9.9.3）；试点第二轮 `PASS_WITH_CAVEATS`（最终代码候选 `da92691`，试点 PAC05 浏览器点击当时 `NOT_RUN`，stale-lock 非阻塞 caveat；2026-12-08 复验 PASS，见 §9.13）。W10 记为 `PASS_WITH_CAVEATS`。

### 9.9.2 第三轮独立审查与修复（AC08，2026-12-07）

- **审查对象**：Workbench 候选 `05667a8`。结论 `REJECT`：`dirty=null`、`showUntrackedFiles=no`、B2/B3/B4 与 STOP 映射均确认修复；但证据路径排除逻辑引入两个阻塞缺陷。
- **阻塞缺陷**：
  1. 误放行（false PASS）：`git mv src/module.mjs evidence.json` 的重命名记录被解析为新路径 `evidence.json`，整条记录被当作证据文件排除，候选文件被删除/改名却不阻断。
  2. 误阻断（false BLOCK）：`evidence/` 整个目录未跟踪时，porcelain 折叠为 `?? evidence/`，与证据文件路径不相等，唯一未提交路径仍被拒绝。
- **修复**：
  1. 改用 `git status --porcelain -z`，按 NUL 记录解析；重命名/复制记录同时读取旧路径，任何 R/C 记录都不算“只有证据文件”。
  2. 强制 `--untracked-files=all`，未跟踪目录展开为具体文件；嵌套的证据文件可被正确识别为唯一路径。
  3. 空/纯空白总账不再算可追溯批准（按内容 `trim()` 判断）；纯 API 未提供 `nonEmpty` 时默认不可追溯。
  4. 文档同步为“非空总账”、`-z --untracked-files=all` 与重命名规则。
- **验证**：新增 CLI 负例覆盖重命名误放行、嵌套未跟踪证据、纯空白总账；契约测试 42 项全部通过；`npm run verify` 246 passed / 0 failed；`npm run build` 通过。
- **复审状态**：第四轮已回收 `REJECT`（见 9.9.3）。
- **保留边界**：`.git/info/exclude` 按 Git 语义忽略的文件仍不可见（契约是指导而非强制）；`IN_PROGRESS` 观察不阻断（与文档声明一致）。
- **仍为 NOT_RUN/BLOCKED**：全局 AC05 真实宿主原生工作流调用、WSL Linux 宿主；试点 PAC05 浏览器内点击已在 2026-12-08 复验 PASS（见 §9.13）。

### 9.9.3 第四轮审查与策略调整：取消证据路径豁免（AC08，2026-12-07）

- **审查对象**：Workbench 候选 `8fe1419`。结论 `REJECT`：重命名误放行与嵌套未跟踪误阻断均已修复；但路径豁免仍能误放行——把目标内**已跟踪**的候选文件覆盖为证据报告并从该路径导入时，状态记录 ` M`/`D ` 同样被当作“只有证据文件”，工作树已不等于 HEAD 却返回 `STOP COMPLETE`。
- **判断**：这是“按路径豁免证据文件”这一假设的第三次失败。继续增加状态码白名单仍会在 Git 状态组合上追逐漏洞，因此不再做第三次同假设修补，改为移除豁免、采用严格规则。
- **调整后规则**：证据是输入，不是候选的一部分；必须在目标外，或位于目标内但被 Git 忽略的路径。目标内任何未提交路径（修改、删除、重命名、未跟踪、包括证据文件本身）都使 `target.dirty` 为真并返回 `NEEDS_EVIDENCE/DIRTY_TARGET_EVIDENCE`。文档给出可操作路径（目标外 / `.gitignore`），自锁问题由“把证据移出目标或忽略”解决，而不是由契约猜测哪条未提交路径是证据。
- **实现**：删除 `dirtyExcludingEvidence`；`target.dirty` 直接取 `targetRepoState` 的结果（`--untracked-files=all`，失败为 `null`）。契约层仍要求 `dirty === false`。
- **测试**：目标内未提交证据（根级与嵌套）均阻断；目标内被 Git 忽略的证据可导入；重命名/删除/隐藏未跟踪文件仍阻断；未知 dirty 仍阻断。
- **验证**：契约测试 45 项（28 纯 + 17 CLI）全部通过；`npm run verify` 249 passed / 0 failed；`npm run build` 通过。
- **复审状态**：第五轮 `PASS`（严格放置规则与全部请求行为验证通过；`assume-unchanged`/`skip-worktree`、Git 忽略规则列为已知非阻塞边界）。W08 记为 `REVIEW_PASS`。
- **保留边界**：Git 忽略规则按 Git 语义生效（`.git/info/exclude` 可隐藏文件）；契约是指导而非强制运行时。

### 9.10 最终对账（R01–R08 / AC01–AC12 / W00–W11）

状态口径：`PASS` = 有可核验实现与测试/运行证据；`PASS_WITH_CAVEATS` = 主体成立但存在如实记录的外部边界；`PARTIAL/BLOCKED/NOT_RUN` = 未完成或未验证，不以安装/文档/自述替代。

| 需求 | 状态 | 证据 |
|---|---|---|
| R01 Agent 消费入口 | PASS | `docs/AGENT_ENTRY.md`、`xander plan`；无先前上下文会话按短指令恢复并运行成功 |
| R02 需求审查与路由 | PASS | `unknown/draft/approved` 决策；`composeRoute` + `recommend` 复用；7 场景矩阵测试 |
| R03 结构化契约 | PASS | `AGENT_EXECUTION_CONTRACT v1`、`validateAgentContract`、43 项契约/CLI 测试 |
| R04 原生工作流衔接 | PARTIAL | 安装状态与五层能力分离；Spec Kit `FILES_VERIFIED`；`NATIVE_INVOKED/WORKFLOW_VERIFIED` 被宿主策略拒绝，保持 `NOT_RUN/BLOCKED` |
| R05 下一步决策与阻断 | PASS | `decideNext` 十类决策；负例覆盖批准、证据、冲突、自批、依赖、预算、无进展、发布 |
| R06 原生状态与恢复 | PASS_WITH_CAVEATS | AI Hero / Spec Kit 读取；总账仅指针；缺失即阻断；远程 Issue Tracker 通过本地只读导出（`--issues`，不联网/不读凭证）；跨会话恢复 `PASS_WITH_CAVEATS` |
| R07 人读进度与机器输出一致 | PASS | 同一契约对象渲染文本/JSON；Web 未改、未导入私有证据 |
| R08 独立验收与工程卫生 | PASS_WITH_CAVEATS | 五轮独立审查（终轮 PASS）；验收测试保护；证据身份；残余 Git 标志边界如实记录 |

| 验收 | 状态 | 证据/边界 |
|---|---|---|
| AC01 入口可发现 | PASS | 外部项目按 `AGENT_ENTRY` 运行 `plan`；漂移审计在临时目标实测 |
| AC02 需求审查正确 | PASS | 模糊→澄清；批准需引用或非空总账；draft→待批准 |
| AC03 路由正确 | PASS | 低风险/常规/新项目/存量/安全/企业/AI 七场景与规则一致 |
| AC04 契约有效 | PASS | 结构、版本、阶段、安装状态、决策、无效输入校验；文本/JSON 同源 |
| AC05 真实原生调用 | NOT_RUN/BLOCKED | 宿主权限分类器拒绝嵌套调用，未绕过；WSL 无 Linux Node |
| AC06 原生恢复 | PASS_WITH_CAVEATS | 稳定 ID、原生任务、总账指针、Issue 导出；恢复会话通过；同进程新上下文而非新 CLI 进程 |
| AC07 非法推进识别 | PASS | 无批准、缺证据、旧 SHA、冲突、自批、依赖、预算、无进展等负例实际阻断 |
| AC08 独立审查 | PASS | 五轮新上下文 Reviewer；终轮 PASS；发现均有复现与修复记录 |
| AC09 跨会话恢复 | PASS_WITH_CAVEATS | 短指令恢复原目标/任务/证据/授权；`claude -p` 新进程受限 |
| AC10 Owner 可查看真实进度 | PASS | CLI `plan --json` 与文本同源；原生状态不被覆盖 |
| AC11 真实新项目试点 | PASS_WITH_CAVEATS | 订单审批纵切片 14/14；双进程竞争无双重成功；试点 PAC05 浏览器点击当时 `NOT_RUN`，2026-12-08 真实浏览器复验 PASS；全局 AC05 原生调用仍 BLOCKED；未部署/UAT |
| AC12 架构约束与减法 | PASS | 无第二生命周期/任务状态机/Runtime/新依赖；11/13/17/4 未变；浏览器包未变 |

| 任务 | 状态 |
|---|---|
| W00–W07 | DONE_WRITER |
| W08 测试与独立审查 | REVIEW_PASS（第五轮 + `--issues` 增量终轮） |
| W09 真实宿主 | PARTIAL_BLOCKED（安装完成；原生调用被拒；WSL 无 Linux Node） |
| W10 试点 | PASS_WITH_CAVEATS（14/14；复审 PASS_WITH_CAVEATS；试点 PAC05 点击原 NOT_RUN，2026-12-08 复验 PASS，见 §9.13） |
| W11 文档与交付 | DONE_WRITER（本节与 PR 更新；未合并/未发布/未部署） |

**停止状态**：达到批准目标后停止。`NOT_RUN/BLOCKED` 项：全局 AC05 宿主原生调用、WSL 宿主；试点 PAC05 浏览器点击已在 2026-12-08 复验 PASS（见 §9.13）。不以 CI 或文件安装替代真实回执。剩余为 AC05 外部阻塞与 Owner 决定 PR 合并。

### 9.11 独立覆盖与漂移审计（2026-12-07）

- **审计方式**：无先前上下文的独立子代理读取本记录、源码、测试、PR 与试点证据，并在隔离临时目标实际运行最短入口；不修改仓库文件。
- **漂移结论**：未发现范围漂移。无第二生命周期/任务状态机/Agent Runtime/Provider Registry；`plan` 无写文件、无网络；`package.json` 零依赖；11/13/17/4 与浏览器包未变；单一记录原地更新；产品定位仍为“指导而非授权”。
- **审计发现与处置**：
  1. 候选 `8fe1419` 可复现 false PASS（跟踪文件覆盖为证据报告）→ 已在 `7a92ca2` 通过取消路径豁免关闭；第五轮审查确认。
  2. “第五轮 PASS / W08 REVIEW_PASS”当时只在未提交文档中 → 已随本次提交落盘并重跑 CI，避免未提交声明。
  3. W04 测试计数陈旧（13 CLI）→ 更正为 28 纯 + 17 CLI。
  4. §9.9.1 试点阶段结论缺少命令上下文 → 已补 `--type saas --task bug --scope small --risk low`，并说明其他路线阶段不同。
  5. §9.8 证据身份措辞不精确 → 更正为 `identities[].sourceCommit`，`stale` 由契约计算。
  6. R06 要求的远程 Issue Tracker 缺机制 → 新增 `--issues <export.json>` 只读本地导出（数组或 `{issues:[...]}`），不联网、不读凭证；缺失/目录/不可读/重复 ID/超限均 fail closed（退出 2），最多 500 条 / 2 MiB；`nativeTask.mechanism` 增加 `issue-tracker`；增量终轮复审 `PASS`。
- **审计后状态**：R06 缺口关闭；AC05/WSL/浏览器点击仍为 `NOT_RUN/BLOCKED`；AC08 的 PASS 已提交并可对应 CI。

### 9.12 `--issues` 增量独立审查（2026-12-07）

- **首轮**：`REJECT`。阻塞项：指定的导出缺失/不可读/是目录时被静默忽略，`plan` 返回 `CAN_EXECUTE`，拼写错误会丢掉远程追踪器的依赖阻断。
- **修复**：导出先 `stat` 再读取，缺失/目录/不可读/超过 2 MiB 一律退出 2；重复 ID 报错；id/title 必须是 string/number 并截断 200，`blockedBy` 必须是 string/number 数组并截断 100；文档补充目标相对路径、关闭状态精确匹配、未知阻塞视为未满足、导入证据时导出也应放目标外或忽略路径。
- **终轮**：`PASS`。缺失/目录/重复 ID/超限/非法字段均 fail closed；有效导出仍正确产生 `BLOCKED_DEPENDENCY`；无网络/写/凭证行为；无第二生命周期；浏览器包与依赖未变。
- **保留非阻塞**：`state` 未做类型/空白归一（非字符串会被当作未关闭，属保守方向）；阻塞引用 100 字符上限对超长 ID 会截断；顶层 `tracker/name/title` 仅输出、未做类型与长度校验。以上不影响本轮验收，记录为后续可选加固。

### 9.13 PR #59 定点整改与验收复核（P01–P10，2026-12-08）

基线：`53c285f`，工作树干净，PR #59 OPEN，base 仍为 `docs/evidence-driven-delivery-20261207`（PR #58 未合并，未提前重定向到 `main`）。本轮只改 `src/agent-contract.mjs`、`tools/agent-cli.mjs`、`src/oss-first.mjs`、相关测试与两份入口文档；无新运行时、依赖、任务库、第二生命周期或浏览器包变化。编号：整改项 P01–P10（全局）；试点内部验收 PAC01–PAC05；试点任务 PT01–PT04。

#### 9.13.1 修复前复现（真实 CLI）

| 项 | 输入 | 修复前实际 | 结论 |
|---|---|---|---|
| P01 | 已有 `.specify`+`specs` 的 Spec Kit 项目，`--task feature`，无 `--workflow` | `workflow=ai-hero`、`override=false`（静默切换） | 问题成立 |
| P02 | issue 导出 T01 可执行，T02→T01、T03→T02 | `BLOCKED_DEPENDENCY`（全局死锁），尽管 `next=T01` | 问题成立 |
| P03 | 全部 bug 路线阶段证据 + 1 个 pending issue + 独立 reviewer | `STOP(COMPLETE)`，pending=1 | 问题成立 |
| P04 | 仅 implementation/test 证据，verification 无任何证据 | `NEEDS_EVIDENCE(STAGE_EVIDENCE_MISSING)`，阶段 gate `NOT_RUN` | 问题成立 |

#### 9.13.2 整改

- **P01**：`tools/agent-cli.mjs` 从 `.specify`/`specs`/`.scratch`/`skills-lock.json` 探测既有主工作流；无显式 `--workflow` 时 `recommend(..., recovered:true)` 恢复并记录 `recovered/existingWorkflow`；两种 footprint 同时存在且无显式选择时退出 2；显式 `--workflow` 接受并记 `conflictWithExisting`。`src/oss-first.mjs` 增加 recovered 分支。
- **P02**：`executablePending()` 按机制计数——AI Hero 的 `pending` 含 blocked，按 `pending-blocked`；issue-tracker/Spec Kit 的 `pending` 已排除 blocked。仅当无可执行任务且仍有阻塞才 `BLOCKED_DEPENDENCY`；否则记 `DOWNSTREAM_BLOCKED` 并继续。
- **P03**：最终关闭前检查原生任务处置；路线证据齐全但原生任务未关闭 → `CAN_EXECUTE(NATIVE_TASKS_PENDING)`；自定义治理总账 → `OWNER_DECISION(LEDGER_UNVERIFIED)`。
- **P04**：无任何证据的阶段视为未开始 → `CAN_EXECUTE(STAGE_NOT_STARTED)`；已有证据但缺失/阻断/未知 → 仍 `NEEDS_EVIDENCE`；评审/发布未开始时分别 `NEEDS_INDEPENDENT_REVIEW`/`OWNER_DECISION`。完成 Gate 未降低。
- **P05**：`stage.nativeEntry` 输出当前阶段原生命令、宿主适用性、安装状态、必要输入、预期工件与 `invocation: NOT_RUN`；direct/specialist 无原生命令；Spec Kit `planning` 映射 `/speckit-tasks`。

#### 9.13.3 核心回归 A–F

| 场景 | 结果 | 证据 |
|---|---|---|
| A 已有 Spec Kit 项目新会话不切换 | PASS | 真实 CLI + 真实 pilot（`recovered`、`INTEGRATION_PRESENT`）；`test/agent-plan.test.mjs` |
| B T01 可执行、T02/T03 阻塞 | PASS | `CAN_EXECUTE`+`DOWNSTREAM_BLOCKED`；全阻塞 → `BLOCKED_DEPENDENCY`；真实 `.scratch` 语义集成测试 |
| C pending 原生任务阻止整体 COMPLETE | PASS | `NATIVE_TASKS_PENDING`；ledger → `LEDGER_UNVERIFIED` |
| D 下一阶段可实际开始 | PASS | `STAGE_NOT_STARTED` + `CAN_EXECUTE`，`stageGate.complete=false` |
| E 契约提供并定位原生入口 | PASS | `stage.nativeEntry`（spec-kit 按 v1.4.5 映射：specification→`/speckit-specify`、architecture→`/speckit-plan`、planning→`/speckit-tasks`、implementation→`/speckit-implement`、verification→`/speckit-converge`；`analyze` 在 sequence 中先于 `implement`；`invocation=NOT_RUN`） |
| F 新会话恢复 | PASS | 无上下文会话仅凭短指令恢复 pilot 的目标/工作流/任务/证据/授权/下一步 |

#### 9.13.4 P01–P10 状态

| 项 | 状态 | 证据 / 边界 |
|---|---|---|
| P01 | PASS | 恢复 + 冲突 + 显式选择；A 场景 |
| P02 | PASS | `executablePending`；全阻塞/混合真实语义测试 |
| P03 | PASS | `NATIVE_TASKS_PENDING` / `LEDGER_UNVERIFIED`；2026-12-08 补齐“总账 + 原生全完成”组合场景（见 §9.13.7） |
| P04 | PASS | `STAGE_NOT_STARTED`；完成 Gate 不降 |
| P05 | PASS | `stage.nativeEntry` + 校验 `invocation=NOT_RUN` |
| P06 | **BLOCKED** | 全局 AC05：两次独立宿主尝试均未成功——一次被宿主权限分类器拒绝，一次嵌套 `/speckit-specify` 超时（EXIT=124）未产出工件；WSL 不可用（`0x8007274c`）、无 Linux Node。2026-12-08 在原试点执行 Spec Kit 原生脚本并产出 `specs/001-order-approval/*` 工件（`DOC_FOLLOWED`），但无宿主 `/speckit-*` 会话回执；AC05 保持 `NOT_RUN/BLOCKED`（见 §9.13.7） |
| P07 | PASS | 试点 PAC05：系统 Edge 无头 CDP 真实登录 → 登记 → 自助审批 403 → 审批人批准 `APPROVED`；桌面 1280×900 与 390px 均无横向溢出 |
| P08 | PASS | 无先前上下文会话用短指令恢复 pilot 状态 |
| P09 | **PASS** | 首轮 `cde927f` REJECT（F1/F2）；`4f7d2be` 修复后独立复审 PASS（含回归与 verify/build） |
| P10 | PASS | §9.5 已纠正“当前阻塞：无”；试点 AC 改为 PAC 编号；R/AC/W 差量见 9.13.5 |

#### 9.13.5 R / AC / W 差量

- **R02**：恢复既有批准工作流、禁止静默切换；显式覆盖记 `conflictWithExisting`（PASS）。
- **R03/R04**：当前阶段结构化原生入口、必要输入、预期工件、宿主适用性与调用状态；命令表为导航映射，不新增第二 Skill 注册体系（本轮 nativeEntry 增强 PASS；R03 PASS；**R04 总体仍 `PARTIAL`**，因真实原生调用被 AC05 阻塞，见 §9.10）。
- **R05**：依赖推进、未开始阶段、最终关闭与总账边界（PASS）。
- **R06**：试点原生记录原地更新并重绑证据（**`PASS_WITH_CAVEATS`**，与 §9.10 一致）；全局 AC05 仍 BLOCKED。
- **R07**：人读文本新增原生入口行，与机器契约同源（PASS）。
- **AC03/AC04/AC06/AC10/AC11** 增强并有本轮证据；**AC05** 仍 `NOT_RUN/BLOCKED`；**AC08** 本轮独立复审 PASS。
- **W08** 复审 PASS；**W09** `PARTIAL_BLOCKED`（AC05）；**W10** `PASS_WITH_CAVEATS`（PAC05 复验 PASS）。

#### 9.13.6 验证、候选与剩余阻塞

- `npm run verify`：259 passed / 0 failed；`npm run build` 通过；`check` / `scan` / `security` 通过。
- 代码候选 `4f7d2be1b6c42c2d8703c0a81722f9b3fbecf37d`；PR #59 `verify` SUCCESS（run 47876150459）。
- 独立复审：`cde927f` REJECT（F1 AI Hero 可执行计数、F2 双 footprint 显式选择）→ `4f7d2be` 修复 → 独立 Reviewer 复现两处触发并确认修复，`PASS`。非阻塞 caveat：AI Hero 全阻塞时 `nativeTask.next` 仍输出“all tickets complete”（**已在本轮 §9.13.7 修复**）；`executablePending` 假设 blocked ⊆ pending（真实 producer 成立）；双 footprint + 显式 `--workflow` 时 `existingWorkflow=null`。
- 试点（首轮快照，第二轮见 §9.13.7）：HEAD `d54f397`（仅治理总账与证据文件更新，代码等同 `da92691`），`node --test` 14/14，外部证据报告 `stale=false`、工作树干净；浏览器复验截图在 `2026-12-07-p01-p10-repro/p07-shots`。
- 剩余阻塞：全局 **AC05** 真实原生调用（宿主/WSL 环境）、WSL 宿主；试点 stale-lock 非阻塞 caveat；`assume-unchanged`/`skip-worktree` 边界。不以 CI 或安装文件替代真实回执。
- 停止：达到原验收条件后结束本轮；不合并、不发布、不部署，等待 Owner 对 PR #59 的具体批准。

### 9.13.7 第二轮整改：任务源一致性、总账组合与 Spec Kit 映射（2026-12-08）

基线：`1135031`，工作树干净；PR #59 OPEN，base 仍为 `docs/evidence-driven-delivery-20261207`。本轮只改 `src/agent-contract.mjs`、`tools/agent-cli.mjs`、`tools/native-progress.mjs`、相关测试与本节；无新运行时、依赖、任务库、第二生命周期或浏览器包变化。

#### 复现（真实 CLI，修复前）

| 项 | 输入 | 修复前实际 | 结论 |
|---|---|---|---|
| P03 组合 | 治理总账存在 + spec-kit 任务全部完成 + bug 路线证据齐全 + 独立 reviewer | `STOP COMPLETE`（`ALL_ROUTE_STAGES_VERIFIED`），忽略总账 | 问题成立 |
| P01/P02 任务源 | 双 footprint，显式 `--workflow spec-kit`；spec-kit 1 pending、AI Hero 1 可执行 + 1 阻塞 | `mechanism=ai-hero`，`totals={pending:3,blocked:1}`，`next` 指向 AI Hero，产生 `DOWNSTREAM_BLOCKED` | 问题成立 |
| AI Hero 文案 | 仅 1 个 blocked issue | 决策 `BLOCKED_DEPENDENCY`，但 `nativeTask.next.title="all tickets complete…"` | 问题成立 |

#### 整改

- **P03 组合**：`normNative` 独立记录 `ledgerPresent`（不再因存在原生工作流而丢弃总账）；最终关闭顺序改为“先继续未关闭原生任务（`NATIVE_TASKS_PENDING`），否则**存在总账时**即 `OWNER_DECISION(LEDGER_UNVERIFIED)`”，存在总账时不得自动 `COMPLETE`。路线不含 review 阶段且无总账时仍可 `STOP COMPLETE`（基线边界，见 §9.13.7 末）。
- **P01/P02 任务源**：`tools/agent-cli.mjs` 在选定唯一主工作流后，只保留该工作流的原生任务（显式 `--issues` 导出仍保留），其余历史 footprint 记入 `nativeTask.ignored`，不再进入 `totals`、依赖与 `next`。不新增状态系统。
- **AI Hero 文案**：全阻塞时 `next.title` 改为“all remaining tickets are blocked by unmet dependencies”；人读文本新增原生任务行，AI Hero 的 pending 显示为“待办 N（其中阻塞 B）”，与 `BLOCKED_DEPENDENCY` 一致。
- **Spec Kit 顺序**：按已安装 1.4.5 skills 与 `docs/CLI_REFERENCE.md` 核对——`/speckit-analyze` 必须在 `tasks.md` 之后、`/speckit-implement` 之前；`/speckit-converge` 在实现之后。修正 `verification → /speckit-converge`、`review → null`；新增 `stage.nativeEntry.sequence`（specify→plan→tasks→analyze→implement→converge）与校验不变量（analyze 先于 implement；畸形 sequence 返回错误而非抛异常）。

#### 回归

| 场景 | 结果 |
|---|---|
| P03 组合（总账 + 原生全完成 + 路线证据齐全） | `OWNER_DECISION` / `LEDGER_UNVERIFIED`；原生 pending 时仍 `NATIVE_TASKS_PENDING` |
| P01/P02 双 footprint + 显式 spec-kit | `mechanism=spec-kit`、`totals={done:0,pending:1,blocked:0}`、`next.title=T001 spec-kit pending`、`ignored=["ai-hero"]`、无 `DOWNSTREAM_BLOCKED` |
| 显式 direct 覆盖双 footprint | `mechanism=none`、`ignored=["ai-hero","spec-kit"]` |
| AI Hero 全阻塞 | `BLOCKED_DEPENDENCY`；JSON 与文本均为“blocked”，文本显示“其中阻塞 1” |
| 畸形 `sequence` | `validateAgentContract` 返回错误，不抛异常 |

#### AC05 与试点（如实）

- 宿主 Windows Claude Code 2.1.296、Node 24.16.0、PowerShell 7.7.0、已安装 Spec Kit 1.4.5（pin `6ba8bee…`）。
- 在原试点（保留原任务 P01–P04）按上游顺序执行了 Spec Kit 原生脚本并产出真实工件 `specs/001-order-approval/*`（spec/plan/research/data-model/quickstart/contracts/tasks），analyze 无 CRITICAL/HIGH/MEDIUM 不一致，converge 无未构建项，`node --test` 14/14（试点提交 `f132240`）。
- **能力层级为 `DOC_FOLLOWED`，不是 `NATIVE_INVOKED`**：未在宿主以 `/speckit-*` 技能调用，未产生会话回执。按项目自身证据模型，脚本 + 人工按 SKILL.md 执行不等于原生调用。因此 **全局 AC05 仍 `NOT_RUN/BLOCKED`**；试点端到端链到 implementation/verification 有真实工件与测试，但独立 review Gate 未对 `f132240` 留证，链未闭合。不得宣称 AC05 通过或完整验收。
- **Owner 最小操作**：在交互式 Claude Code 窗口打开试点 `f132240`，依次运行 `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement` → `/speckit-converge`，保存会话回执（`claude -p --output-format stream-json --verbose` 或录屏），再按新 HEAD 重新导入证据。完成前 AC05 保持 `BLOCKED`。

#### 独立审查（2026-12-08）

- 新上下文独立 Reviewer 双维度复核候选 `ce4ebfc`（修复后 `7756b25`）：`PASS_WITH_CAVEATS`。确认三处缺陷已修复、测试未被弱化、`verify` 265/265、`build` 通过；Spec Kit 映射与已安装 v1.4.5 一致。
- 确认阻塞项：**AC05 仍未被证明**（无宿主 `/speckit-*` 回执；工件为事后重建），试点链 review Gate 未闭合。Low/Info：畸形 sequence 抛异常（已修 `7756b25`）、pending/blocked 双计数（已修为“其中阻塞”）、`sequence` 注释措辞（已精确化）、最终 SHA 未推送（推送后由 CI 覆盖）。旧 §9 与 PR 回执未更新（本节与 PR 回执现补齐）。
- 非阻塞（基线既有）：路线本身不含 review 阶段时，原生任务全部完成仍可 `STOP COMPLETE`；本契约只在路线包含 review 时要求独立评审。属既有边界，本轮未改。

#### 状态差量

- P03：PASS（组合场景补齐）；P01/P02：PASS（任务源一致性）；AI Hero 文案：PASS。
- 阶段 5（nativeEntry 映射/顺序）：PASS（映射修正并有校验）；真实调用仍属 AC05 → BLOCKED。
- AC05：**NOT_RUN/BLOCKED**（未变）；W09：`PARTIAL_BLOCKED`（未变）；R04：PARTIAL（未变）。
- 验证：`npm run verify` 265/265；`npm run build` 通过；最终 SHA 与 CI 以 PR #59 最新提交为准。

## 9.14 最终真实使用验收（T01–T05，2026-12-08）

基线：PR #58 head `b2dd61f405712d764e83003a22f50470f952e3f9`（verify run 47768579458 SUCCESS）；PR #59 head `20b14dd5bf9bb3905592d017eaffe14579a85c64`（verify run 47912416080 SUCCESS）；试点 HEAD `f132240`、工作树干净、`node --test` 14/14。本节只更新未完成项与必要证据，不重做已充分验收的 P01–P10。

### 9.14.1 T01 · AC05 真实宿主原生调用（仍 BLOCKED，未伪造）

- 预检属实：试点有 9 个项目级 `.claude/skills/speckit-*`（SPECIFY/PLAN/TASKS/ANALYZE/IMPLEMENT/CONVERGE/CLARIFY/CHECKLIST/CONSTITUTION）、`.specify/integration.json` v1.4.5、`feature.json → specs/001-order-approval`、总账 APPROVED。
- 宿主事实：Windows Claude Code 2.1.296；`CLAUDE_CODE_SIMPLE` 未设置；user-level `~/.claude/skills` 与共享 store 均无 speckit；项目级 Skill 只随会话项目发现，当前会话根在 Workbench，无法加载试点 Skill。本会话 auto-mode 安全分类器对非只读 shell 亦会拦截（本轮一次 env 检查即被拦），与历史 AC05 阻塞同源。
- 历史证据边界：`AGENT_SKILL_LOAD.md` §7 记录 `--permission-mode auto` 被宿主拒绝、manual 模式脚本执行被拒；§3 仅在隔离夹具取得 `/to-spec`、`/to-tickets`、`/speckit-constitution` 的 `tool_use Skill` 回执，未达 `WORKFLOW_VERIFIED`。
- 按指令不重试已受阻的嵌套 `claude -p`、不绕过宿主策略、不强制修 WSL。**AC05 保持 NOT_RUN/BLOCKED；W09 `PARTIAL_BLOCKED`；R04 PARTIAL。**
- Owner 最小操作：在交互式 Claude Code 中以试点为工作目录打开 `f132240`，确认 `CLAUDE_CODE_SIMPLE` 未设置，依次运行 `/speckit-specify → /speckit-plan → /speckit-tasks → /speckit-analyze → /speckit-implement → /speckit-converge`，保存 stream-json 或录屏回执，再以新 HEAD 重新导入证据。

### 9.14.2 T02 · 需求审查与机器可读入口（已修复并验证）

- 复现（真实 CLI）：`--requirement unknown|draft` 时 `stage=null`、`decision.currentStageId=null`，`stage.nativeEntry` 为空——模糊需求找不到澄清入口，需 Owner 手告 Skill。问题成立。
- 最小修复（仅 `src/agent-contract.mjs` + 测试 + 两处入口文档；无新状态机/注册表/任务库/运行时）：
  - `NEEDS_CLARIFICATION`/`AWAITING_APPROVAL` 现携带真实阶段（优先 `specification`，缺省取路线首阶段）与 `stageBasis`（`REQUIREMENT_CLARIFICATION` / `REQUIREMENT_APPROVAL`）。
  - 澄清时给出该主工作流的原生入口：spec-kit `/speckit-clarify`（`sequence=[/speckit-specify, /speckit-clarify]`）、ai-hero `/grill-with-docs`、direct/specialist 为 `null`；`AWAITING_APPROVAL` 不给命令与序列，等待 Owner。
  - 复用既有契约字段与上游定义，未新增 Skill 注册体系。
- 验证（真实 CLI 与场景）：pilot unknown → `NEEDS_CLARIFICATION` / `specification` / `/speckit-clarify`；ai-hero → `/grill-with-docs`；direct → `null`；draft → `AWAITING_APPROVAL` 无命令；approved → 恢复（`implementation` / `/speckit-implement`），不重复 Grill Me；缺上游 Skill（空目标 + 显式 spec-kit）→ `EXTERNAL_BLOCKED` + 安装命令。人读文本与机器契约同源显示澄清入口。
- 无先在上下文会话按最短指令恢复：自行发现 `AGENT_ENTRY.md`、读总账、运行 `plan/status`，恢复目标/非目标、`spec-kit`（recovered）、19/19 原生任务、证据身份 `f132240`（stale=false）、当前阶段与 `/speckit-implement`；契约自行给出 Skill，无需 Owner 指定；并如实报告无法在 Workbench 会话内原生调用。
- 回归：`node --test test/agent-contract.test.mjs test/agent-plan.test.mjs` 64 passed；`npm run verify` 268 passed / 0 failed；`npm run build` 通过。
- 状态：R02/R03 维持 PASS；R04 仍 PARTIAL（AC05）；AC02/AC04/AC10 增强并有本轮证据。

### 9.14.3 T03 · AC11 端到端证据闭环（PASS_WITH_CAVEATS）

- 试点 `f132240`：`node --test` 14/14；`git archive HEAD | sha256sum` = `4bda0da9…c429`，与外部证据报告 identity 一致；契约导入后 `stale=false`，实现/验证/架构三阶段 VERIFIED，决策推进到 `review`，仅缺 review 阶段证据。
- 独立 Reviewer（无先在上下文）复核 `f132240`：`PASS_WITH_CAVEATS`。AC01–AC04 独立复现 PASS（金额校验与稳定 ID、角色 403、自批 403、伪造头 401、两 OS 进程 60×3 竞争 0 双成功且输家 `ALREADY_DECIDED`、跨进程重启持久化）；AC05 页面代码（`public/index.html`）支持登录/登记/列表/审批主路径，但审查方未重跑浏览器（图像工具受限）。
- 非阻塞发现（如实保留，不修改试点以保历史证据与身份绑定）：浮点取整边界（`1.005→1.00`）；伪造头覆盖仅在 `POST /orders` 不在 `/approve`（行为正确、覆盖缺口）；committed “restart” 测试为单进程重载（真实跨进程持久化由审查方探针证明）；`tasks.md` T010 表述夸大（`test/orders.test.mjs` 无 HTTP 伪造头）；`withLock` 对异步回调有潜在早释放（当前调用皆同步）。
- 未闭合：原生 `/speckit-*` 调用（AC05）仍 BLOCKED；交付仅 `LOCAL_TESTED`（未部署/UAT）；审查方未重跑浏览器。**AC11 保持 PASS_WITH_CAVEATS，不宣称完整验收。**

### 9.14.4 T04 · D19/H08 与 D20/H09

- D19/H08 独立验收（无先在上下文 Reviewer，目标 PR #58 `b2dd61f`）：均 `PASS_WITH_CAVEATS`。CI run 47768579458 success；两轮研究 §5–§8 保留；delivery/maturity/handoff/enterprise/CLI/ledger 衔接与代码一致；卫生规则保持风险驱动；H08 spot-check（`main...0baaff3` 10 文件、`0baaff3...a179421` 5 文件、112 blobs/52 Markdown）通过。遗留：D19 复选框与 PR #58 回执（本轮已更新复选框，并在 PR #58 留独立审查回执）。
- **D20/H09 保持 NOT_RUN**：本轮无真实客户服务项目访问授权、无可比治理/效率基线；不编造效率比例，也不以文件安装或静态检查冒充真实治理。

### 9.14.5 T05 · 最终对账与候选

- R01–R08 / AC01–AC12 / W00–W11：仅受 T02 影响的 R02/R03（PASS）、R04（PARTIAL）、AC02/AC04/AC10（PASS）有增强证据；其余维持 §9.10。P01–P10 不变（P06/AC05 仍 BLOCKED）。
- 最终候选：本节提交后的 PR #59 head；本地 `npm run verify` 268/268、`npm run build` 通过；最终 SHA 与 CI 以 PR #59 最新 commit 的 check 为准（不在本记录自引用）。
- 独立复核：本轮 T02 代码改动由无先在上下文 Reviewer 对最终候选复核，结论记录在 PR #59 回执；不以作者自述替代。
- 停止：AC05 外部阻塞与非阻塞遗留保留；不发布、不部署。Owner 后续决定见 §9.15（2026-12-08 有条件合并）。

### 9.15 最终合并收口（Owner 授权，2026-12-08）

- **授权范围**：Owner 批准有条件合并 PR #58 与 PR #59，接受 AC05 未完成、AC11 部分验证、D20/H09 尚未实测。仅限这两个已审查 PR 的合并，不代表全部原始验收通过，不授权正式发布、生产部署或新增功能开发。
- **合并前核对**：PR #58 head `b2dd61f` 与 PR #59 head `5fae8fb` 与已审查候选一致；候选 CI 分别为 run 47768579458 / 47969056890，`verify` 均 SUCCESS；独立审查回执分别为 D19/H08 `PASS_WITH_CAVEATS` 与本 PR 最终候选 `PASS_WITH_CAVEATS`。
- **合并执行**：PR #58 以 merge commit 合入 `main`（`8ecebc3`）；PR #59 在重定向到 `main` 后重新验证并合并，保留全部已审查提交，不 squash、不重写。最终 `main` SHA 与 CI 记录在合并回执与 PR 状态中。
- **保留限制（不变）**：全局 **AC05 真实原生调用 = `NOT_RUN/BLOCKED`**；**AC11 = `PASS_WITH_CAVEATS`**；**D20/H09 = `NOT_RUN`**；W09 `PARTIAL_BLOCKED`；R04 `PARTIAL`。取得对应真实证据前不得升级。
- **后续验证**：上述项在真实项目开发过程中验证；仅当实际使用发现阻碍核心交付的可复现问题时，做最小必要修复。
- **冻结**：Workbench 功能开发停止；不开启新的全景审计或整改循环；不自动发布新版本、不部署生产。

### 9.16 交付后仓库卫生与工程资产收口（G01–G12，2026-12-08）

基线 `main` = `94cbff502aea673a67a62a2fda1a37cd040e4f8a`（§9.15 合并后，功能冻结）；G01 合并 #57 后 `main` 前进到 `37d0c1ea755aa9c328b87106947c6073bc842bdc`。本小节只做交付后卫生与治理，不重开 R01–R08 / W00–W11 / P01–P10，不新增功能。状态以本轮实测为准，`DONE` 需有命令/链接证据；文档完成、盘点完成都不等于清理完成。

| 项 | 状态 | 实测证据 / 变更 | 剩余或阻塞 |
|---|---|---|---|
| G01 PR 治理 | `DONE` | 开放 PR 仅 #57（Dependabot setup-node 7.1.0→7.2.0，head `9c39c85`，`verify` SUCCESS run 47562068492，`MERGEABLE`/`CLEAN`；diff 仅 `ci.yml`+`pages.yml`，SHA `8fccf15`(# v7.2.0)，上游 v7.2.0 为真实 release 2026-12-02 非预发布）。**Owner 批准后已合并**：2026-12-08T07:03Z squash 为 `37d0c1ea755aa9c328b87106947c6073bc842bdc`，Dependabot 分支自动删除；`main` 由 `94cbff5` 前进到 `37d0c1e`。#58/#59 已按 §9.15 合并收口，未重开。 | 无（已合并） |
| G02 Issue 对账 | `DONE`（保持 OPEN） | 唯一开放 Issue #3。原始验收项（微信小程序真机、权限/弱网负例、SaaS 多租户隔离、迁移/备份/回滚、UAT、两项目复盘、精确 SHA/命令/证据）**均未以真实客户或生产证据满足**：现有仅为订单审批本地试点（`LOCAL_TESTED` 14/14，未部署/UAT）与私有 SaaS 只读核查。历史 `xeng` 为 v0.7.0 前入口，等价 `xander`。**本轮已实际回写 Issue #3**（评论 [issuecomment-7509886374](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/issues/3#issuecomment-7509886374)，2026-12-08）：记录 PR #58/#59 能力、最新 `AGENT_ENTRY`+`plan` 入口、订单审批试点证据边界、原始剩余验收项与恢复条件；未暴露私有项目数据。 | #3 保持 OPEN，剩余项见 Issue；不关闭、不新增重复 Issue |
| G03 远程分支 | `DONE` | 远程 head 现为 `main`(`37d0c1e`) 与本 PR `docs/post-delivery-hygiene-20261208`；`delete_branch_on_merge=true`（#57 合并后 Dependabot 分支已自动删除）。已执行 `git remote prune origin`（清除 `origin/feat/agent-consumable-workbench`、`origin/docs/evidence-driven-delivery-20261207` 两个陈旧跟踪引用）与 `git branch -d feat/agent-consumable-workbench`（已合并，safe）。保护不变：required `verify`、`enforce_admins=true`、禁 force-push/删除、required approvals 0。 | 无（本 PR 分支合并后自动删除） |
| G04 README | `DONE`（待合并） | 重构为 13 节信息架构，修正 A–H：稳定 v0.7.1 与未发版 main 分离（`xander plan` 仅 main）；AGENT_ENTRY+`plan` 提为外部 Agent 首选入口；`approved` 示例强制 `--requirement-ref`；Spec Kit 补 `/speckit-analyze`；架构补 `src/agent-contract.mjs`/`tools/agent-cli.mjs`/`tools/native-progress.mjs`；本地计数更正 268；AC05/AC11/D20-H09 如实标注。终审残余修正：§2 不再硬编码“最新 main=SHA”，改为 main 提交链接 + 核查基线 `94cbff5`；§6 日常入口统一为 `AGENT_ENTRY`+`plan`，`recommend` 降为独立选型、不覆盖已批准工作流恢复；§7 企业示例拆分为“新任务选型 / 原生任务恢复”；§12 三分“稳定 Release / 未发版 main / Pages 静态发布”。43 条本地链接全部可解析。 | 随本分支 PR 合并 |
| G05 文档一致性 | `DONE`（待合并） | 修正 `CONTRIBUTING.md` 陈旧计数（202→268，指向 CI）。按独立审计补齐“`plan` 属 v0.7.1 之后”的边界：`docs/CLI_REFERENCE.md` 与 `docs/AGENT_ENTRY.md` 状态头标注需最新 main；`docs/ARCHITECTURE.md` 新增 `src/agent-contract.mjs`/`tools/agent-cli.mjs`/`tools/native-progress.mjs` 层与 `plan` 命令；`CLAUDE.md` 补 `scan` 与 `plan`。README WSL2 句改为与 `AGENT_SKILL_LOAD.md` §8 一致（nvm 有 Linux Node 24，阻塞为 WSL 服务超时）。`AGENT_SKILL_LOAD.md`/`CONTRACT_ALIGNMENT.md`/`MIGRATION.md`/`ROADMAP.md` 的 `xeng` 属带历史标注的回执，保留不重写。 | 随本分支 PR 合并 |
| G06 文件与目录卫生 | `DONE`（无删除） | 跟踪 118 文件；`git clean -nd` 为空（无未跟踪）；`dist/`、`.claude/` 已 gitignore，未提交构建产物。独立审计发现：`docs/AGENT_SKILL_LOAD.md` 作为历史回执含本机绝对路径（`D:\Temp\…`、`C:\Users\Administrator`）与低价值死导出（`CHANGE_CLASS_IDS`/`OSS_AGENT_IDS` 无消费者）。按“不改写历史回执、功能冻结期不做非必要代码改动”，**HOLD** 记录，不在本轮重写。 | 无删除；本地路径/死导出为已知残留，留待 Owner 决定 |
| G07 版本/发布 | `DONE`（不建议擅自动版本） | Tag v0.6.0→`94f9997`、v0.6.1→`f87e96a`、v0.7.0→`38855e7`、v0.7.1→`3b17836`；Releases 四条对应；`package.json` 与 `catalog.RUNTIME.version`=0.7.1；main(`37d0c1e`) 相对 v0.7.1 有 69 个未发版提交（`94cbff5` 时为 68，`xander plan`/契约/加固），且 `xander version` 在 tag 与 main 同为 `0.7.1`——**应区分为“稳定标签 0.7.1”与“main=0.7.1+未发版增量”**。npm 仍 `private`。 | 下一版本建议：Owner 决定后 bump+tag（例如 0.7.2）；本轮不发布、不改版本号 |
| G08 CI/供应链 | `DONE` | 全部 `uses:` 固定完整 SHA；`permissions` 最小（顶层 `contents: read`，Pages deploy 额外 `pages: write`/`id-token: write`）；Dependabot weekly `github-actions`；CI `check→scan→security→test→build`+站点 smoke 且断言 `tools/check.mjs` 不被提供；Pages 白名单 20 个文件，无源码/密钥/私有路径。 | #57 见 G01；未改安全策略 |
| G09 本地资产盘点 | `DONE` | 主工作树在分支 `docs/post-delivery-hygiene-20261208` 上干净（`main` 现为 `37d0c1e`）；无 stash、无额外注册 worktree；`npm link` 全局 `xander` 与 `.claude` node_modules 均指向本仓工作树；`xander version`=0.7.1。`D:\Temp\AI-Agents\claude\2026-12-07-workbench-pilot`（870K，真实试点）与 `…-pilot-evidence`（34M，AC05/AC11 证据）**保护**。其余 `2026-12-0x-*`/`pilot-review-*`/`review-*`/`xander-0.7.1` 等含唯一审查/浏览器/并发证据，属 **KEEP/HOLD**。旧 Oct–Nov `workbench-*` 残余核查见 G10。 | 见 G10 |
| G10 资产分类与清理 | `DONE`（已执行低风险项） | 分类：KEEP=pilot+证据+reviewer 探针+唯一日志（Owner 决定 **保留全部**）；REGENERABLE=无（`dist/` 472K 可重建但不值得删）；MERGED_DISPOSABLE=本地分支 `feat/agent-consumable-workbench` + 2 个陈旧远程跟踪引用（**已清理**）；DUPLICATE=未发现确认重复；ARCHIVE/HOLD=旧 Oct–Nov `workbench-*` 目录（未动）。**旧 Oct–Nov `workbench-*` 残余核查（8 个目录，共约 625M）**：`workbench-visual-inspection-20261031` 544M（其中 4 个 chrome profile 共 529M + shots/report ~15M）、`workbench-pages-20261031` 35M 与 `workbench-ui-20261031` 26M（各含 ~24M/24M 浏览器 profile 与截图，截图像素仅 mobile-01 相同、其余不同，非确认重复）、`2026-11-01-workbench-visual` 8.4M、`workbench-visual` 6.7M、`workbench-redesign-20261201` 3.4M、`workbench-playbook-check-20261031` 1.2M、`workbench-audit` 43K。仓库内无活跃引用；有独有历史截图/报告；大头为**浏览器 profile（政策保护类别，再生但删除需显式授权）**。`D:` 可用 141G，释放占比 <0.5%，不构成值得的空间收益 → **全部保留，不提供删除清单**。实测：清理前后 `D:` 可用空间均 **141G**（未变化）；清理项为 Git 元数据，不释放可测空间。 | 无（临时证据全部保留；旧 workbench-* 保留并记录理由） |
| G11 CLI 与环境 | `DONE` | Node 24.16 / npm 11.13；全局 `xander` 指向本仓（含 `plan`）。隔离空目标：`--requirement unknown`→`NEEDS_CLARIFICATION`；`approved --requirement-ref SPEC-001`→`EXTERNAL_BLOCKED`（ai-hero 未装，符合预期）。`npm run verify` 268/268、`npm run build` 通过。 | 嵌套宿主原生调用（AC05）仍 `BLOCKED`，按 §9.14.1 不重试 |
| G12 独立复核与停止 | `DONE`（独立 Reviewer `PASS_WITH_CAVEATS`） | 先有独立审计工作流（6 维度 + 20 项对抗复核，只读）复核 README/文档/版本/CI/Issue 事实，据此修正 README 第二条 `plan` 示例并同步 CLI_REFERENCE/AGENT_ENTRY/ARCHITECTURE/CLAUDE。终审由**新开独立上下文 Reviewer**（非实现者）对 PR #60 最终 diff（head `1c06305`，base `main`=`37d0c1e`）做限定范围只读复核，结论 **PASS_WITH_CAVEATS**：确认 v0.7.1 tag `3b17836` 无 `plan`/`agent-contract`、main 有；`plan` 全部示例 flag 均存在；`recommend` 为独立选型、`recovered` 恢复不覆盖；§7 企业二分、§12 三分、§11 AC05/AC11/D20-H09 状态、Issue #3 评论（无私有数据、保持 OPEN）、43 条链接全部成立。两条 minor：G07「68 个未发版提交」在 `37d0c1e` 应为 69（**已改为 69 并加注 `94cbff5` 时为 68**）；G06/G09 含本机绝对路径属**本轮之前既有**残留（与 G06 HOLD 一致），本轮未新增，按“不改写历史回执”保留。 | 收到 PR #60 回执后停止；不合并（待 Owner 明确批准）、不发布、不关闭 Issue |

**保留限制（不变）**：AC05 `NOT_RUN/BLOCKED`；AC11 `PASS_WITH_CAVEATS`；D20/H09 `NOT_RUN`；W09 `PARTIAL_BLOCKED`；R04 `PARTIAL`。本轮不发布、不部署、不合并、不关闭 Issue、不删除本地/远程资产（除 Owner 批准后的 G10 低风险项）。


