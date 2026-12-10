# 真实项目试点 SOP：Spec → Skills → Harness → Bounded Loop → Demo

> 参考 [完整方法定义](AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md) 与 [固定上游来源](UPSTREAM-SOURCES.md)。这是**可复制的执行协议和练习模板**，不是已完成的真实交付案例。默认单人、单 Agent、单任务和最低权限；支持 Claude Code / Codex / OpenCode。真实运行证据必须留在产品仓，不要写入公开 Workbench。

> 设计侧先填写 [AI 原生产品与 Agent 架构设计模板](AI-NATIVE-PRODUCT-AGENT-DESIGN.md)，复用能力的沉淀按 [Skill Engineering Factory](SKILL-ENGINEERING-FACTORY.md) 处理。这里的试点不自动证明真实产品已可用。

## 0. 选择试点：一个能够运行的完整纵切片

**样例：知识库问答小型灯塔项目（合成场景，无客户数据）**

> 用户上传一份合法的示例文档，服务端建立索引，用户提交一个问题；模型给出有证据的回答和引用；证据不足时拒答；非授权用户不能访问其他人的文档。

- **范围**：简易 UI、API、认证/会话边界、数据存储、检索+引用、可控回答、测试与启动说明。
- **非目标**：多租户收费、复杂多 Agent、生产环境自动发布、真实客户文档或企业认证。
- **数据**：完全合成的公开测试文档；外部模型/API 若无批准与预算，仅以 Mock 测试，并将 real-provider 测试标 `NOT_RUN`。
- **Tier**：建议 B（交付验证）/ C（学习实验），Profile 为 `web + backend + ai-application + rag`，实际由 Workbench route 推导。
- **目标证据**：可重现的本地启动命令、固定版本、UI→API→检索→回答实际截图或集成测试、权限负例、失败恢复和成本说明；真实 provider 评测必须单独列证据。

## 1. 只读发现（Brownfield 必做；Greenfield 先立最小基线）

在 Workbench 仓库：
```bash
npm run verify
xander method
xander method sources
xander task feature --type=saas --tier=B
# 请用真实的类型/任务/Tier；下面的 target 仅占位
xander init ../your-project --profile saas,web,backend --tier B --dry-run
```

`init --dry-run` 默认只预览，不写目标。先在**目标产品仓**核验分支、HEAD/dirty、`AGENTS.md`/`CLAUDE.md`、许可、CI、已有测试、真实 run/test 命令、依赖/环境、数据许可；对已有工程可用 `npm run probe -- --target ../your-project --type saas` 只读探测，但它不会实际运行测试或理解业务代码。

**停机条件**：目标没有访问授权、当前事实不可核对、需操作真实客户/秘密数据、要求凭据或外部有副作用写入却未批准。先报 `BLOCKED`，不进入实现。

## 2. 最小 Spec 示例（仅新需求或缺少已批准规范时）

以下为新产品练习示例；已有批准的 Spec、原生任务或治理总账直接复用，不复制示例覆盖原需求。

```markdown
# SPEC-001 · 可引用的知识问答 MVP（草案）
source: ENGINEERING_HYPOTHESIS
owner: PENDING
target_repo: PENDING
base_sha: UNKNOWN
tier: B
scope: 上传示例文档、按权限检索、引用/拒答
non_goals: 生产认证、付费、自动扩容、多智能体
assumptions: provider、OCR、数据授权、并发规模均需复核

AC-01 Given 合法样例文档 When 上传并完成索引 Then UI 显示已可检索，后端能返回同一 document_id。
  evidence: 单测 + API/UI 集成检查；未执行 NOT_RUN
AC-02 Given 授权用户和索引文档 When 提问 Then 回答携带可追溯的文档引用。
  evidence: 集成测试；若使用 Mock，标明与真实模型评测分开
AC-03 Given 检索结果为空 When 提问 Then 系统按策略拒答而不是编造引用。
  evidence: 负例测试
AC-04 Given 用户 B When 查询用户 A 的私有文档 Then API 明确拒绝且不泄露文档片段。
  evidence: 跨身份/跨租户测试；不得只测 UI 隐藏按钮
AC-05 Given 服务端超时/上传失败 When 重试 Then 错误可观察且状态可恢复，无重复记录。
  evidence: 超时与幂等/恢复测试
AC-06 Given 本地依赖按 README 启动 When 从浏览器演示完整流 Then 可重现 UI→API→retrieval→response 流程。
  evidence: 启动命令、环境版本、截图/视频、日志、明确未测项

release_conditions: Owner 批准 + 真实部署身份 + rollback + 用户验收（当前未满足）
```

