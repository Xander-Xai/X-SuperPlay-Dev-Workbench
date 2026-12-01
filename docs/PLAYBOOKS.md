# 工程 Playbook（操作手册）

四份操作手册补齐旧 Engineering OS 中仍有使用价值、此前未被完整承接的工程内容。它们**不是新的生命周期**：11 阶段、任务路由、Profile 义务与证据模型仍是唯一权威。

| Playbook | 绑定 | 解决的问题 | 入口 |
|---|---|---|---|
| `ai-application` | Profile `ai-application` | AI 应用日常 Feature / Bug / 性能 / 事故；接管陌生代码 | 网站「工程 Playbook」/ `xander playbook ai-application` |
| `rag` | Profile `rag` | RAG 从业务需求、语料、切分、索引、检索、评测到上线 | 网站「工程 Playbook」/ `xander playbook rag` |
| `agent` | Profile `agent` | Agent 任务契约、Tool Schema、权限、状态机、编排、HITL、测试 | 网站「工程 Playbook」/ `xander playbook agent` |
| `brownfield` | 任务型（`taskOriented`，不绑定单一 Profile） | 陌生项目接管、架构审计、技术债、行为基线、渐进式重构、遗留现代化、架构迁移与防退化 | 网站「工程 Playbook」/ `xander playbook brownfield` |

## 权威边界

- 手册是建议性操作指南，状态固定为 `ADVISORY_PLAYBOOK_NOT_VERIFIED`。
- 每个阶段仍是 11 阶段之一；手册不新增 Gate、不改任务路由。
- 手册内容中没有任何真实客户数据；示例均为合成/脱敏契约。
- 手册不会自动安装 Skill、不会提升证据状态，也不会替代真实项目验收。

## 每份手册的固定结构

四份手册都包含可独立核对的结构化字段，而不是只有阶段清单：

- **验收示例**：合成场景下的 Given/When/Then 式 AC，明确可观察结果。
- **必须覆盖的负例**：越权、注入、超时、重复提交、跨租户污染等。
- **停止条件**：何时停止调参、止血、拒绝发布或请求授权。
- **不可宣称**：明确区分脚本假模型、真实模型、CI、测试环境与生产验收。
- **Definition of Done、交接与回退**：每项都要求命令、结果或显式 `NOT_RUN`。

Profile 专属补充：

| Playbook | 额外结构 |
|---|---|
| `ai-application` | 每日节律、汇报句式、隔离练习 |
| `rag` | 评测规则、Rerank 决策、企业安全负例、隔离练习 |
| `agent` | 状态契约、持久化与恢复、HITL 规则、评测指标、隔离练习 |
| `brownfield` | 变更类型区分、8 步 SOP（映射 11 阶段）、按技术栈的工具与 fitness function 导航、NO_CHANGE 停止条件 |

## 来源与重写

内容是对旧 Engineering OS 三份 Profile 手册的语义重写与压缩，不是逐字复制：

- `04-profiles/ai-application/daily-development-sop.md`
- `04-profiles/rag/from-zero-playbook.md`
- `04-profiles/agent/from-zero-playbook.md`

逐文件去向见 [migration/eng-os-semantic-reconciliation-20261031.json](../migration/eng-os-semantic-reconciliation-20261031.json)。

## 在项目中如何取得

1. 网站「工程 Playbook」直接查看四份手册并切换标签页。
2. 本地 CLI：`xander playbook <id>` 打印 Markdown（未注册全局 CLI 时可用 `node <workbench>/tools/xander.mjs playbook <id>`）；`--json` 输出结构化内容。

手册内容仍是建议性指南（`ADVISORY_PLAYBOOK_NOT_VERIFIED`）；Agent 交接中不得声称其已执行或已验证。
