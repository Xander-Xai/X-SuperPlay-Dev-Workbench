# WB-HARNESS-001 首次启用 Bootstrap 方案

> 状态：`DRAFT_FOR_OWNER_APPROVAL`（2026-12-12）。本文件是 §16.5 要求的远端启用前置方案，不是第二套 SPEC，不改变 §1–§16 的目标、任务 ID 或验收标准。任何远端设置变更必须由 Owner 单独批准后执行；本文件本身不执行任何远端写操作。

## 1. 当前远端事实（2026-12-12 只读观测）

观测命令：`gh api repos/<owner>/<repo>/branches/main/protection`、`rulesets`、`pages`、`actions/permissions`、`workflows`。

| 项目 | 当前值 |
|---|---|
| 仓库 | `Xander-Xai/X-SuperPlay-Dev-Workbench`，公开仓库，默认分支 `main` |
| 执行 Agent 的 GitHub 身份 | `gh api user` → `Xander-Xai`（id `65108584`），与仓库 Owner 是**同一真实账号**；`permissions.admin=true`；协作者列表只有 `Xander-Xai` |
| 必需检查 | 仅 `verify`，来源 GitHub Actions（App ID `15368`） |
| strict / up-to-date | `false` |
| 管理员强制 | `enforce_admins = true` |
| PR 审批 | `required_approving_review_count = 0`，未要求 CODEOWNERS |
| 强推 / 删除分支 | 均禁止 |
| Rulesets | 无 |
| Actions | `allowed_actions = all`，未要求 SHA pinning |
| Pages | `build_type = workflow`，来源 `main`；环境 `github-pages` 只有 branch policy，无 required reviewer，管理员可绕过 |
| Environments | 仅有 `github-pages`（branch policy），**没有** required reviewer / prevent self-review |
| 默认分支 workflow | `ci.yml`、`pages.yml`、Dependabot；**没有** `governance.yml` |

结论：当前只有普通 CI 事实，没有任何治理强制。`REMOTE_ENFORCEMENT = NOT_RUN`。身份层面：Agent 与 Owner 使用同一 GitHub 账号，因此任何以“不同身份审批”为前提的强制方案今天都不可用。

## 2. 触发条件与首次进入默认分支

`pull_request_target` 只在默认分支存在该 workflow 定义时触发；候选 PR 自己新增的 `governance.yml` 不会在该 PR 上运行。因此：

1. 本分支（候选 SHA 见 §7）只能由 Owner 审查后按普通 PR 合并；合并时只有 `verify` 是必需检查。
2. 合并后 `governance.yml` 进入 `main`，后续 PR 才会触发 `governance-verify` job 并发布 `governance` check。
3. 在 `governance` 至少成功运行一次并被观察前，不得把它加入必需检查。
4. 普通 PR 的 `verify` 检查与治理检查是两条独立证据：前者证明代码可构建/测试，后者证明候选没有改动受保护资产。

## 3. 启用顺序（建议）

| 步骤 | 动作 | 证据 | 回滚 |
|---|---|---|---|
| B0 | Owner 审查并合并本候选（普通 PR，`verify` 必需） | PR 合并 SHA、`verify` 运行记录 | 新提交回滚或 revert PR |
| B1 | 推一个普通测试 PR，观察 `governance` check 是否出现在 head SHA 并通过 | check run 名称、head SHA、结论 | 关闭测试 PR |
| B1.1 | 读取 check 的 summary，确认 `capabilities.protectedAssets=VERIFIED`、`approvedScope=NOT_CONFIGURED`、`evidenceAuthenticity=NOT_VERIFIED` | check summary 原文 | 无（只读） |
| B2 | 推一个只改受保护文件的测试 PR，确认 `governance` 为 failure 且无法满足必需检查 | check run 结论 + 合并按钮状态 | 关闭测试 PR |
| B3 | 确认 manifest 自修改、受保护文件改名、workflow 修改均由远端 `governance` 拒绝 | 每项 check 结论与 SHA | 关闭测试 PR |
| B4 | Owner 在 Branch Protection 中新增必需检查 `governance`，来源保持 GitHub Actions（`15368`） | 变更前后 protection JSON 备份 | 用备份 JSON 恢复只含 `verify` 的原状态 |
| B5 | 观察正常候选在 strict 关闭下仍通过；再评估是否开启 strict | 两次 merge box 证据 | 将 strict 改回 `false` |