Spec 要么由真客户/负责人批准，要么继续以假设身份用于学习。不要将示例 AC 伪称产品完成度。

## 3. Tracer Tickets（每张都贯通可见功能链）

| Ticket | 依赖 | 纵向结果 | 负例与检查 |
|---|---|---|---|
| T-01 | 无 | UI 上传样例→API 校验→存储/索引状态→读取状态 | 越界类型/大小、重复上传、无认证 |
| T-02 | T-01 | UI 提问→API→授权检索→引用/拒答→结果显示 | 无命中、跨用户检索、Mock 与真实 Provider 分离 |
| T-03 | T-02 | 本地一键运行→集成与失败恢复→演示证据 | 断网/超时/重试、不可恢复失败、可观测回退 |

每卡必须具备：`ticket_id / accepted_AC / blocked_by / current_base_sha / scope_files / forbidden_actions / allowed_commands / tests_evals / evidence_artifacts / iteration_budget / stop_conditions / rollback / reviewer`。先验收 T-01，再处理 T-02；不能因前端看起来可用就声称纵切完成。

## 4. Harness 准备清单（在目标产品仓填写）

```yaml
# 仅是记录模板：不要把密钥或客户数据写进这里
task_id: T-01
branch: UNKNOWN
base_sha: UNKNOWN
dirty: UNKNOWN
agent: codex  # or claude-code / opencode
context:
  local_rules: [AGENTS.md, CLAUDE.md]
  spec: docs/specs/SPEC-001.md
  ticket: docs/plans/T-01.md
  relevant_tests: UNKNOWN
tools:
  allowed: [read, edit-scoped, run-approved-local-tests]
  forbidden: [deploy, push, secret-read, destructive-reset, external-write]
  external_network: DENIED_UNTIL_APPROVED
validation:
  commands: [] # 在目标产品仓复核后填入真实、可运行命令
  negative_tests: [unauthorized_read, invalid_upload]
  real_provider_eval: NOT_RUN
budget:
  active_tickets: 1
  no_new_evidence_retries_per_hypothesis: 2
  max_wall_clock: OWNER_TO_CONFIRM
  max_external_cost: OWNER_TO_CONFIRM
  stop_on: [permission_violation, repeated_unchanged_failure, scope_drift, missing_evidence]
evidence:
  commands_and_exits: []
  artifact_paths: []
  status: NOT_RUN
```

没有核实的命令填 `UNKNOWN`，不能把空命令清单当成已具备 Harness。高风险行为必须有实际的环境/工具限制，而非只靠语言承诺。

## 5. 单 Ticket 有界 Loop

```text
PREPARE: Owner 授权、任务 AC 固定、HEAD 基线、权限与测试入口已核实
REPRODUCE: 先得到失败 AC / 可复现输入（无测试接口则修复 Harness 或标阻断）
IMPLEMENT: 最小作用域写入（禁止超出 Ticket 范围）
VERIFY: 运行真实 check/test/eval；保存命令、退出码、版本与脱敏输出
REVIEW: Spec/AC 与 Standards/security 分开给证据
RECORD: 状态、diff、失败假设、剩余预算、待人工决定项
IF PASS: 准备 PR；不自动发布
IF FAIL + 新假设 + 预算: 同 Ticket 下一次尝试
IF FAIL 无新证据两次/越权/安全风险/预算用尽: STOP 并移交人类
```

