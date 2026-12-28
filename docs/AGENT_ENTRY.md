# Agent 消费入口（外部目标项目）

> 状态：`CURRENT`（2026-12-08，最新 `main`）。本文件是**外部目标项目里的 Coding Agent** 使用 Workbench 的唯一入口说明。它不复制方法文档；方法权威仍在 [methods](methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md)、[Brownfield](methods/BROWNFIELD-ENGINEERING.md) 与 [Pilot](methods/PROJECT-PILOT.md)。
>
> **版本边界**：本文件描述的 `xander plan` / `AGENT_EXECUTION_CONTRACT` 由 PR #59 引入，**不在 `v0.7.1` 标签内**；使用它需要最新 `main` 或下一正式版本。

## 这个入口解决什么

目标项目里的 Agent 不会自动读取另一个仓库的 `AGENTS.md`。用户只需给出 Workbench 的本地路径（或仓库地址），并说一句启动指令；Agent 读取本文件后运行 `xander plan`，拿到**只读的机器可读执行契约**，再按契约执行。

Workbench 负责：工程导航、唯一主工作流选型、结构化下一步决策、证据与 Gate 检查、人类可读展示。Agent 负责：真实阅读项目、调用工具、实现代码、运行测试、更新原生任务。目标业务仓库负责保存：需求、Spec、任务、代码、真实证据与交付状态。

本契约**不是**授权，**不是**第二套任务数据库，**不能**强制控制任何 Agent。目标项目自身的 `AGENTS.md` / 规则 / 授权始终优先。

## 一条命令拿到执行契约

```bash
# 已注册全局 xander
xander plan --target <目标项目> --type saas --task feature \
  --requirement approved --requirement-ref SPEC-001 --json

# 未注册全局 CLI（推荐写成本地路径）
node <workbench>/tools/xander.mjs plan --target <目标项目> ... --json
```

`plan` 只读目标目录，不安装、不执行工作流、不写文件。退出码 `0` 表示契约已生成（即使决策是阻断，也是有效输出）；`2` 表示输入非法。

如果目标项目已执行 `xander connect apply`，其 `SessionStart` hook 会自动注入同一份最小上下文（工作项、批准引用、范围、Guard 状态），新会话不必再次粘贴提示词；接入与刷新状态用 `xander doctor <目标项目>` 检查。

常用参数：

| 参数 | 作用 |
|---|---|
| `--target <dir>` | 目标项目路径 |
| `--type saas\|enterprise\|mini-program\|app` | 产品路线；默认 `mini-program`，外部项目应显式给出 |
| `--task <id>` | 13 类任务之一；默认 `feature` |
| `--tier A\|B\|C\|D` | 工程等级；默认 `B` |
| `--mode new\|existing` | 省略时按目标是否有 Git HEAD / 原生任务推断 |
| `--scope small\|feature\|large`、`--risk low\|medium\|high` | 工作流选型输入；低风险直做例外要求显式 `--scope small` |
| `--traceability`、`--new-product` | 工作流选型输入（偏向 spec-kit） |
| `--addons ai-application,rag,agent,payments` | AI Overlay / 支付义务；影响证据计划（如 eval） |
| `--requirement approved\|draft\|unknown` | 需求批准状态；默认 `unknown` → 需澄清 |
| `--requirement-ref <id>` | 可重复；需求 / AC 引用。`approved` 但没有引用且没有非空治理总账时仍为 `AWAITING_APPROVAL` |
| `--ledger <path>` | Owner 指定的治理总账（相对目标或绝对路径）；缺失时明确 BLOCKED，不重建 |
| `--evidence <file>` | 导入 `LOCAL_EVIDENCE_REPORT` JSON（只读、不可信）；相对目标或绝对路径。证据必须位于目标外或 Git 忽略路径，不能是目标内未提交文件 |
| `--issues <export.json>` | 远程 Issue Tracker 的只读本地导出（数组或 `{issues:[{id,title,state,blockedBy}]}`）；相对目标或绝对路径，必须存在且可读；最多 500 条 / 2 MiB；`blockedBy` 必须是 ID 数组；`state` 精确小写匹配 `closed/done/completed/resolved` 才算关闭，未知阻塞 ID 视为未满足；id/title 截断 200、阻塞引用截断 100；重复 ID 报错；`plan` 不联网、不读凭证 |
| `--reviewer <id>`、`--implementer <id>` | 独立审查身份；两者必须同时给出且不同，省略任一都不算独立审查 |
| `--release-authorized`、`--budget-exhausted`、`--no-progress` | 显式人类决定 |
| `--json` | 机器可读契约；省略时输出同一契约的人读摘要 |

