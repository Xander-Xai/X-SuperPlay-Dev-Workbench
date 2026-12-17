# 需求守护与独立验收（Requirement Guard & Independent Acceptance）

> 状态：`CONTRACT_DOCUMENTED`（2026-12-14）。本文件固定“谁守需求、谁开发、谁验收、验收状态存在哪里、何时停止”的最小角色协议、四层持久化协议与模板。
>
> 权威边界：本文件**不是**第二条生命周期、第二套任务数据库、新的编排平台或运行时强制层。需求与任务状态仍以目标项目的原生 Spec / 任务 / Owner 指定治理总账为准；Workbench 只提供导航、契约派生与只读校验。方法主体仍是 [AI-Native Spec–Harness–Loop](AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md)，本文件补足其中的角色、验收持久化与停止纪律。
>
> 状态含义：文档、模板与既有 CLI/测试已存在并已核对；**双 Agent 真实试点未执行**（`PILOT_NOT_RUN`）。存在文档不等于已获得实证。日常自然语言入口、风险分级、P0–P3 与定向复验见 [有界治理协议](BOUNDED-GOVERNANCE-PROTOCOL.md)；本文仍是角色、合同与回执的详细权威。

## 1. 它要解决的问题

“网页端审核 → 用户复制整改提示词 → Coding Agent 开发 → 用户复制执行报告 → 网页端再审核”的模式，问题不在审核轮次不够，而在事实链断裂：

- 审核者看不到真实源码、测试与运行状态，只看到转述；
- 多次转述使需求变形，历史误判不断累积；
- 每轮验收新增标准，开发与验收都没有稳定停止条件；
- 长会话遗忘最初需求，已完成审计不沉淀为可复用资产；
- 候选代码、GitHub `main` 与真实生产状态被混为一谈；
- 代码测试通过被当成业务功能通过；
- 治理规模不断扩大，真实用户价值没有得到对应验证。

对策不是增加 Agent 和审计轮次，而是固定**需求合同、持久验收矩阵、独立证据、停止条件**，并让每个新会话都能从仓库恢复准确断点。任意 Coding Agent 在任意会话中，都能依据真实仓库恢复需求与进度，在固定范围内开发，通过独立客观验收，并在达到目标后停止。

## 2. 十条事实原则

| 原则 | 含义 | 落到什么上 |
|---|---|---|
| Agent 可替换 | 模型品牌、会话、Agent 数量都不是可靠性来源 | 角色协议 + 可恢复的持久记录 |
| Context 是临时内存 | 会话会丢失、会漂移 | 只加载当前任务所需，不靠回忆 |
| Repository 是持久事实源 | 需求、进度、证据必须可被下一个会话读取 | 原生 Spec / 任务 / 总账 |
| Spec 是批准的需求合同 | 未经 Owner 批准不得扩展 | 合同版本 + 基线 SHA + AC |
| Git 是真实实现历史 | 候选、合并、回退都可追溯 | exact SHA，不用“最新代码” |
| Tests 是可执行的行为约束 | 已确认缺陷优先变成回归测试 | 回归资产，不是文字复述 |
| Acceptance Matrix 是持久验收状态 | PASS 绑定候选 SHA，不静默继承 | 逐项状态 + 证据 + 更正关系 |
| Handoff 是可恢复的断点 | 新会话从断点继续，而不是重讲历史 | 交接回执 + 原生任务原地更新 |
| Runtime Evidence 是运行事实 | 部署了、在跑、用户收到是不同事实 | 分层证据与身份链 |
| Owner 是最终决策者 | 需求变更、风险接受、合并发布由 Owner 决定 | 人工 Gate，Agent 不自批 |

仓库内的文档同样可能过时。任何结论都要通过代码、Git、测试和运行证据交叉验证；无法核实时保留 `UNKNOWN` / `NOT_RUN` / `BLOCKED`。

## 3. 三个角色 + 一个客观门禁

角色是**协作约束**，不等于已经存在技术权限隔离。Workbench 能校验的部分在“可执行校验”一列；其余靠项目规则与人工 Gate。

### 3.1 Developer（开发）