**Loop 记录模板**（每次实际执行在原生 Ticket、已有治理总账或现有 PR/Issue 回执中填一条，不单独生成新报告；不填写就不能声明完成）：

| 字段 | 必填证据 |
|---|---|
| `attempt_id / ticket_id / base_sha / candidate_sha` | 真实 Git 指针；未提交用 diff 摘要 |
| `hypothesis + changed_assumption` | 解释本次与上次不同在哪里 |
| `command / exit_code / output_ref` | 实际执行，不抄示例 PASS |
| `AC_pass / AC_fail / AC_not_run` | 每个 AC 与具体命令/回执对应 |
| `standards_review / security_findings` | 单独独立评审，不能仅说 CI 绿 |
| `remaining_budget / stop_reason` | 达到 STOP 后不得自动继续 |

## 6. 给 Coding Agent 的真实项目启动提示词

> 在**目标产品仓**使用，不要在 Workbench 直接生成客户代码。只读首轮不要求授予全仓写权限。

```text
角色：真实全栈项目的受限 Coding Agent。仅执行当前获批准的一张 Tracer Ticket。
目标：根据项目本地 AGENTS.md/CLAUDE.md 与已批准的原生 Spec/任务或 Owner 指定治理总账工作；路径以目标项目实际约定为准。
方法入口：X-SuperPlay-Dev-Workbench/docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md
优先级：项目的安全/权限规则和现有测试事实 > 该方法指南 > 本提示词。

第一阶段只读：
1. 输出 repo、HEAD/dirty、AGENTS/CLAUDE、可复现命令、相关接口与风险；
2. 标明 FACT / ASSUMPTION / UNKNOWN；核实本轮授权，绝不读取或输出凭据；
3. 已有批准的 Spec/任务/治理总账时，直接读取原文件、固定 ID/AC、当前授权与依赖，恢复当前 Ticket；仅缺少批准规范的新需求才按所选上游形成最小 Spec/AC 和纵切 Ticket，不重做全景审计或新建平行总账；
4. 提议最小 Skills 与 Harness 反馈路径，说明第三方 Skills 是否真的安装/加载；
5. 如存在阻断点先汇报，不要写代码或调用有副作用工具。

只有当前 Ticket 已批准且权限/预算/测试入口明确后：
A. 复现或先写失败测试；B. 最小实现；C. 运行真实允许的验证；
D. 按风险与项目规则完成 Spec+Standards 双轴 Review（需要独立审查时交给非 writer 的 Reviewer），保存命令/退出码/证据；原地更新当前任务和跨阶段未关闭问题，不把阶段证据就绪等同于最终验收；
E. 若两次重复失败却无新假设、新证据，或出现越权、秘密、不可逆影响、成本超支，立刻 STOP。
无明确批准禁止自动 push/merge/deploy/付费/第三方安装/数据删除。
输出按 AC 列 PASS/FAIL/UNKNOWN/NOT_RUN 和下一步，绝不把 Mock/CI 成功冒充用户验收。
```

## 7. 灯塔项目实战验收（尚未执行）

- [ ] 产品仓真实 HEAD/dirty、项目规则、数据与权限已核实；基线证据入产品仓
- [ ] Spec 全部 AC 可测，负例覆盖越权/无命中/失败恢复；Owner 对范围作出决定
- [ ] T-01/T-02/T-03 每张有依赖、Scope、预算与 STOP 回执
- [ ] 最少一个完整 Harness 反馈路径已实际运行；Agent Skill 实际加载单独取证
- [ ] 至少一轮 Loop 真实运行并留失败/修改/验证/Review 的完整轨迹
- [ ] 真正的 UI→API→RAG→引用/拒答 demo；若无真实 provider，说明不足
- [ ] PR 有 exact base/head SHA、实际测试、未覆盖项、风险、回滚；未经授权不合并
- [ ] 若要发布/收费，额外检查平台资质、资金/隐私、部署回滚和消费者验收
- [ ] 第二项目复用后再考虑提升为通用 Skill/Pattern