## 三种短启动指令（场景）

把下面的短句交给 Agent，并附上 Workbench 本地路径：

- **A 新项目**：“使用 Dev-Workbench 指导开发当前项目。先审查需求，按风险选择唯一工程工作流，从批准的规格持续推进到约定交付标准。”
- **B 已有项目**：“使用 Dev-Workbench 恢复当前项目，读取原 Spec、任务清单或指定治理总账，从依赖满足的下一项获授权任务继续，不重新生成任务体系。”
- **C 专项治理**：“使用 Dev-Workbench 对当前项目开展指定专项治理，基于真实问题建立有限范围，完成修复、独立验收及原始问题对账后停止。”

Agent 收到后应：读本文件 → 运行 `xander plan` → 按 `decision` 行动 → 用目标项目原生机制更新任务 → 结束前原地记录证据。

如果意图是开发收尾、项目交付、最终审计或版本冻结，读取 [自适应交付设计机制](METHOD.md#自适应交付设计机制adaptive-delivery-review)：按批准交付目标、真实项目类型、变更影响、风险、现有 Profile/Tier/Gate 和已有证据推导适用验证与最小整改任务。18 个质量维度仅为候选库，不按固定数量开工；未知或缺少环境不等于不适用，已有强制门禁不得放宽，目标项目原生记录为唯一任务状态。Agent 先产出范围和可验证的任务，再按获授权的有界执行与复验推进；通过即停止，生产发布/真实用户验收另取授权和证据。该步骤是文档指导，`xander plan` 不会自动生成或执行这些收尾 tasks。

## 契约字段（`AGENT_EXECUTION_CONTRACT` v1）

| 字段 | 含义 |
|---|---|
| `workbench` | Workbench 版本与源码 SHA |
| `target` | 目标路径、Git HEAD、dirty 状态，以及只读观测栈 `observed`（`language` / `stack` / `profiles`），与建议 `route` 分离 |
| `requirement` | 批准状态、需求引用、治理总账存在性 |
| `route` | 既有 11 阶段路线（type × task × mode × tier × impact），阶段状态一律 `NOT_RUN` |
| `workflow` | 唯一主工作流（direct / ai-hero / spec-kit / specialist）、理由、替代、禁止安装项、真实安装状态；未显式 `--workflow` 时优先恢复目标已有工作流（`recovered`），与规则分歧只记录不切换（`conflictWithExisting`） |
| `capabilities.status` | 五层分离：能力已定义 / 文件已安装 / 宿主已发现 / 原生已调用 / 工作流已验证 |
| `stage` | 当前阶段、依据、输入、预期交付、Gate、必需证据，以及 `nativeEntry`（当前阶段的原生命令入口、宿主适用性、必要输入、预期工件、调用状态恒为 `NOT_RUN` 直到有宿主回执）。需求未决时 `NEEDS_CLARIFICATION` 仍给出该工作流的澄清原生入口（spec-kit `/speckit-clarify`、ai-hero `/grill-with-docs`，direct/specialist 为 `null`）；`AWAITING_APPROVAL` 给出阶段但不给命令，等待批准。 |
| `nativeTask` | 原生任务机制（ai-hero / spec-kit / issue-tracker / governance-ledger / none）、done/pending/blocked、下一项 |
| `evidence` | 导入证据的来源、身份链、是否过期（旧 SHA）、逐阶段门禁 |
| `gates` | 阶段门禁；交付状态固定 `NOT_INFERRED`，消费者验收永不自动推断 |
| `permissions` | 人类 Gate 与禁止动作 |
| `budget` / `stopConditions` | 迭代预算与停止条件 |
| `decision` | 唯一下一步决策、能否推进、理由、阻断项、下一步动作 |

## 决策类型

| 决策 | 含义 |
|---|---|
| `NEEDS_CLARIFICATION` | 需求不明确，先澄清；低风险有界修复（显式 `--scope small` + `--risk low`）例外 |
| `AWAITING_APPROVAL` | 需求是草案，或标记为已批准但没有需求引用 / 治理总账，批准不可追溯 |
| `CAN_EXECUTE` | 可以执行当前获授权任务；包含“当前阶段尚无证据、视为未开始、允许开始”的情况（完成仍需必需证据） |
| `BLOCKED_DEPENDENCY` | 原生任务依赖未满足，且没有其它可执行任务（存在可执行 pending 任务时只标注 `DOWNSTREAM_BLOCKED`，不全局停止） |
| `NEEDS_EVIDENCE` | 缺必需证据、证据冲突或过期（旧 SHA） |
| `NEEDS_INDEPENDENT_REVIEW` | 需要非实现者的独立审查 |
| `OWNER_DECISION` | 发布 / 生产 / 预算等需要 Owner 授权 |
| `EXTERNAL_BLOCKED` | 工作流不可用、总账缺失等真实外部阻塞 |
| `CAN_ADVANCE` | 当前阶段证据成立，可推进下一阶段 |
| `STOP` | 停止对应执行路线（`COMPLETE` / `DECLARATIONS_RECORDED` / `BUDGET_EXHAUSTED` / `NO_PROGRESS`）。`STOP` 不必然表示交付完成；`DECLARATIONS_RECORDED` 只表示导入声明齐全，不是 `VERIFIED`、`ACCEPTED`、发布或消费者验收 |

确定性规则（不可由 Agent 自行放宽）：未批准不得实现；已批准必须有可追溯引用；缺身份链、目标不可识别 HEAD、工作树不干净、冲突或旧 SHA 证据不得推进；阶段内任一 `BLOCKED` / `UNKNOWN` 观察都阻断该阶段；勾选复选框不等于验收；阶段验收不等于跨阶段关闭；评审必须同时给出独立的 reviewer 与 implementer；发布需要人类 Gate；无新证据或预算耗尽即停止。补充边界：存在可执行的 pending 原生任务时，被依赖阻塞的后续任务不得让整个项目死锁；路线阶段证据齐全但原生任务仍未关闭时不得整体 `COMPLETE`；自定义治理总账由 Agent 直接读取，契约未解析，不得自动推断完成；尚无任何证据的阶段视为未开始，可开始执行，但完成仍需全部必需证据。

## 恢复执行协议

1. 先读目标项目的 `AGENTS.md` / `CLAUDE.md` 与真实 CI；目标规则优先。若目标已有主工作流 footprint（`.specify` / `specs`、`.scratch`、`skills-lock.json`），未显式给 `--workflow` 时 `plan` 恢复该工作流并标 `recovered`，不按当前任务的启发式静默切换；两种主工作流 footprint 同时存在时 fail closed（退出 2），要求显式 `--workflow` 或先消除冲突。
2. 原生任务：AI Hero 读 `.scratch/<feature>/`，Spec Kit 读 `.specify/feature.json` 指向的 `specs/<n>-<feature>/`（`xander status --target <dir> --json` 只读支持这两种格式）。远程 Issue Tracker 先用其官方工具导出为本地 JSON，再用 `plan --issues <export.json>` 读取；相对目标路径或绝对路径均可使用（含仓外路径），缺失/不可读/目录/重复 ID 都会报错退出 2。`plan` 不联网、不读凭证；与证据一起导入时，导出文件也应放在目标外或 Git 忽略路径。
3. 自定义治理总账：**直接读取 Owner 指定的原文件**。`xander plan --ledger` 只检查存在性、输出指针与只读文件结构索引（`summary`：字节数、行数、标题目录、`authoritative: false`、`verifiedInferred: 0`），不解析任意 Markdown 复选框为 `VERIFIED`；文件缺失时保持 `EXTERNAL_BLOCKED`，不得新建平行任务清单。若需机器可读的任务计数与阻塞图，可配合 `--issues <export.json>`，同时仍保留 `OWNER_DECISION (LEDGER_UNVERIFIED)`。
4. 恢复前核对：原批准目标与禁止项、稳定任务 ID、依赖、已关闭/未解决事项、最新证据、当前 HEAD、授权与停止条件。
5. 每次执行结束，在原生记录或原总账中**原地**更新对应条目（状态差量、证据位置、候选 SHA、阻塞/恢复条件、下一步）；未触及条目保持不变；不新建 v2/final 报告。

## 证据与验证边界

- 证据导入格式：`{"schemaVersion":1,"kind":"LOCAL_EVIDENCE_REPORT","status":"IMPORTED_NOT_TRUSTED",items:[...],identities:[...]}`；导入只是声明，默认不可信。完整字段契约、枚举集及最小有效/过期/非法 JSON 示例见 [CLI_REFERENCE.md](CLI_REFERENCE.md#31-plan外部项目-agent-执行契约)。
- `items[]` 必填字段：`stage`（11 阶段 ID）、`kind`（`test | eval | integration-probe | manual-probe | receipt | review | doc-update | adr`）、`layer`（`VERIFIED` 必须为 `LOCAL_TESTED | CI_VERIFIED | RELEASED | ACCEPTED`，不得为 `NOT_RUN`）、`state`（`NOT_RUN | BLOCKED | IN_PROGRESS | VERIFIED | UNKNOWN`）；`VERIFIED` 必须带非空 `command`、`result`、`artifact`。
- `identities[]` 必填字段（缺失或不一致立即阻断）：`kind`（`reviewed_candidate | built_artifact | released_artifact | runtime_receipt | consumer_acceptance`）、`algorithm`（固定 `"sha256"`）、`digest`（64 位小写十六进制）、`sourceCommit`（40 位小写十六进制，必须全链一致且等于目标 HEAD）、`locator`（非空定位符）。
- 没有 `identities[].sourceCommit` 身份链、目标不是可识别 HEAD 的 Git 仓库、或目标工作树有未提交改动（含状态未知）时，导入证据不能证明当前候选，契约返回 `NEEDS_EVIDENCE`。
- 证据文件是输入，不是候选的一部分：它必须放在目标外，或放在目标内但被 Git 忽略的路径。目标内任何未提交路径（包括证据文件本身、重命名、删除）都使工作树不等于 HEAD，契约返回 `NEEDS_EVIDENCE`。提交证据会移动 HEAD 并使其自身过期，因此不要用“提交后立即导入”的方式规避。
- `git status` 以 `--untracked-files=all` 强制枚举未跟踪文件，本地 `status.showUntrackedFiles=no` 不能隐藏改动。已知边界：`git update-index --assume-unchanged` / `--skip-worktree` 与 `.git/info/exclude` 等 Git 机制可让修改不出现在 `status`；契约无法检测，按“指导而非强制运行时”处理。
- `identities[].sourceCommit` 与目标当前 HEAD 不一致时，契约标记证据过期（`STALE_EVIDENCE`），不得沿用。
- 同一阶段内 `VERIFIED` 与 `BLOCKED` 并存视为冲突；阶段内非必需类型的 `BLOCKED` / `UNKNOWN` 观察同样阻断该阶段。
- 五层能力状态分开记录；安装文件、读文档、Mock 或作者自述都不能升级为 `NATIVE_INVOKED` / `WORKFLOW_VERIFIED`。
- 导入声明齐全时，停止原因是 `DECLARATIONS_RECORDED`，不是 `COMPLETE`。它不映射到 `VERIFIED` 或 `ACCEPTED`。占位 digest、匹配 HEAD 的 `sourceCommit`、以及声明的 `VERIFIED` 都不能单独构成真实验收。
- 独立审查由风险、Tier、任务类型和发布/运行门禁决定，不因路线缺少 `review` 阶段而跳过。只声明一个身份、或 reviewer 与 implementer 仅大小写/空格不同，都不算独立。不同字符串也不能证明两个真实执行者。低风险、小范围的文档修改不强制多 Agent 流程。
- `--requirement-ref` 不是任务输入。没有 `--ledger`、`--issues` 或已有 AI Hero / Spec Kit 记录时，契约不会假装恢复了原生任务。
- 已批准的存量交付复用项目既有规则，不因缺少固定文件名 `project-brief.md` / `ENGINEERING_PROFILE.yaml` 重新做接入。新项目且需求未知时，澄清阶段仍然保留。
- `target.upstream` 只报告本地 remote-tracking ref 的 ahead/behind。它不 fetch，也不等于实时 GitHub。behind > 0 时，文件缺失诊断可能来自过时 checkout。

## 边界

- 本入口只读：`plan` 不写目标、不安装、不联网。
- 安装上游工作流只能通过仓库既有的 `xander upstream plan/install`（pinned，`--apply --confirm-reviewed`）。
- Workbench 不合并目标分支、不部署、不发布、不读取生产数据；这些由目标项目规则与人类 Gate 决定。
- 本文件不声称企业认证、生产就绪或所有宿主通用；宿主差异以 [AGENT_SKILL_LOAD.md](AGENT_SKILL_LOAD.md) 与实际验证为准。