| 可以 | 不得 |
|---|---|
| 在批准的 `allowed_files` 内实现业务代码 | 修改已批准需求、AC、非目标或预算 |
| 维护开发测试；把确认缺陷转为回归测试 | 删除、跳过或弱化已批准的验收测试 |
| 运行获批的本地检查，函数级最小修复 | 签发正式验收结论；自批合并/发布 |
| 提交候选 SHA、证据与开发回执 | 提交公开仓不能包含的私有数据/凭据 |
| 更新当前进度（原地）与阻塞项 | 新建平行 Spec / 任务总账 / v2 报告 |

### 3.2 Reviewer（独立验收）

| 可以 | 不得 |
|---|---|
| 读取完整源码、测试、diff、运行证据 | 修改业务实现来让自己的审查通过 |
| 维护需求映射与正式验收记录 | 新增需求或验收门槛 |
| 在隔离环境编写/运行验收测试与负例 | 直接负责业务实现；代替 Owner 接受风险 |
| 给出逐项裁决、已知限制与下一步 | 继承失效 PASS；把 CI 绿当成业务验收 |

### 3.3 Owner

批准需求与变更；决定争议、范围与风险接受；授权高影响操作；决定合并、部署、结束。Owner 的外部/发布授权不能被两个 Agent 相互确认替代。

### 3.4 CI 与测试

负责可程序验证的客观门禁（构建、测试、扫描）。CI 绿只证明该仓库在该提交上的构建与测试，不等于真实项目验收、真机验证或消费者验收。

### 3.5 可执行校验（不是新机制）

| 约束 | 现有入口 | 性质 |
|---|---|---|
| 写者 ≠ 审者、独立 worktree、文件所有权不重叠 | `validateDelegation()`（`src/collaboration.mjs`） | 纯校验（目前仅测试调用） |
| 需求必须已批准且可追溯 | `xander plan --requirement approved --requirement-ref ...` / `--ledger` | 只读契约派生 |
| reviewer 与 implementer 必须同时给出且不同 | `xander plan --reviewer --implementer` | 只读契约派生 |
| 超出范围/高风险写入需 Owner 决定 | `xander guard`（`ALLOW / DENY / REQUIRE_OWNER_DECISION`） | 本地 Hook 门禁 |
| 证据晋级需要真实执行层与证据 | `src/evidence.mjs`（`transition()`） | 纯校验 |
| 证据绑定候选提交 | `src/evidence-identity.mjs`（`sourceCommit`、sha256） | 纯校验 |

已知限制：这些校验证明**声明与形状**，不证明两个真实执行者独立，也不能阻止一个 Agent 被提示词说服。Guard 是本地 Hook，特权 Agent 可以修改它；远端强制门禁当前 `BLOCKED`。真实隔离依赖宿主权限、独立会话与 Owner 复核。

## 4. 四层持久化协议

每类信息只有一个权威维护位置。目标项目已有权威文件时**原地更新**，不复制、不新建平行体系；文件名可不同。

| 层 | 内容 | 典型位置 | 唯一性规则 |
|---|---|---|---|
| L1 需求合同 | 真实需求、批准范围、验收标准、非目标、停止条件 | 目标项目 `PRD.md` / `SPEC.md` / 原生 Spec；Workbench 自身用 `docs/requirements/<date>-<id>.md` | 需求原文可追溯；变更需 Owner 决定并留下版本 |
| L2 验收矩阵 | 逐项 AC 状态、代码/测试/运行证据、验证版本 | `AC-MATRIX.md` 或 Spec 内的 RTM 表 | PASS 必须绑定候选 SHA；不接受“历史通过” |
| L3 当前进度 | 当前任务、候选 SHA、断点、阻塞、下一步 | `STATUS.md` / `HANDOFF.md` / 原生任务 | 覆盖式更新当前值，不追加每轮总结 |
| L4 历史证据 | 历史审计、决策、勘误、测试输出 | 证据目录、PR/Issue 回执、决策账本、Git | 只追加与更正，不抹去历史 |

补充规则：

- Git 记录“改了什么”，证据记录“验证了什么”；二者不可互相替代。
- 证据文件放在目标仓外或被 Git 忽略的路径；提交证据会移动 HEAD 并使其自身过期。
- 不要求为此引入数据库、服务、向量记忆或新目录体系。
- 参考案例仓（Daily-OS，独立产品仓，不属于本仓库依赖）已经以 `AC-MATRIX.md`、`STATUS.md`、版本锁、分层证据标签（候选/生产/运行）实践了这四层；Workbench 只沉淀脱敏经验，不复制其私人内容、不形成运行时依赖。