**判定**：本页的发布仅能证明“有文档可用”。`NOT_RUN` 需逐项变为具有实际回执的状态；不能直接改为 `VERIFIED`。不要将外部招聘方的“选拔路演/每日淘汰”流程写作本 Workbench 的既有能力；如需练习，可在产品仓附加演示评分表，但成绩与正式 Offer 不可由代码自动推断。

## 真实应用闭环与试点验收（2026-12-07 增量）

本节为既有 Pilot 的补充，不声明已执行。先做一个存量治理试点与一个足够小的新产品纵切片；不先重构 Workbench、不新增框架。已在治理的项目保留原目标、任务 ID、状态及阶段门禁，不重新审计或生成第二套 Spec。真实业务材料存目标仓或私有证据目录，Workbench 仅沉淀脱敏经验。

### 最小可运行准备

在实际宿主确认 node -v、xander version、xander audit .、xander recommend，再按 README 选型查看 upstream plan；显式确认才安装。WSL/Windows 分别核实原生发现、调用、实际工作流，不以文件存在或静态检查替代。AI Hero 原生 grill-with-docs → to-spec → to-tickets → implement；Spec Kit constitution → specify/clarify → plan/checklist/tasks/analyze → implement/converge；按实际安装版本、host 语法使用。简单任务 direct、专项 specialist；一次只选一个。

### 试点覆盖与真实验收

- 原生 Spec/任务固定目标、非目标、AC、风险、预算和停止条件；至少一项需求有独立负例、真实命令、证据及审核责任。已有总账原地更新。
- 单 Ticket：基线 → 失败复现或测试 → 最小修改 → 实际检查 → 独立 reviewer → 记录。高风险验收集、断言、阈值不得被实现者擅改；Reviewer 检查测试变更及是否能捕获错误，必要时独立运行。没有日志、退出码、正确 SHA/环境不可标完成。
- 网站/SaaS 示例：注册登录（UI→API→DB→Session）、组织/租户与角色（独立越权负例）、核心业务（真实状态/失败恢复）、收费才加入支付/订阅与幂等回调、最终域名/HTTPS/真实部署/迁移/监控/回滚和用户使用。优先纵切片，不按前后端横切。小程序按微信登录、真机、体验版/平台审核及资质；APP 按设备及签名/商店要求；普通网站按需认证/数据；AI Overlay 额外真实 Provider、冻结 Eval、Oracle/Trace、安全与成本，不能绕过平台 Gate。详细复用 [SaaS](../routes/saas.md)、[小程序](../routes/mini-program.md)、[企业](../routes/enterprise.md)、[APP](../routes/app.md) 路线。
- 从 CODE_TESTED、CI_VERIFIED、STAGING_VERIFIED、RELEASED 到 CONSUMER_ACCEPTED 逐层留证。Mock 不证明真实依赖；构建成功不等于上线；必要时演练回滚及备份恢复。缺真实消费者验收则保持相应未验证状态。

### 效率实验与停止

用目标项目现有任务/证据记录采集：批准到验收耗时、每个已验收任务的人工中转次数、首次独立验收通过率（通过/已审）、虚假完成次数（自报完成被有效证据反驳）、未处置原始需求数、返工时间占比、交付后缺陷、复现到修复时间、真实用户完成路径。记录样本、范围、风险、时间窗、分母、环境及模型；仅可比任务与旧流程对照，不用假设的 20→5 次当实测。参考 DORA 交付速度与稳定性，不机械移植团队级指标。

试点初始 NOT_RUN。成功标准：一个存量治理范围逐 ID 对账且按批准条件停止；一个小型新产品至少一条真实用户路径从需求、代码、独立测试到约定发布/验收；记录失败、残余风险与实测效率。先验证已有流程，仅对实际反复阻断的缺口提出最小自动化改进；不建设通用 Loop Runner、编排平台、Skills 管理器或第二状态机。

### PR #61 缺陷治理试点回执（2026-12-10，脱敏）

本轮对两个存量试点仓只做只读对照，没有修改其工作区与开发分支。对照组为修复前 Workbench（`15533b5`），实验组为 PR #61 候选（SHA 与 CI 见 PR #61 回执）。