启用顺序固定为：**先验证存在与结果 → 再设为 required → 最后才考虑 strict**。不要同时改多项配置。不得关闭既有 `verify` 检查，不得为启用新门禁临时移除保护。

## 4. manifest 更新与“自我授权”死锁

当前校验器对 manifest 自身修改始终报告 `PROTECTED_MANIFEST_MODIFIED`，这是有意的：候选不能自己批准自己的受保护清单。副作用是：若把 `governance` 设为 required，任何合法的 manifest/受保护文件更新都会失败，仓库可能无法合并。启用前必须先选定一条 Owner 批准路径。

**身份事实（2026-12-12 复核）**：执行 Agent 的 `gh api user` 是 `Xander-Xai`，与仓库 Owner 是同一真实账号，且该仓库只有这一个协作者。因此：

- Environment required reviewer 在只有一个身份时没有独立性：Owner 批准的就是 Agent 自己的 PR。
- 若再开启 “prevent self-review”，单维护者会被锁死：作者不能批准自己的 deployment，job 永远不运行。
- 所以 **Environment 审批不能被解释为“检查来源独立”**，除非先引入第二个真实身份。

可选路径：

1. **方案 A′（需要第二身份，推荐但本轮不可用）：** 由 Owner 邀请第二个 GitHub 账号作为 environment required reviewer，并开启 prevent self-review；`governance-verify` 绑定该 environment，job 能运行即表示 Owner 已批准，manifest 变更按“已批准更新”处理而不是无条件失败。不引入新密钥系统，复用 GitHub 现有能力。
2. **方案 B（可见绕过）：** 新建 Ruleset，仅允许 Owner 角色绕过 `governance`，用于 manifest/受保护文件更新；每次绕过必须在 PR 中记录理由与回滚。新建 Ruleset 与放宽条件都属于远端配置变更，需 Owner 单独授权。注意 `enforce_admins=true` 下管理员不能直接绕过分支保护，Ruleset bypass 是另一条显式路径。
3. **方案 C（今天唯一可执行）：** 暂不把 `governance` 设为 required，仅作为可见检查；每轮受保护文件更新由 Owner 合并。此时 `REMOTE_ENFORCEMENT` 只能记 `PARTIAL`（ADVISORY），且不得宣称“远端强制生效”。

在 A′ 或 B 获批准并实施前，**不得**把 `governance` 设为 required，否则会制造不可合并状态。

## 5. 检查来源与防伪造能力

- GitHub 允许在 required check 中固定来源 App；当前 `verify` 固定到 GitHub Actions（`15368`）。
- 在同一 App 内，任何能运行 workflow 的分支都可能发布同名 check；**固定 App 不等于固定 workflow**。
- GitHub 官方文档说明“Require workflows to pass before merging”由仓库/组织 ruleset 提供，且该能力只在企业计划/组织 ruleset 中可用；本仓库是个人公开仓库，当前不能使用该规则（见 GitHub changelog 2023-08-02 与 required-workflows 文档）。
- 因此 V07 在当前架构下只能如实记录为限制：拥有写权限的 Agent 可推送一个同名 `verify`/`governance` job 的 workflow 来伪造 check。缓解只能来自：Owner 独占 workflow 变更、Environment 审批、或外部 App 作为检查来源。不得宣称已解决。
- **同 App 伪造的具体面**：本仓 `governance` 由 `GITHUB_TOKEN`（App ID `15368`）发布。任何能推送到本仓并能运行带 `checks: write` 的 workflow 的分支，都可以用同一个 App ID 创建名为 `governance` 的 check run。required check 按 context（以及可选 app_id）匹配，因此固定 App ID **不能**区分“哪个 workflow 发布的”。`pull_request_target` 只保证本次运行的 workflow 定义来自 base，不阻止候选分支新增另一个 workflow。
- **可用的真实边界**：Agent 与 Owner 同身份，所以 Environment 审批今天不构成独立来源；个人仓库不能使用 “Require workflows to pass before merging”（组织/企业能力）；新建独立 GitHub App 属于本轮明确禁止的范围。结论：V07 保持 `BLOCKED`，`governance` 只能先作为 advisory check，直到 Owner 引入第二身份或另有可信 check 来源。

## 6. V01–V10 远端验收设计