## 5. 固定验收合同模板

开发开始前冻结。合同一经批准，AC、非目标与门禁只能由 Owner 变更；变更必须换新合同版本并重新判断旧验收是否仍然有效。

```markdown
# CONTRACT-<ID> v<n>
status: APPROVED | DRAFT
owner: <人>
requirement_source: <原始需求文件/会话记录的稳定位置>
requirement_ids: [REQ-001, ...]
base_sha: <40 位或 UNKNOWN>
candidate_sha: UNKNOWN   # 开发候选确定后填写；不得事后改写 base
non_goals: [...]
allowed_paths: [...]
forbidden_actions: [push, merge, deploy, secret-read, destructive-reset, ...]
gates: [security, privacy, release, ...]
budget: { active_tasks: 1, remediation_rounds: 2, wall_clock: OWNER_TO_CONFIRM }
stop_conditions: [...]
acceptance:
  - id: AC-01
    given: ...
    when: ...
    then: ...
    evidence_kind: unit | integration | browser | runtime | manual-uat
    negative_case: ...
    status: NOT_RUN
change_rule: AC/非目标/门禁变更需 Owner 书面决定 + 新合同版本；旧 PASS 不自动继承
```

示例（未执行，仅形状）：

```markdown
# CONTRACT-WB-EXAMPLE v1
status: DRAFT
owner: PENDING
requirement_source: docs/requirements/2026-12-14-....md
requirement_ids: [REQ-01, REQ-02]
base_sha: UNKNOWN
non_goals: [重构全仓, 新增编排平台]
allowed_paths: [docs/]
forbidden_actions: [push, merge, deploy, secret-read]
gates: [docs-only review]
acceptance:
  - id: AC-01
    given: 新会话只拿到仓库
    when: 读取入口与当前进度
    then: 能说出当前合同、候选 SHA、下一阻断项
    evidence_kind: manual-uat
    negative_case: 只能复述旧聊天记录
    status: NOT_RUN
change_rule: AC 变更需 Owner 决定并升级合同版本
```

## 6. 交接与验收回执模板

回执复用 `src/handoff.mjs` 的交接结构（FACTS / ASSUMPTIONS / GOAL_ALIGNMENT / CHANGES / COMMANDS & RESULTS / RISKS / BLOCKERS / NEXT_STEP / NEXT GATE），并补齐验收绑定字段：

```text
task_id: <stable id>
requirement_ids: [REQ-...]
contract_ref: CONTRACT-<ID> v<n>
base_sha: <approved baseline>
candidate_sha: <exact commit under review>
reviewed_sha: <exact commit the reviewer opened>
acceptance_scope: [AC-01, AC-02]   # 本次只对这些项裁决
test_evidence: <command / exit code / redacted output / log path>
runtime_evidence: <deployed identity / runtime pid or service / receipt> 或 NOT_RUN
verdict: PASS | FAIL | UNKNOWN | BLOCKED | NOT_RUN
known_limitations: [...]
next_action: <STOP | OWNER_DECISION | retry within budget | next contract>
```

两条硬规则：

1. **证据提交 ≠ 被验收代码**。审查文档提交会改变 HEAD，但不改变被验收代码。`reviewed_sha` 必须指向 reviewer 真正打开的代码提交；若只改变了证据，另记 `evidence_sha`，不得因此宣称代码被重新验收。
2. **候选或合同变化后重新判断**。`candidate_sha` 与 `reviewed_sha` 不一致、合同版本变化、或需求变更后，旧 PASS 不得沿用；必须在矩阵中写更正关系（旧结论 → 新结论 → 原因）。

## 7. 八阶段最小工作流

每阶段都有输入、输出与结束条件。可由两个模型、也可由同一模型的两个隔离会话承担；交接是轻量的人工动作，不需要新的调度平台。