- 原始发现：独立审查只看路线是否列出 review 阶段；导入声明齐全被当成完成；上游 ahead/behind 缺失或命令失败时被读成 0/0；已批准存量任务因缺少固定 brief 文件名从 intake 重启，且 requirement-ref 被当成任务状态输入。
- 根因：审查门禁按阶段位置而非风险 / Tier / 发布门禁判断；声明结构与验收证据共用完成语义；Git 诊断缺少显式未知态；存量恢复未区分“已有权威记录”和“没有任务输入”。
- 修复前实际结果（两仓一致）：`plan` 从 intake 开始，上游诊断缺失，只给 requirement-ref 时仍显示可执行；issue 导出只补 `nativeTask`，不证明任务已完成。
- 修复后实际结果：批准的存量任务从 verification 续跑（`EXISTING_APPROVED_RESUME`）并明确 `REQUIREMENT_REF_NOT_TASK_INPUT`；上游只报本地已知引用（`UNKNOWN_LOCAL_REF_ONLY`），仅落后时提示本地缺失不等于上游缺失；导入声明停在 `DECLARATIONS_RECORDED`，`consumerAccepted` 恒为 false。
- 独立审查：首轮对 `ef64054` 判定 FAIL（低风险任务可绕过 Tier 要求的审查、测试断言过宽）；实现者修复后，独立执行者第二轮对 `2bece4e` 复核为 PASS（规格与负例均通过）。
- 仍未验证：Workbench 不拥有跨仓编排、聊天记录理解、真实宿主 Skill 原生调用与个人表达风格验收；这些保持未完成或 `OWNER_UAT_REQUIRED`，不以静态检查代替。
- 成本观察：本轮没有新增并行工作流或任务状态机；新增内容为上游诊断测试场景、审查门禁边界测试和两处缺失提示语义。没有可比的效率百分比，故不报告。
- 可复用经验：审查门禁以风险 / Tier / 发布门禁为准；声明与验收是两个证据层；Git 诊断失败必须显式未知；存量恢复先找权威记录，再讨论补充材料。

## 日常工件卫生检查（嵌入现有阶段，不新建治理阶段）

- Planning：只选当前 Ticket 的必要文件与文档；明确本轮 AC、允许范围、相关信任边界、已有权威入口，说明新增依赖/抽象/规则的真实理由。小任务无需新报告。
- Implementation/Verification：聚焦最小充分变更；运行受影响测试，检查重复/无关代码、无效配置、生成物与临时脚本，保留必要回归及安全控制；清理与行为变更可分别提交。
- Review：独立审核新增文件/代码/测试/文档/配置/依赖是否有必要；检查动态消费者、异常语义、测试有效性与文档准确性。超范围则退回，不默认要求全面清理。
- Release：按主方法收口 Spec/plan/tasks、问题/审计报告和证据，更新当前权威知识，归档历史与保全必要原始数据，验证链接/版本/恢复；未完事项保持原 ID。真实发布与用户验收仍按既有 Gate。
- Operation/Postmortem：由实际事件触发减法，例如重复问题、文档冲突、依赖退役、存储成本、错误/告警、发布后缺陷或里程碑结束；清理候选并入既有 tracker，优先少量高收益项，有界执行/回归/停止。没有实质问题不例行全仓审计，不在后台自动删除。

完成当前 Ticket 的卫生检查可在现有 PR/Issue 回执加一行：必要新增/已更新权威/已归档或删除候选/证据保留/未处理风险；适用项引用原始证据，不适用注明原因。不要为卫生检查新增专用报告。衡量：活跃过时或冲突权威数、未处置原始 AC/发现数、每个验收任务无关文件/反复返工、测试有效性、依赖/配置真实消费者、有效证据可恢复率、存储和真实运行成本；代码/文档数和行数仅辅助观测，不设删除比例 KPI。先在既定存量治理及新产品试点中验证，再决定是否需要机械化规则；当前尚 NOT_RUN，不宣称自动减法已实现。
