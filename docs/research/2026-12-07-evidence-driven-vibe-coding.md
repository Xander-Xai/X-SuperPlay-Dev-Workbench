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
- [ ] D19 独立 Reviewer、候选 SHA 的真实 CI 验收。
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
- [ ] H08 远程回读、覆盖对账及精确候选 CI/独立审查（CI 和独立审核单独记录）。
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
