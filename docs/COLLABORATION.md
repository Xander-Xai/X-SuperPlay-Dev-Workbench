# 开发协作与委派

> 状态：`ADVISORY_CONTRACT_VALIDATED`。机器可读定义在 `src/collaboration.mjs`；本文件解释如何使用，不新增第二套编排器。

## 1. 原则

- **Plan mode first**：先写计划与 AC，人类批准范围、命令与预算，再执行。
- **写者不审自己**：高风险变更必须有独立 reviewer。
- **并行写者不共享工作树**：一个写者一个 worktree，允许文件不相交。
- **人工 Gate 不可绕过**：合并、发布、生产访问、权限、花费、外部沟通、破坏性动作必须由人类批准。
- **Workbench 只校验，不执行**：不自动创建 worktree、不合并、不发布、不改权限。

## 2. 协作模式

| 模式 | 适用 | 隔离 | 禁止 |
|---|---|---|---|
| `solo` | 单写者、小范围 | 当前工作树 | 并行写同一文件 |
| `subagents` | 同会话独立切片 | 共享树；多写者必须改 worktree | 两写者同文件 |
| `worktrees` | 多写者/实验线 | 每写者一树一支 | 共享可写树 |
| `agent-teams` | 需要共享任务表与消息 | 写入仍需独立 worktree | 假设平台自动隔离 |
| `batch-pr` | 大量独立机械任务 | 一 worker 一树一 PR | 多 worker 合一个 PR |

## 3. 委派契约

每个委派任务必须包含：

| 字段 | 说明 |
|---|---|
| `ticket_id` | 稳定 ID |
| `writer` | 写者 |
| `reviewer` | 独立审者 |
| `worktree` | 并行写者必填 |
| `branch` | 分支 |
| `base_sha` | 起始提交 |
| `allowed_files` | 写范围 |
| `allowed_commands` | 可执行命令 |
| `stop_conditions` | 停止条件 |
| `handoff` | 回传格式 |
| `human_gates` | 适用的人工 Gate |

缺任一字段，不得委派。

## 4. 文件所有权

- 按文件/模块分区；两个写者不能并行改同一文件。
- 共享文件必须串行或指定单一 owner。
- 冲突由 orchestrator 按合并顺序解决；worker 不互相合并。
- reviewer 不得是同一变更的 writer。

## 5. 人工 Gate

`src/collaboration.mjs` 的 `HUMAN_GATES`：

`merge`、`release`、`production-access`、`permissions`、`spend`、`external-comms`、`destructive`。

任何 agent 不得自批、不得禁用 hook、不得绕过必需检查。

## 6. Handoff

回传应短：

- base SHA / 分支 / worktree；
- 修改文件与原因；
- 运行过的命令与结果；
- 证据路径；
- 未决问题与 UNKNOWN；
- 建议下一步。

## 7. 与外部编排器的关系

- `src/orchestration.mjs` 已于 2026-11-30 退役；本仓不再管理外部 provider 或 Runtime。
- `src/collaboration.mjs` 管本仓交付级委派契约，只读，不自动执行。
- 外部回执保持 `UNTRUSTED`，不能提升证据状态。

## 8. 校验

```bash
node --test test/collaboration.test.mjs
npm run check
```

`validateDelegation()` 是纯校验函数，目前由测试调用，**不是** CLI、Hook 或合并时的运行时强制门禁。以下委派形状会被该函数判为无效：

- 写者 = 审者；
- 并行写者没有独立 worktree；
- 两个写者 `allowed_files` 重叠；
- release/production/destructive 缺人工 Gate；
- `batch-pr` 两个 worker 共享 PR。

## 本地独立验收与减少消息中转（2026-12-07）

| 场景 | 模式 | 边界 |
|---|---|---|
| 文档、小 Bug、低风险 UI | 单 Agent + 自动检查 | 仍需真实验证、按项目规则提交 |
| 常规功能/API/重构 | Writer + 独立 Reviewer + CI | Reviewer 直接访问目标项目、原始 AC 与证据 |
| 权限、支付、迁移、核心架构、复杂 Agent、发布 | Planner + Writer + Evaluator + Owner gate | 固定契约、独立环境/权限；Owner 决定风险及重大变更 |

Owner 负责目标、关键取舍、预算、合并/发布及最终体验；远程 ChatGPT/顾问负责研究与疑难决策，不充当不可见环境的验收者；本地 writer 实现、测试、留证；reviewer 独立复核；CI 运行确定性检查。可由同一模型的新隔离会话或不同 Agent 担任 reviewer，不把模型互相认同当证据。

Reviewer 先读冻结 AC、原始发现、基准/候选 SHA 与 diff，而非只读执行者摘要。先做 spec compliance（覆盖、非目标、追踪），再做 standards review（架构、代码、测试、安全、运维）。必要时启动真实应用、数据库、浏览器复测，检查测试变更及负向控制；只读审查优先，不擅自改代码、测试、范围或审批状态。缺陷按原任务 ID 提交复现，由 writer 在预算内修复复测。Review receipt 至少含候选 SHA、AC/任务 ID、命令/环境、原始证据引用、阻断/非阻断项、未执行与结论。高风险不能由 writer 自批；Owner 的外部/发布授权不能由两个 Agent 相互确认替代。

跨会话依赖项目原生任务状态、Git 与真实证据，不复制聊天长提示词。每次任务更新原记录、保留未关闭 ID；仅新需求/高风险/真实阻塞/预算耗尽升级 Owner。并行遵守独立 worktree 与文件所有权，不让多个 writer 同树修改同文件。无本地访问只能审查收到的证据，不能宣称独立执行验收。
