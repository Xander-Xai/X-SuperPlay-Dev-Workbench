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