| 阶段 | 执行者 | 输入 | 输出 | 结束条件 |
|---|---|---|---|---|
| 1 确认需求与范围 | Owner | 原始需求原文 | 批准的合同 v1（§5） | Owner 明确批准范围、非目标、预算 |
| 2 恢复需求、固定验收 | Reviewer | 合同、真实仓库、历史证据 | 冻结的 AC + 负例 + 证据计划 | AC 可测、门禁明确、无误读 |
| 3 独立实现 | Developer | 合同、基线 SHA、允许路径 | 独立 worktree/分支上的最小变更 | 本地检查与开发测试通过 |
| 4 提交候选与证据 | Developer | 变更、命令输出 | 回执（§6）+ `candidate_sha` | 证据形状完整、SHA 准确 |
| 5 独立验收 | Reviewer | 合同、候选 SHA、真实源码/测试/运行 | 逐项裁决 + 回执 | 每项 PASS/FAIL/UNKNOWN 有证据 |
| 6 有界整改 | Developer | 真实阻断项 | 最小修复 + 新候选 + 回归测试 | ≤2 轮；无新证据即停 |
| 7 Owner 决定合并/发布/停止 | Owner | 验收回执、残余风险 | 合并/发布/停止决定 | 人工 Gate 有记录 |
| 8 真实使用与价值复盘 | Owner + Reviewer | 运行证据、用户反馈 | 指标与下一决定 | 达到合同目标即停止 |

恢复协议（新会话）：

1. 读项目规则（`AGENTS.md` / `CLAUDE.md`）与当前进度（L3），不读全部历史；
2. 核对 `base_sha` / `candidate_sha` / 当前 HEAD 与 dirty；
3. 读当前合同与相关 AC、必需证据；
4. 只推进当前批准的切片；新发现按原 ID 记录，不扩大范围；
5. 结束前原地更新 L2/L3 与回执。

外部项目可用 `xander plan --target <dir> --requirement approved --requirement-ref <ID>` 取得只读执行契约，再用目标项目原生机制执行。契约是指导，不是授权，也不是第二套任务状态。

试点要记录的最小指标（无可比记录时建立基线，不编造百分比）：原始需求是否漂移；验收者是否使用真实源码；是否出现重复审计；交接是否需要用户重新转述历史；换会话后能否恢复准确断点；实际整改轮次；用户介入次数；已确认缺陷是否形成回归资产；总耗时与维护负担是否下降。

## 8. 停止与有界整改

- 达到合同内全部 AC 且证据成立即停止；不自动启动下一阶段、不扩大审计、不寻找额外优化。
- 只修复当前批准范围内、有证据的阻断问题；非阻断优化进入既有待办，不触发开发。
- 默认最多 **2 轮整改复验**；既有规程同时规定“每个失败假设最多 2 次无新证据修复”，两者都服务于同一条停止纪律，但不是同一计数。超过轮次、出现范围变更、不可逆风险或预算耗尽，交 Owner 决定。
- 未解决的严重安全/数据风险必须阻断发布，不能为了“按时停止”强行通过；停止发布不等于停止任务，任务保持 `BLOCKED` 并记录原因。
- 同一根因只登记一次；已确认的历史问题优先复用已有验证结果，不重复文字审计。
- 审查只看当前批准范围与其必要调用链，不做全仓重复审计；范围外的观察只登记，不自动触发开发。
- 新问题必须举证（复现、代码位置、影响面）；没有证据只算观察。
- 不得把审计发现数量、测试总数、文档长度、Agent 数量当作工程质量指标。

## 9. 回归资产转化

已确认缺陷的第一处置是**可重复执行的回归测试**，不是新审计报告。

1. 有自动化入口：先写一个能失败的测试，再修；保留命令、退出码与测试身份。
2. 无法自动化（真机、平台审核、客户端渲染、真实用户路径）：保留人工 UAT 项、前置条件、通过判据与责任人，写入 L2 矩阵，状态保持 `NOT_RUN` 直到真实执行。
3. 测试变更受保护：不得删除、跳过或弱化已批准的验收断言；需要变更时按合同变更处理。
4. 一个缺陷只在矩阵登记一次，后续轮次引用原 ID 与证据。

## 10. 渐进上下文加载

启动时只加载：项目规则、当前进度、当前任务/合同切片。按需再读相关需求、代码与历史证据。

