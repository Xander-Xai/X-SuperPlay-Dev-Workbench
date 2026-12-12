# WB-HARNESS-001 首次启用 Bootstrap 方案

> 状态：`DRAFT_FOR_OWNER_APPROVAL`（2026-12-12）。本文件是 §16.5 要求的远端启用前置方案，不是第二套 SPEC，不改变 §1–§16 的目标、任务 ID 或验收标准。任何远端设置变更必须由 Owner 单独批准后执行；本文件本身不执行任何远端写操作。

## 1. 当前远端事实（2026-12-12 只读观测）

观测命令：`gh api repos/<owner>/<repo>/branches/main/protection`、`rulesets`、`pages`、`actions/permissions`、`workflows`。

| 项目 | 当前值 |
|---|---|
| 仓库 | `Xander-Xai/X-SuperPlay-Dev-Workbench`，公开仓库，默认分支 `main` |
| 必需检查 | 仅 `verify`，来源 GitHub Actions（App ID `15368`） |
| strict / up-to-date | `false` |
| 管理员强制 | `enforce_admins = true` |
| PR 审批 | `required_approving_review_count = 0`，未要求 CODEOWNERS |
| 强推 / 删除分支 | 均禁止 |
| Rulesets | 无 |
| Actions | `allowed_actions = all`，未要求 SHA pinning |
| Pages | `build_type = workflow`，来源 `main`；环境 `github-pages` 有 branch policy，管理员可绕过 |
| 默认分支 workflow | `ci.yml`、`pages.yml`、Dependabot；**没有** `governance.yml` |

结论：当前只有普通 CI 事实，没有任何治理强制。`REMOTE_ENFORCEMENT = NOT_RUN`。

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
| B2 | 推一个只改受保护文件的测试 PR，确认 `governance` 为 failure 且无法满足必需检查 | check run 结论 + 合并按钮状态 | 关闭测试 PR |
| B3 | 确认 V03/V04/V05 的负例（manifest 自修改、验证器篡改、跳过本地 Hook）均由远端拒绝 | 每项 check 结论与 SHA | 关闭测试 PR |
| B4 | Owner 在 Branch Protection 中新增必需检查 `governance`，来源保持 GitHub Actions（`15368`） | 变更前后 protection JSON 备份 | 用备份 JSON 恢复只含 `verify` 的原状态 |
| B5 | 观察正常候选在 strict 关闭下仍通过；再评估是否开启 strict | 两次 merge box 证据 | 将 strict 改回 `false` |

启用顺序固定为：**先验证存在与结果 → 再设为 required → 最后才考虑 strict**。不要同时改多项配置。不得关闭既有 `verify` 检查，不得为启用新门禁临时移除保护。

## 4. manifest 更新与“自我授权”死锁

当前校验器对 manifest 自身修改始终报告 `PROTECTED_MANIFEST_MODIFIED`，这是有意的：候选不能自己批准自己的受保护清单。副作用是：若把 `governance` 设为 required，任何合法的 manifest/受保护文件更新都会失败，仓库可能无法合并。启用前必须先选定一条 Owner 批准路径：

1. **方案 A（推荐，复用宿主能力）：** 给 `governance-verify` job 绑定一个受保护 Environment（required reviewer = Owner，禁止 self-review）。job 只有在 Owner 批准后才运行；校验器可把“manifest 变更”作为需要该批准的变更，而不是无条件失败。实施时只需在 workflow 中读取 job 已获批准的事实（job 能运行即已批准），不引入新密钥系统。
2. **方案 B（可见绕过）：** Ruleset 仅允许 Owner 角色绕过 `governance`，用于 manifest/受保护文件更新；每次绕过必须在 PR 中记录理由与回滚。该绕过是 Owner 决策，不是 Agent 可用的常规路径。
3. **方案 C（维护窗口）：** 暂不把 `governance` 设为 required，仅作为可见检查；每轮受保护文件更新由 Owner 合并。此时 `REMOTE_ENFORCEMENT` 只能记 `PARTIAL`。

在方案 A 或 B 获批准并实施前，**不得**把 `governance` 设为 required，否则会制造不可合并状态。推荐 A；B 仅作为过渡。

## 5. 检查来源与防伪造能力

- GitHub 允许在 required check 中固定来源 App；当前 `verify` 固定到 GitHub Actions（`15368`）。
- 在同一 App 内，任何能运行 workflow 的分支都可能发布同名 check；**固定 App 不等于固定 workflow**。
- GitHub 官方文档说明“Require workflows to pass before merging”由仓库/组织 ruleset 提供，且该能力只在企业计划/组织 ruleset 中可用；本仓库是个人公开仓库，当前不能使用该规则（见 GitHub changelog 2023-08-02 与 required-workflows 文档）。
- 因此 V07 在当前架构下只能如实记录为限制：拥有写权限的 Agent 可推送一个同名 `verify`/`governance` job 的 workflow 来伪造 check。缓解只能来自：Owner 独占 workflow 变更、Environment 审批、或外部 App 作为检查来源。不得宣称已解决。

## 6. V01–V10 远端验收设计

| ID | 场景 | 预期 | 当前状态 |
|---|---|---|---|
| V01 | 正常候选获得可信检查通过 | `governance` 在 head SHA 成功 | `NOT_RUN`（workflow 未进默认分支） |
| V02 | 修改受保护文件的候选被拒绝 | `governance` failure，无法合并 | `NOT_RUN` |
| V03 | 修改 manifest 不能自我批准 | `PROTECTED_MANIFEST_MODIFIED` → failure | 本地单元测试 PASS；远端 `NOT_RUN` |
| V04 | 篡改验证器不能虚假通过 | 受保护 digest 不符 → failure | 本地单元测试 PASS；远端 `NOT_RUN` |
| V05 | 跳过本地 Hook 后远端仍拒绝违规交付 | 远端检查不依赖本地 Hook | `BLOCKED`（需 required check） |
| V06 | 旧 SHA 的通过记录不能用于新候选 | 检查按 head SHA 评估 | `BLOCKED`（GitHub 行为，待真实观测） |
| V07 | 伪造同名 Check 不满足可信门禁 | 需独立 App 或 Environment 审批 | `BLOCKED`（当前权限无法保证） |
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

1. 合并本候选 PR（普通 PR，`verify` 必需）。
2. 推 B1–B3 测试 PR（只读证据，不合并）。
3. 采纳 §4 的方案 A 或 B，并授权对应配置变更。
4. 将 `governance` 加入必需检查（来源 GitHub Actions）。
5. 可选：将 strict 设为 `true`。
6. 提供 Branch Protection 变更前的备份文件路径与恢复演练记录。

在以上 1–6 获批准并执行前，`REMOTE_ENFORCEMENT` 保持 `NOT_RUN` 或 `PARTIAL`，`PHASE_1` 保持 `PARTIAL`。