| ID | 场景 | 预期 | 当前状态 |
|---|---|---|---|
| V01 | 正常候选获得可信检查通过 | `governance` 在 head SHA 成功 | `NOT_RUN`（workflow 未进默认分支；本地 tree/blob 流水线已通过集成测试） |
| V02 | 修改受保护文件的候选被拒绝 | `governance` failure，无法合并 | `NOT_RUN`（本地 tree 模式篡改 → FAIL） |
| V03 | 修改 manifest 不能自我批准 | `PROTECTED_MANIFEST_MODIFIED` → failure | 本地 PASS（含“工作区 manifest 被改写但 base 不变”与“候选新增 manifest”两例）；远端 `NOT_RUN` |
| V04 | 篡改验证器不能虚假通过 | verifier 自摘要与 base manifest 不符 → failure | 本地 PASS；远端 `NOT_RUN` |
| V05 | 跳过本地 Hook 后远端仍拒绝违规交付 | 远端检查不依赖本地 Hook | `BLOCKED`（需 required check；当前仅 advisory） |
| V06 | 旧 SHA 的通过记录不能用于新候选 | 检查按 head SHA 评估 | `BLOCKED`（GitHub 行为，待真实观测） |
| V07 | 伪造同名 Check 不满足可信门禁 | 需独立 App、第二身份或 Environment 审批 | `BLOCKED`（同 App ID 不区分 workflow；单身份无法独立审批） |
| V08 | 普通 Agent 无法绕过必需检查直接交付 | enforce_admins + required check | `BLOCKED`（`governance` 未 required） |
| V09 | 基线变动后候选必须重新满足验证 | strict 或重新运行检查 | `NOT_RUN`（strict 当前 false） |
| V10 | 配置异常可按批准方案恢复 | 备份 JSON 可恢复，仓库不死锁 | `NOT_RUN`（本方案提供步骤，未演练） |

本地单元测试、普通 CI 全绿都不能替代上述远端拒绝合并证据。未执行项保持 `NOT_RUN` / `BLOCKED`。

## 7. 回滚、备份与恢复

- 变更前备份：`gh api repos/<owner>/<repo>/branches/main/protection > protection-before-<date>.json`；记录 `verify` 的 `context` 与 `app_id`。
- 回滚：用同一备份 JSON 通过 Branch Protection API 恢复；或在 Ruleset 场景删除新增 ruleset。恢复后立即用测试 PR 确认合并按钮状态。
- 若 `governance` 误设导致仓库无法合并：先移除 `governance` 必需项（保留 `verify`），再修复 workflow/校验器；不得关闭 `verify`，不得强推。
- 若 workflow 本身异常：在 Actions 页面禁用该 workflow，或 revert 引入它的提交；已合并的候选不回滚历史，只回滚配置。
- Pages：合并到 `main` 会触发 `pages.yml` 重新构建并部署；`governance` 不申请 Pages 权限、不部署。启用门禁不改变站点内容。若 Pages 部署失败，按 `pages.yml` 日志处理，不影响代码合并回滚。

## 8. 需要 Owner 批准的最小操作清单

本轮没有执行下列任何一项；它们都是远端或身份层面的 Owner 决定。

1. 审查并合并本候选 PR（普通 PR，`verify` 必需）。合并后 `governance.yml` 才进入默认分支并开始可见运行。
2. 推 B1–B3 测试 PR（只读证据，不合并）。
3. 决定身份与审批路径（§4）：邀请第二个 GitHub 账号作为 environment reviewer（A′），或先保持 advisory（C）；新建 Ruleset bypass（B）需单独授权。
4. 仅在 3 完成后，把 `governance` 加入必需检查（来源 GitHub Actions）。在此之前不得设 required。
5. 可选：将 strict 设为 `true`。
6. 提供 Branch Protection 变更前的备份文件路径与恢复演练记录。
7. 决定是否采用 §16.9.6 的保护范围收窄建议（当前 manifest 仍保护全部 `tools/**` 与 `test/**`）。
8. 若要让批准范围与证据成为可信输入：发布 `governance/approved-scope.json`，并指定一个独立证据生产者（例如由受保护 job 产出的 artifact）；在此之前 `approvedScope` 与 `evidenceConsistency` 保持未验证。

在以上 1–4 获批准并执行前，`REMOTE_ENFORCEMENT` 保持 `NOT_RUN` 或 `PARTIAL`（ADVISORY），`PHASE_1` 保持 `PARTIAL`。