- 不要求每个 Agent 每次读取全部历史报告；历史证据可搜索，但不是当前行为权威。
- 宿主差异真实存在（例如全局 Skill 目录会显著增加每轮 token），应通过项目规则与按路径/任务加载控制，而不是把所有内容塞进入口文件。
- Workbench 的 `xander plan` 与 `SessionStart` hook 注入的是最小契约上下文；它不是全量记忆，也不能替代项目原生记录。

## 11. 状态与版本对账

必须区分五个状态，任何相邻两个都不自动相等：

| 状态 | 证据 |
|---|---|
| 开发基线 | `base_sha`、工作树 dirty、项目规则版本 |
| 候选版本 | `candidate_sha`（未被任何 PASS 继承） |
| 合并版本 | 合并提交 / PR 记录 |
| 部署版本 | 部署回执、构建身份、配置版本 |
| 真实运行进程 | 进程/服务标识、启动时间、实际加载的代码身份 |

规则：

- GitHub `main`、磁盘代码、历史报告都不等于当前生产事实。
- 仓库最近一次 `git status` 也不能证明正在运行的进程加载了该代码。
- Workbench 提供：`baseline` 的 HEAD/dirty、证据身份链的 `sourceCommit`、过期证据 `STALE_EVIDENCE`、`target.upstream` 的本地 remote-tracking 观测（不 fetch、不等于实时 GitHub）。
- 参考案例的实践是把证据按“候选 / 生产 / 运行”打标签并写明进程启动时间与加载模块；这是值得复用的最小做法。

## 12. 与 Workbench 现有能力的映射

| 能力 | 现有入口 | 本文件补什么 |
|---|---|---|
| 需求批准与可追溯 | `xander plan` 的 `--requirement` / `--requirement-ref` / `--ledger`；`decideNext` 的 `AWAITING_APPROVAL` | 角色与合同模板；需求变更规则 |
| 任务/委派契约 | `validateDelegation()`、`docs/COLLABORATION.md` | Reviewer 的只读边界与不新增门槛规则 |
| 独立审查 | `--reviewer` / `--implementer`；`NEEDS_INDEPENDENT_REVIEW` | 回执字段与 `reviewed_sha` 规则 |
| 证据模型 | `src/evidence.mjs`、`src/evidence-identity.mjs` | AC ↔ 证据 ↔ 候选的绑定写法 |
| 交接与恢复 | `src/handoff.mjs`、`xander status`、`SessionStart` hook | 进度层（L3）与断点恢复协议 |
| 停止条件 | `decideNext` 的 `STOP`、`STOP_REASONS` | 两轮整改上限与“通过即停”纪律 |
| 人工 Gate | `HUMAN_GATES`、`xander guard` | 角色权限矩阵与 Owner 决策点 |
| 回归资产 | `test/` 与项目原生测试 | 缺陷 → 测试/UAT 的转化规则 |

## 13. 两个可直接使用的启动提示词

**开发者会话**

> 读取项目规则、`CONTRACT-<ID>`、当前进度与基线 SHA。只实现合同内当前一张任务卡；先复现或写失败测试，再做最小变更，运行获批检查并保存命令/退出码/证据。不得修改已批准 AC、非目标或验收断言；不得推送、合并、部署。结束后按回执模板报告候选 SHA、证据、风险、阻塞与下一步。

**验收者会话**

> 你是独立 Reviewer，不修改业务实现。读取 `CONTRACT-<ID>`、原始需求与基线，检查 `candidate_sha`、真实 diff、实际测试与运行证据；逐项裁决 AC，先看规格符合性，再看工程标准，核对负例、测试变更与证据身份。只对合同内 AC 裁决；新问题只登记不扩范围。输出回执（含 `candidate_sha`、`reviewed_sha`、逐项证据、已知限制、下一步），并在矩阵原地更新。达到合同目标即停止。

## 14. 边界与未实现

- 本文与模板是**建议性契约**；宿主/项目规则优先，Workbench 不编排、不合并、不发布。
- 跨会话独立性的真正证据是隔离环境、独立权限与 Owner 复核，不是“两个不同字符串”。
- 未完成：双 Agent 真实试点、跨项目效率对比、验收矩阵的机器可读校验。没有真实记录前不报告效率提升百分比。
- 不因为本文件存在而新增 Skill、Runtime、数据库、管理界面或第二生命周期。
