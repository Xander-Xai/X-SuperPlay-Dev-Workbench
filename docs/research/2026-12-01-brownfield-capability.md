# Brownfield 能力调研与参考案例核验（2026-12-01）

> 状态：`RESEARCH_RECORDED_DOCS_ONLY`。本文件记录方法来源、真实案例核验结果与开源工具取舍，供实现与后续复核使用。它不提升任何证据状态。

## 1. 目标

在现有 Open Source First 工作台上补齐存量工程（Brownfield）能力：不新增第五个主工作流，不恢复已退役模块，复用四个主工作流与已锁定的上游 Skills。

## 2. 仓库现状（基线）

- 基线 commit：`31a31a2629ea0a16272186b7d1f5aa5c080f3a22`（main）。
- 已确认：四个主工作流 `direct / ai-hero / spec-kit / specialist`；已退役 `skill-kit / workspace / starter / orchestration`；AI Hero Skills 以官方 `skills` CLI 安装并校验锁定 hash。
- 现有命令职责：`recommend`（选型）、`upstream plan/install/restore`（固定版本安装）、`status`（原生进度）、`audit/doctor`（只读检查）、`playbook`（手册）。
- 已存在任务类型：`refactor / architecture / migration / investigation / bug` 等 13 个。

## 3. 参考案例核验（Customer-Service-AI-Agent）

用户提供的历史线索，逐项只读核验（通过 GitHub API，2026-12-01）：

| 线索 | 结果 |
|---|---|
| 仓库 `Xander-Xai/Customer-Service-AI-Agent` | 存在，默认分支 `main` |
| 审计文档 `docs/audit/2026-11-30-brownfield-architecture-audit.md` | 存在（在分支 `refactor/arch-convergence-20261130`，约 28 KB） |
| 分支 `refactor/arch-convergence-20261130` | 存在，基于 `main@ce418cbd` |
| 提交 `1df1f06` 模式结果合并 | 存在 |
| 提交 `9e1c324` 风险判定收敛 | 存在 |
| 提交 `9f3f6bd` 状态/配置治理 | 存在 |
| 是否已进入 `main` | **否**：`compare/main...9f3f6bd` 为 `ahead_by=3`，分支尚未合入 main |

证据级别：仓库、分支、文档、提交与「未合入 main」为**静态核验（GitHub API）**；审计中的运行时结论属于**被审计项目自己记录的事实**，本仓未重跑其评测，标为 `NOT_RUN`。

## 4. 案例方法（提炼，不复制业务）

1. 用户认为长期增量导致架构混乱。
2. 先做只读架构审计，而不是直接重写。
3. 审计结论：主架构自洽（LangGraph 路由编排 + 单 checkpoint + 副作用台账/HITL + 状态所有权分离），**无需整体架构迁移**。
4. 模块级 import 环为 0；仅存在 `container ↔ graph_builder` 的运行期延迟依赖。
5. 已确认问题集中在局部：模式结果合并双份且语义分叉、风险判定多条分叉实现、双入口初始状态重复、职责过载的组装根、重复异常分类/退避、死代码与配置多来源。
6. 只对少量高收益问题做定点治理，保留原业务架构、公共接口与并行工作树。
7. 用单一实现、明确契约、必要回归测试与独立 commit 完成；剩余技术债登记，不扩大范围。
8. 审计文档本身写明停止点：「报告完成即停，等待人工选择要执行的任务」。

通用化结论（已写入 [../methods/BROWNFIELD-ENGINEERING.md](../methods/BROWNFIELD-ENGINEERING.md)）：先只读审计 → 判断是否真的需要迁移 → 按收益/风险排序 → 最多三个优先任务 → 行为基线 → 小步实施 → 按影响验证 → 交付并停止。该过程与技术栈无关，适用于 Python / Java / JS / TS / Go。

关键区分：**安全行为纠正**（例如风险分类从放行改为拒绝）必须有自己的负例与 fail-closed 契约，不能伪装成纯重构。

## 5. 上游 Skills 复用

已锁定（`src/oss-first.mjs` 的 `AI_HERO_LOCKED_SKILLS`）且与本能力相关：`improve-codebase-architecture`、`codebase-design`、`grilling`、`grill-with-docs`、`domain-modeling`、`diagnosing-bugs`、`to-spec`、`to-tickets`、`implement`、`implement-spec`、`tdd`、`code-review`、`pr`、`handoff`、`retro`。

本仓只做导航，不复制 SKILL.md 正文，不新增安装器，不升级锁定版本。

## 6. 工具取舍

采用（ADOPT，优先复用）：ast-grep、Git、Ruff、import-linter、dependency-cruiser、OpenRewrite（先 `rewrite:dryRun`）、ArchUnit、Staticcheck、go vet、Clippy、Rust/Go/TS 既有语言服务。

按需（CANDIDATE）：LibCST、Rope、Vulture、Radon、Knip、ts-morph、jscodeshift、PMD、SpotBugs、gopls、Roslyn analyzers、cargo-machete。

明确不采用：托管式全仓自动重写（需上传源码/凭据）、仅按 GitHub Stars 选型、强制 Clean Architecture / DDD 框架、自研跨语言架构规则引擎。

完整字段（许可、网络、只读/预览、输出、退出码、限制）见 `src/brownfield.mjs` 的 `TOOLING`。

## 7. 本次实现范围

已实现（P0）：

- `src/brownfield.mjs`：10 个能力分类、6 类变更、工具矩阵、fitness functions、8 步 SOP（映射 11 阶段）、`capabilityFor` / `brownfieldGuidance`。
- `src/oss-first.mjs`：`refactor` 细分（small + 显式 `low` → direct；small 的 medium/unknown/high → ai-hero；可追溯/大范围 → spec-kit）；推荐结果附带 brownfield 导航；显式覆盖会在 reason 中说明规则原本的选择。
- `src/brownfield.mjs`：原生入口按任务/能力/主工作流生成唯一路线（architecture→improve-codebase-architecture，refactor→codebase-design，bug→diagnosing-bugs，direct 不安装，spec-kit 不并行 AI Hero），并标注只读边界与“复用已安装、不重复安装”。
- `src/routing.mjs`：AI Profile 的 Eval 义务按 `impact` 区分；`unknown`（默认）以及 contract/state/security/model-behavior 仍 required，仅 docs/deterministic 降为 recommended；非 AI 安全门禁不受影响。
- `src/playbooks.mjs`：新增任务型 `brownfield` 手册（`taskOriented`，不绑定真实 Profile）。
- `tools/xeng.mjs`：只读 `xeng brownfield [--lang] [--json]`；`recommend` 文本输出附带能力、上游 Skills、停止条件。
- Web：推荐面板显示 brownfield 能力；工作流浏览器新增「存量工程」页；Playbook 新增「存量工程」页；新增技术栈选择。
- 文档：本方法与研究报告；PLAYBOOKS / CLI_REFERENCE / ARCHITECTURE / README 同步。

候选（P1，未实现）：静态诊断工具自动接入、热点分析导航、真实目标仓库的只读工具发现、跨会话恢复增强。

未做（P2，登记）：全语言自动重构执行、企业级集中扫描平台、大规模迁移执行集群。

## 8. 未验证与限制

- 未对真实第三方仓库运行 codemod/lint/架构工具；工具矩阵为静态选型，`NOT_RUN`。
- 未在 Customer-Service-AI-Agent 上重跑审计或评测；仅复用其已记录事实，证据级别如上。
- 上游 `improve-codebase-architecture` 的离线/只读子集是否可用取决于实际安装与环境；不可用时按方法文档降级为 Coding Agent 轻量只读审计。
