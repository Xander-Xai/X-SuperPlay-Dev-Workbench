# SPEC-WB-BROWNFIELD-PILOT-REMEDIATION · 存量复杂项目试点缺陷闭环规格

- **Spec ID**: `SPEC-WB-BROWNFIELD-PILOT-REMEDIATION`
- **日期**: 2026-12-10
- **状态**: `INTEGRATED_ONTO_MAIN_PENDING_VERIFY`（基于 `origin/main@1e984b0e` [PR #61] 重锚并协调集成；保留 `WB-F01`–`WB-F06` 与 PR #61 全部门禁语义，公开历史已去敏）
- **原基线 SHA (`main`)**: `15533b574e698280046f544fc51601f8117d301e`
- **集成基线 SHA (`origin/main`)**: `1e984b0ed21cbbeee79b01a28cdf4723078dc2a8`（PR #61）
- **集成分支与工作树**: `fix/brownfield-pilot-integration` @ `<isolated-worktree>`
- **PR #61 对照**: PR #61 (`fix/pilot-defect-gates-20261210` @ `1e984b0e`，处理非 review 路线独立审查、`DECLARATIONS_RECORDED`、`target.upstream` 新鲜度、`EXISTING_APPROVED_RESUME`、Doctor CRLF 兼容；**未解决 `WB-F01`–`WB-F06`**，现已在本分支双向协调保留)
- **上位规范与边界**: [AGENTS.md](../../AGENTS.md)、[ARCHITECTURE.md](../ARCHITECTURE.md)、[AGENT_ENTRY.md](../AGENT_ENTRY.md)、[CLI_REFERENCE.md](../CLI_REFERENCE.md)、[BROWNFIELD-ENGINEERING.md](../methods/BROWNFIELD-ENGINEERING.md)、[PROJECT-PILOT.md](../methods/PROJECT-PILOT.md)

---

## 1. 目标、非目标与公开仓边界

### 目标
在严格遵守零运行时依赖、不新增第二套生命周期/任务数据库、不削弱任何安全/证据/审批门禁的前提下，闭环修复复杂存量项目试点暴露的 `WB-F01`–`WB-F06` 缺陷与文档脱节，提升 Workbench 对存量 Python/非移动端项目、`xander audit`、`xander plan` 契约与文档的真实可用性。

### 非目标（严格禁止）
- 不引入第三方运行时 npm/Python 依赖；不构建通用 Loop Runner、Agent Runtime 或第二套任务数据库。
- 不削弱 `security.secret_scan`、`STALE_EVIDENCE`、`DIRTY_TARGET_EVIDENCE`、`NEEDS_INDEPENDENT_REVIEW`、`OWNER_DECISION (LEDGER_UNVERIFIED)` 等信任门禁；不对 `tests/`/`fixtures/`/`docs/` 做一刀切密钥豁免。
- 不用正则将任意 Markdown 总账复选框推断为 `VERIFIED` 或 `COMPLETE`。
- **公开仓库脱敏边界**：本文件、测试夹具及代码注释中严禁包含任何目标业务项目的私有任务、聊天记录、数据库内容、生产日志、真实凭证或私有治理细节；仅使用完全合成、脱敏的测试夹具。
- 不修改主仓 `main` 工作树，不推送远端、不建 PR、不合并分支、不安装未授权技能或依赖。

---

## 2. WB01 复现与去重分类（对照 `15533b57` 与 PR #61 `7dc3cf2a`）

| Finding | 类型判定 | `15533b57` 实测复现 | PR #61 是否已解决 | 根因定位 |
|---|---|---|---|---|
| **WB-F01** | **REAL_BUG**（代码+契约语义） | 对含 `ENGINEERING_PROFILE.yaml`（`language: python`, `profiles: []`）与 `pyproject.toml` 的合成 Python 仓运行 `xander plan --type app --json`，输出 `route.stack="flutter"`, `route.profiles=["mobile","flutter","backend"]`；`project-probe.mjs --type app` 输出 `suggestions.stack=null` 但 `suggestions.profiles=["mobile","flutter","backend"]`。 | 否 | `tools/agent-cli.mjs` 未读取目标 `ENGINEERING_PROFILE.yaml` 与语言/栈标记；`src/routing.mjs` 无条件回退 `DEFAULT_STACK[type]`（`flutter`）与 `TYPES[type].profiles`；`tools/project-probe.mjs` 未在无移动栈标记时抑制 `TYPES.app.profiles` 强制注入，且契约未区分 `observed` 与 `suggested` 路由。 |
| **WB-F02** | **DOC_GAP**（契约文档缺口） | `docs/CLI_REFERENCE.md` 与 `docs/AGENT_ENTRY.md` 仅列出 `items[].state` 与 `identities:[...]` 占位，未写明 `identities[]` 5 必填字段（`kind`/`algorithm`/`digest`/`sourceCommit`/`locator`）、`items[]` 必填字段（`stage`/`kind`/`layer`/`state`/`command`/`result`/`artifact`）、合法枚举集及最小有效/过期/非法 JSON 示例。 | 否 | 校验规则已在 `src/evidence.mjs` 与 `src/evidence-identity.mjs` 正确实现，但文档未同步公开 Schema 与 CLI 可验证示例。 |
| **WB-F03** | **REAL_BUG**（4 项 `xander audit` 探测缺陷） | ① 合成测试夹具若无安全注释在 `tests/` 触发 `security.secret_scan: FAIL`（Exit 2），需区分可审计测试合成注解与真正/植入测试负例；② `evals.present` 仅看 `aiProfiles` 与固定目录名，对无 AI profile 但含评测脚本/数据集的存量仓返回 `NOT_APPLICABLE`；③ `docs.freshness` 仅查 `STATE.md`/`current-state.md`，忽略 `STATUS.md`/`docs/implementation/STATUS.md`；④ `db.migrations` 仅查固定迁移目录，忽略实际 DB 使用信号并一律返回 `NOT_APPLICABLE` 而非诚实 `UNKNOWN`。 | 否 | `tools/xander.mjs` `buildAudit()` 中 4 项静态规则覆盖不足：`SECRET_RULES` 缺测试路径可控合成注解机制且不可绕过；`evals.present`、`docs.freshness`、`db.migrations` 缺存量模式识别与“有信号但未识别时返回 `UNKNOWN`”语义。 |
| **WB-F04** | **REAL_BUG**（路由规则不对称） | 运行 `xander plan --task investigation --requirement approved --requirement-ref R1 --json`（未传 `--scope small`）返回 `workflow="ai-hero"`、`decision.type="EXTERNAL_BLOCKED"`。 | 否 | `src/oss-first.mjs:210` 写死 `input.scope === "small" ? "direct" : "ai-hero"`，与 `bug` 任务（默认 `direct`，仅高风险/大范围升级）不对称；低风险只读调查未识别 `--risk low` 或缺省 `scope`。 |
| **WB-F05** | **ALREADY_SUPPORTED + DOC_GAP**（路径解析已对齐，文档与边界用例缺失） | 在 `15533b57` 实测 `xander plan ... --issues <private-evidence-dir>/ext-issues.json` Exit 0，`nativeTask.mechanism="issue-tracker"`。`tools/agent-cli.mjs:118` 与 `:187` 均调用 `resolve(target, ...)`，已同时支持相对目标路径与仓外绝对路径。 | 否 | `docs/AGENT_ENTRY.md:44`、`docs/CLI_REFERENCE.md:112` 与 `planUsage()` 仅写 `--issues` “路径相对目标”，未同步说明绝对路径与统一错误处理；缺多路径边界单测（相对、跨盘绝对、缺失、目录、非法 JSON）。 |
| **WB-F06** | **DESIGN_BOUNDARY_ACCEPTED + MINOR_ENHANCEMENT** | `xander status` 不读自定义总账；`xander plan --ledger <file>` 返回 `nativeTask.totals={done:0,pending:0,blocked:0}` 与 `OWNER_DECISION (LEDGER_UNVERIFIED)`。 | 否 | 按架构边界 `plan` 不应将任意 Markdown `[x]` 解析为 `VERIFIED` 或建立第二任务库；可通过复用 `--issues` 结构化导出获取机器计数，并在 `requirement.ledger.summary` 补充只读结构元信息（行数、字节数、标题目录、`authoritative: false`、`verifiedInferred: 0`），同时严格保留 `LEDGER_UNVERIFIED`。 |

---

## 3. WAC01–WAC12 验收覆盖映射

| 验收维度 | 对应任务 / Finding | 预期验收目标（候选需满足） |
|---|---|---|
| **WAC01** CLI 实际可用性 | WB01, WB03, WB06, WB08 | `xander` 与 `project-probe` 离线全命令可运行；`CLI_REFERENCE.md` / `AGENT_ENTRY.md` 与实际 Schema/路径行为 100% 一致。 |
| **WAC02** 存量项目理解与恢复 | WB02 (WB-F01), WB07 (WB-F06) | 准确读取 `ENGINEERING_PROFILE.yaml` 与语言标记，分离 `observed` 栈与建议 `route`；`--ledger` 输出只读结构摘要且不新建第二任务库。 |
| **WAC03** 工作流选择合理性 | WB05 (WB-F04) | 低风险/默认只读 `investigation` 路由至 `direct`；高风险/大范围仍路由 `ai-hero`；离线确定性 eval harness 准备可走有界路线且不放松 AI `eval` 风险门禁。 |
| **WAC04** 需求与任务防漂移 | WB07 (WB-F06), WB09 | 保留 `--requirement-ref`、`--ledger` 指针与 `OWNER_DECISION (LEDGER_UNVERIFIED)` 阻断提前 `COMPLETE`。 |
| **WAC05** 证据与候选身份 | WB03 (WB-F02), WB08, WB09 | 严格保留 `sourceCommit`、`sha256`、dirty worktree、`IMPORTED_NOT_TRUSTED` 门禁，文档示例与 CLI 实测一致。 |
| **WAC06** 依赖与恢复 | WB06 (WB-F05), WB08, WB09 | `--issues` 与 `--evidence` 统一支持相对/绝对/Windows 跨盘路径并在缺失/目录/格式错误时 fail-closed（Exit 2）。 |
| **WAC07** 独立审查机制 | WB09 | 写者（`@wb-spec-dev`）与审者（`@wb-reviewer`）严格分离，保留 `NEEDS_INDEPENDENT_REVIEW` 门禁。 |
| **WAC08** 人类 Gate | WB07, WB08, WB09 | 保留 `OWNER_DECISION`、`EXTERNAL_BLOCKED` 与 `permissions.humanGates`，不自动授权发布或跳过人工审查。 |
| **WAC09** 停止机制 | WB08, WB09 | 保留 `BUDGET_EXHAUSTED`、`NO_PROGRESS`、`COMPLETE` 及未关闭任务不误报 `COMPLETE`。 |
| **WAC10** 真实任务指导效果 | WB08, WB09 | 本轮修复自身遵循 `Spec -> Contract -> Implement -> Verify -> Independent Review -> G02 Comparison` 闭环。 |
| **WAC11** 上游原生工作流 | WB05, WB09 | 未安装 `ai-hero`/`spec-kit` 时保持 `NOT_INSTALLED` / `EXTERNAL_BLOCKED`，不私自安装或伪造调用。 |
| **WAC12** 实际工程效率 | WB09 | G02 前后对比实测记录摩擦消除项与测试耗时，不编造效率百分比。 |

---

## 4. 任务契约（Full Task Contracts · WB01–WB09）

```yaml
- task_id: WB01
  requirement_ids: [WB-F01, WB-F02, WB-F03, WB-F04, WB-F05, WB-F06, WAC01, WAC02]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#2
  priority: P0
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "在 main 15533b57 基线及 PR #61 兄弟分支上逐项复现 WB-F01..WB-F06，区分真实代码缺陷、文档缺口、调用方输入与设计边界。"
  evidence:
    - command: "npm --prefix <workbench-root> run verify"
      result: "268/268 PASS (baseline clean)"
    - command: "git diff main..fix/pilot-defect-gates-20261210"
      result: "PR #61 未覆盖 WB-F01..WB-F06"
    - command: "xander plan / project-probe against synthetic Python repo"
      result: "复现 WB-F01 (flutter 误判)、WB-F04 (ai-hero 阻塞)、WB-F05 (--issues 已支持绝对路径)"
  acceptance_criteria:
    - "WB-F01..WB-F06 每项均有可复现命令与真实输出依据，且明确分类。"
    - "隔离工作树 <isolated-worktree> 基于 clean main 15533b57 建立。"
  dependencies: []
  allowed_scope: [docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md]
  forbidden_actions: [修改 main 工作树, 推送远端, 复制私有业务数据]
  selected_workflow: direct
  test_commands:
    - "npm run verify"
  negative_cases:
    - "验证 PR #61 未解决 WB-F01..WB-F06，避免错误跳过。"
  reviewer: wb-reviewer
  iteration_budget: 1
  rollback: "删除隔离工作树与本 Spec 文件即可回到基线 15533b57。"
  stop_conditions: [复现结论已落盘且与 @wb-reviewer Phase 1 观测一致]
  status: DONE

- task_id: WB02
  requirement_ids: [WB-F01, WAC02, WAC03]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#wb02
  priority: P1
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "Python/非移动存量项目传入 --type app 时，xander plan 与 project-probe 强制将 stack 设为 flutter 并注入 mobile/flutter profiles，忽略 ENGINEERING_PROFILE.yaml 与语言标记。"
  evidence:
    - target_files: [src/routing.mjs, src/agent-contract.mjs, tools/agent-cli.mjs, tools/project-probe.mjs]
  acceptance_criteria:
    - "读取目标 ENGINEERING_PROFILE.yaml（language/stack/profiles）与磁盘语言/栈标记，在契约 target.observed 中独立暴露观测栈，与建议 route 分离。"
    - "Python 存量仓传入 --type app 时不误推 flutter/mobile（stack=null 或非移动，profiles 继承已声明 profiles 或剔除 flutter/mobile 并附 warning）。"
    - "有效 Flutter 工程（含 pubspec.yaml 或声明 flutter）仍完整保留 stack=flutter 与 mobile,flutter,backend profiles。"
    - "纯函数 composeRoute({ type: 'app' }) 在无目标探测输入时保持既有默认路由兼容。"
  dependencies: [WB01]
  allowed_scope: [src/routing.mjs, src/agent-contract.mjs, tools/agent-cli.mjs, tools/project-probe.mjs, test/agent-plan.test.mjs, test/baseline.test.mjs, test/routing.test.mjs]
  forbidden_actions: [引入外部 YAML 依赖, 破坏 browser-safe 边界, 修改 src/catalog.mjs 11 阶段定义]
  selected_workflow: direct
  test_commands:
    - "node --test test/routing.test.mjs test/baseline.test.mjs test/agent-plan.test.mjs test/agent-contract.test.mjs"
  negative_cases:
    - "无 pubspec.yaml 的 Python 仓 + --type app 不得含 flutter/mobile。"
    - "含 pubspec.yaml 的 Flutter 仓 + --type app 必须保留 flutter。"
    - "ENGINEERING_PROFILE.yaml 中非法/未知 profile 不得静默通过或越界污染。"
  reviewer: wb-reviewer
  iteration_budget: 2
  rollback: "git checkout -- src/routing.mjs src/agent-contract.mjs tools/agent-cli.mjs tools/project-probe.mjs"
  stop_conditions: [所有单测与正反例通过, 两次修复无新进展即 STOP]
  status: DONE

- task_id: WB03
  requirement_ids: [WB-F02, WAC01, WAC05]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#wb03
  priority: P1
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "docs/CLI_REFERENCE.md 与 docs/AGENT_ENTRY.md 缺少 LOCAL_EVIDENCE_REPORT 的完整字段契约（identities[] 五要素、items[] 字段与枚举、EXECUTED_LAYERS）及可校验最小 JSON 示例。"
  evidence:
    - source_of_truth: [src/evidence.mjs, src/evidence-identity.mjs, src/catalog.mjs]
    - docs: [docs/CLI_REFERENCE.md, docs/AGENT_ENTRY.md]
  acceptance_criteria:
    - "文档精确列出 schemaVersion/kind/status/items[]/identities[] 全部必填字段与枚举（含 64 位 sha256 digest、40 位 sourceCommit、非空 locator）。"
    - "提供最小有效、旧 SHA 过期（NEEDS_EVIDENCE/STALE_EVIDENCE）、非法格式（Exit 2）三类 JSON 示例，且全部通过 CLI 实测单测验证。"
    - "不削弱 IMPORTED_NOT_TRUSTED、RECORDED_NOT_TRUSTED、dirty worktree 或 sourceCommit 校验门禁。"
  dependencies: [WB01]
  allowed_scope: [docs/CLI_REFERENCE.md, docs/AGENT_ENTRY.md, tools/agent-cli.mjs, test/agent-plan.test.mjs]
  forbidden_actions: [放宽 evidence.mjs 或 evidence-identity.mjs 校验, 在文档中嵌入真实密钥或私密路径]
  selected_workflow: direct
  test_commands:
    - "node --test test/evidence.test.mjs test/agent-plan.test.mjs"
    - "npm run check"
  negative_cases:
    - "VERIFIED 缺少 command/result/artifact 或使用 layer=NOT_RUN 必须 Exit 2。"
    - "sourceCommit 与目标 HEAD 不一致必须触发 STALE_EVIDENCE。"
  reviewer: wb-reviewer
  iteration_budget: 2
  rollback: "git checkout -- docs/CLI_REFERENCE.md docs/AGENT_ENTRY.md tools/agent-cli.mjs"
  stop_conditions: [文档示例与 CLI 回归单测全部通过]
  status: DONE

- task_id: WB04
  requirement_ids: [WB-F03, WAC01, WAC02]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#wb04
  priority: P1
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "xander audit 对测试合成夹具缺乏可控区分机制；evals.present、docs.freshness 与 db.migrations 在存量 Python 仓上因目录/profile 预设过窄而错报 NOT_APPLICABLE。"
  evidence:
    - target_files: [tools/xander.mjs, docs/CLI_REFERENCE.md, SECURITY.md]
  acceptance_criteria:
    - "secret_scan 绝不一刀切排除 tests/fixtures/docs；仅在测试/夹具/文档路径支持显式行内合成标记（xander-ignore: synthetic-fixture），且在结果中透明计数；生产/配置路径中的同标记一律拒绝忽略并保持 FAIL；未标记的测试植入负例必须继续 FAIL（Exit 2）。"
    - "evals.present 支持识别常见评测脚本与数据集路径（如 scripts/eval*、docs/evidence/*eval*.json）；profiles 缺失或含 AI 信号而无评测时诚实报 UNKNOWN。"
    - "docs.freshness 支持识别 STATUS.md / docs/STATUS.md / docs/implementation/STATUS.md（及 ENGINEERING_PROFILE.yaml 声明路径）；缺 last_verified 时诚实报 UNKNOWN。"
    - "db.migrations 在检测到 DB/ORM/SQLite 源码使用信号但无标准 migrations 目录时诚实报 UNKNOWN（无 DB 使用时保持 NOT_APPLICABLE）。"
  dependencies: [WB01]
  allowed_scope: [tools/xander.mjs, docs/CLI_REFERENCE.md, SECURITY.md, test/security.test.mjs, test/xander.test.mjs]
  forbidden_actions: [排除整个 tests/ 目录, 允许 ENGINEERING_PROFILE exceptions 豁免 secret_scan, 破坏 security-gate.mjs fail-closed]
  selected_workflow: direct
  test_commands:
    - "npm run security"
    - "node --test test/security.test.mjs test/xander.test.mjs"
  negative_cases:
    - "tests/ 目录中未加标记的植入伪密钥负例必须触发 security.secret_scan FAIL (Exit 2)。"
    - "src/ 或 .env* 生产配置路径添加 xander-ignore: synthetic-fixture 必须被拒绝并 FAIL (Exit 2)。"
    - "DB 代码无 migrations 目录时 db.migrations 不得返回 PASS 或 NOT_APPLICABLE（必须 UNKNOWN）。"
  reviewer: wb-reviewer
  iteration_budget: 2
  rollback: "git checkout -- tools/xander.mjs docs/CLI_REFERENCE.md SECURITY.md"
  stop_conditions: [security-gate 与正反例单测全绿]
  status: DONE

- task_id: WB05
  requirement_ids: [WB-F04, WAC03, WAC11]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#wb05
  priority: P1
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "纯调查任务 --task investigation 未显式传入 --scope small 时默认路由到未安装的 ai-hero 并导致 EXTERNAL_BLOCKED；同时需核验离线确定性 eval harness 准备的有界路由而不放松风险门禁。"
  evidence:
    - target_files: [src/oss-first.mjs, docs/CLI_REFERENCE.md, test/oss-first.test.mjs, test/agent-plan.test.mjs]
  acceptance_criteria:
    - "低风险/默认只读 investigation（未标 high risk / large scope / traceability / newProduct）路由至 direct，不因 ai-hero 未安装而阻塞。"
    - "高风险（--risk high）、大范围（--scope large）或强追踪（--traceability/--new-product）investigation 保持非 direct 路由（ai-hero / spec-kit），安全与评估风险门禁不放松。"
    - "核验并记录离线确定性 eval harness 准备路由（如 `xander recommend --task eval` 或 `xander plan --task bug --scope small --risk low --impact deterministic --addons ai-application`）不放松 `--task feature --addons ai-application` 或 `unknown`/`model-behavior` 的 `eval` 必需门禁。"
  dependencies: [WB01]
  allowed_scope: [src/oss-first.mjs, docs/CLI_REFERENCE.md, test/oss-first.test.mjs, test/agent-plan.test.mjs]
  forbidden_actions: [放松 AI eval 必需门禁, 私自安装 ai-hero 或 spec-kit, 更改 bug/refactor 高风险规则]
  selected_workflow: direct
  test_commands:
    - "node --test test/oss-first.test.mjs test/agent-plan.test.mjs"
  negative_cases:
    - "--task investigation --risk high 或 --scope large 仍路由 ai-hero。"
    - "--task feature --addons ai-application（未声明 deterministic/docs）仍要求 eval 且保持原有阻塞。"
  reviewer: wb-reviewer
  iteration_budget: 2
  rollback: "git checkout -- src/oss-first.mjs docs/CLI_REFERENCE.md"
  stop_conditions: [路由与计划门禁测试全绿]
  status: DONE

- task_id: WB06
  requirement_ids: [WB-F05, WAC01, WAC06]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#wb06
  priority: P2
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "文档称 --issues 仅相对目标路径而 --evidence 支持绝对路径，需统一校验两者在相对/仓外绝对/Windows 盘符/缺失/目录/格式错误下的行为与文档。"
  evidence:
    - target_files: [tools/agent-cli.mjs, docs/AGENT_ENTRY.md, docs/CLI_REFERENCE.md, test/agent-plan.test.mjs]
  acceptance_criteria:
    - "确认或抽取统一的只读输入路径解析辅助函数（含空字节/空值拒绝），保证 --issues 与 --evidence 行为一致。"
    - "同步更新 AGENT_ENTRY.md、CLI_REFERENCE.md 与 planUsage()，明确说明两者均支持相对目标路径与仓外绝对路径。"
    - "新增单测覆盖相对、仓外绝对、Windows 跨盘/盘符路径（win32）、缺失文件、目录与非法 JSON（均退出 2）。"
  dependencies: [WB01]
  allowed_scope: [tools/agent-cli.mjs, docs/AGENT_ENTRY.md, docs/CLI_REFERENCE.md, test/agent-plan.test.mjs]
  forbidden_actions: [允许联网拉取远端 issue, 在 --issues 解析中写入目标目录]
  selected_workflow: direct
  test_commands:
    - "node --test test/agent-plan.test.mjs"
  negative_cases:
    - "--issues 或 --evidence 指向不存在文件、目录或畸形 JSON 时均退出 2。"
  reviewer: wb-reviewer
  iteration_budget: 2
  rollback: "git checkout -- tools/agent-cli.mjs docs/AGENT_ENTRY.md docs/CLI_REFERENCE.md"
  stop_conditions: [路径一致性单测与文档校验通过]
  status: DONE

- task_id: WB07
  requirement_ids: [WB-F06, WAC02, WAC04, WAC08]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#wb07
  priority: P2
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "传入 --ledger 时仅判非空且 totals 全为 0，Agent 缺少只读结构导航，同时必须严守不建第二任务库、不以正则把 Markdown 复选框猜成 VERIFIED 的设计边界。"
  evidence:
    - target_files: [tools/agent-cli.mjs, src/agent-contract.mjs, docs/AGENT_ENTRY.md, docs/CLI_REFERENCE.md, test/agent-contract.test.mjs, test/agent-plan.test.mjs]
  acceptance_criteria:
    - "保留 OWNER_DECISION (LEDGER_UNVERIFIED) 与 nativeTask.ledgerNote 不解析任意 Markdown 为完成态的核心边界。"
    - "在 requirement.ledger.summary 提供轻量只读文件元信息索引（bytes、lines、headings、authoritative:false、verifiedInferred:0）及与 --issues 联用指引。"
    - "验证 --ledger 与 --issues 共存时可输出结构化任务计数，同时仍阻止自动 COMPLETE（保留 LEDGER_UNVERIFIED）。"
  dependencies: [WB01]
  allowed_scope: [tools/agent-cli.mjs, src/agent-contract.mjs, docs/AGENT_ENTRY.md, docs/CLI_REFERENCE.md, test/agent-contract.test.mjs, test/agent-plan.test.mjs]
  forbidden_actions: [新建任务数据库, 正则解析 [x] 为 VERIFIED 或写入 nativeTask.totals, 移除 LEDGER_UNVERIFIED]
  selected_workflow: direct
  test_commands:
    - "node --test test/agent-contract.test.mjs test/agent-plan.test.mjs"
  negative_cases:
    - "仅含 [x] 全勾选的 Markdown 总账仍不得触发 STOP(COMPLETE)，必须返回 OWNER_DECISION (LEDGER_UNVERIFIED)。"
  reviewer: wb-reviewer
  iteration_budget: 2
  rollback: "git checkout -- tools/agent-cli.mjs src/agent-contract.mjs docs/AGENT_ENTRY.md docs/CLI_REFERENCE.md"
  stop_conditions: [契约校验与总账边界测试全部通过]
  status: DONE

- task_id: WB08
  requirement_ids: [WB-F01, WB-F02, WB-F03, WB-F04, WB-F05, WB-F06, WAC01..WAC12]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#wb08
  priority: P0
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "全量回归验证所有修改后的 CLI、静态构建、安全门禁与隐私边界。"
  evidence:
    - command: "npm --prefix <isolated-worktree> run verify"
      result: "check PASS; scan PASS_NO_ACTIVE_DEPENDENCY; security PASS (114 working-tree files); node --test 279/279 PASS (0 failed, 0 skipped)"
    - command: "npm --prefix <isolated-worktree> run build"
      result: "Pages allowlist verified"
    - command: "node <isolated-worktree>/tools/xander.mjs doctor ."
      result: "DOCTOR: no drift findings"
  acceptance_criteria:
    - "npm run verify（check + scan + security + test）与 npm run build 全绿，0 跳过或明确记录原因。"
    - "确认无任何目标业务项目私有数据进入工作树提交。"
    - "在隔离工作树形成干净、可追溯的候选提交并交接 @wb-reviewer。"
  dependencies: [WB02, WB03, WB04, WB05, WB06, WB07]
  allowed_scope: [<isolated-worktree>]
  forbidden_actions: [修改 main 工作树, 跳过/弱化失败测试, 推送或创建 PR]
  selected_workflow: direct
  test_commands:
    - "npm run verify"
    - "npm run build"
  negative_cases:
    - "验证 npm run scan 无活跃旧仓依赖，npm run security 无泄露，git status --porcelain 在主仓保持 clean。"
  reviewer: wb-reviewer
  iteration_budget: 2
  rollback: "git reset --soft 15533b574e698280046f544fc51601f8117d301e（仅限隔离工作树）"
  stop_conditions: [全量回归通过且候选 SHA 提交干净]
  status: DONE

- task_id: WB09
  requirement_ids: [WAC01..WAC12]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#wb09
  priority: P0
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "由独立审阅者 @wb-reviewer 对候选提交执行代码/安全/契约独立审查、G02 前后对比（15533b57 vs 候选 SHA）与 WAC01–WAC12 评定。"
  evidence:
    - round_1_review_sha: def209797541a7c69f6a145b4d5e14ebd903009b
      finding: "security.secret_scan synthetic-fixture marker bypassed when placed inside .env* or config/key files under tests/ or docs/, and staged blobs carried trailing ' (staged)' suffix."
    - round_2_review_sha: bd4d608a6f7ef5512268293cf5d414d20101853b
      result: "WB09 Round 2 PASS; npm run verify 279/279 PASS; 16/16 synthetic gates PASS; G02 17-item before/after verified; WAC01-WAC12 evaluated."
  acceptance_criteria:
    - "独立审查确认 WB-F01..WB-F06 全部准确归类（FIXED_VERIFIED / ALREADY_RESOLVED / DOCUMENTATION_FIXED / DESIGN_BOUNDARY_ACCEPTED），无未授权门禁削弱或私有数据泄露。"
    - "G02 17 项对比与 16 项合成门禁全部产出真实可核验对比记录。"
  dependencies: [WB08]
  allowed_scope: [read-only review on <isolated-worktree>]
  forbidden_actions: [由实现者自批, 修改源码绕过测试]
  selected_workflow: direct
  test_commands:
    - "npm run verify"
    - "G02 comparison script"
  negative_cases:
    - "任意门禁退化或未脱敏私有文本即判定 FAIL 并退回修复。"
  reviewer: wb-reviewer
  iteration_budget: 2
  rollback: "退回 @wb-spec-dev 在隔离工作树修复（最多 2 轮）。"
  stop_conditions: [WB09 独立验收 PASS 或达到 2 轮止损提交 @coordinator]
  status: DONE

- task_id: WB10
  requirement_ids: [WB-F01, WB-F02, WB-F03, WB-F04, WB-F05, WB-F06, WAC01..WAC12]
  spec_ref: docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md#5
  priority: P0
  baseline_sha: 15533b574e698280046f544fc51601f8117d301e
  problem: "在隔离工作树原地同步 WB01–WB10 修复归因、G02 前后对比、脱敏 G03 真实指导汇总与 WAC01–WAC12 结果，保持公开仓零私有数据泄露。"
  evidence:
    - source: "bd4d608a6f7ef5512268293cf5d414d20101853b + sanitized aggregate G03 CLI artifacts (15 plan runs + 1 audit run, 0 CLI failures)"
  acceptance_criteria:
    - "规格文档显式记录 WB-F01..WB-F06、WB01..WB10、实际代码修复与新增回归、G02 16+17 对照、脱敏 G03 聚合指标及 WAC01..WAC12 结论。"
    - "post-edit npm run verify、npm run build、xander doctor 全绿，diff 零目标项目私有任务/聊天/DB/日志/ID 泄露。"
  dependencies: [WB09]
  allowed_scope: [docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md]
  forbidden_actions: [修改已验证业务代码除非必要, 复制目标项目私有文本, 推送或合入 main]
  selected_workflow: direct
  test_commands:
    - "npm run verify"
    - "npm run build"
    - "node tools/xander.mjs doctor ."
  negative_cases:
    - "公开文档出现目标项目私有任务标题、内部 ID 或凭证样本即判定失败。"
  reviewer: wb-reviewer
  iteration_budget: 1
  rollback: "git checkout -- docs/requirements/2026-12-10-wb-brownfield-pilot-remediation.md"
  stop_conditions: [WB10 文档同步通过回归与 @wb-reviewer 终验]
  status: DONE
```

---

## 5. WB01–WB10 执行结项、G02 对照、脱敏 G03 实测与 WAC01–WAC12 结论

### 5.1 WB-F01–WB-F06 实际修复与回归汇总

| Finding | 最终定性 | 实际改动文件 | 新增回归验证 |
|---|---|---|---|
| **WB-F01** | `FIXED_VERIFIED` | `tools/project-probe.mjs`（`inspectTargetStack`）、`tools/agent-cli.mjs`、`src/routing.mjs`、`src/agent-contract.mjs` | `test/routing.test.mjs`、`test/baseline.test.mjs`、`test/agent-contract.test.mjs`、`test/agent-plan.test.mjs`（Python `--type app` 不再误推 `flutter`/`mobile`，合法 `pubspec.yaml` 工程保留 `flutter`） |
| **WB-F02** | `DOCUMENTATION_FIXED` | `docs/CLI_REFERENCE.md`、`docs/AGENT_ENTRY.md`、`tools/agent-cli.mjs` | `test/agent-plan.test.mjs`（实测文档所列最小有效、`STALE_EVIDENCE` 过期、非法 Exit 2 三类 JSON） |
| **WB-F03** | `FIXED_VERIFIED` | `tools/xander.mjs`、`SECURITY.md`、`docs/CLI_REFERENCE.md` | `test/security.test.mjs`、`test/xander.test.mjs`（未标记测试负例、`.env*`/`.ini`/`.key`/`.npmrc` 含标记、非测试路径及私钥仍全阻断 Exit 2；`evals.present`/`docs.freshness`/`db.migrations` 识别存量信号并在未识别时诚实 `UNKNOWN`） |
| **WB-F04** | `FIXED_VERIFIED` | `src/oss-first.mjs`、`docs/CLI_REFERENCE.md` | `test/oss-first.test.mjs`、`test/agent-plan.test.mjs`（低风险/默认 `investigation` 走 `direct`；`high`/`large`/`traceability`/`feature+medium` 保持 `ai-hero`；不放松 `ai-application` `eval` 门禁） |
| **WB-F05** | `ALREADY_RESOLVED` + `DOCUMENTATION_FIXED` | `tools/agent-cli.mjs`（统一 `resolveInputPath`）、`docs/AGENT_ENTRY.md`、`docs/CLI_REFERENCE.md` | `test/agent-plan.test.mjs`（`--issues` 与 `--evidence` 相对、仓外绝对、Windows 跨盘、缺失/目录/畸形 JSON Exit 2） |
| **WB-F06** | `DESIGN_BOUNDARY_ACCEPTED` | `tools/agent-cli.mjs`、`src/agent-contract.mjs`、`docs/AGENT_ENTRY.md`、`docs/CLI_REFERENCE.md` | `test/agent-contract.test.mjs`、`test/agent-plan.test.mjs`（提供只读 `requirement.ledger.summary` 索引且 `authoritative: false`、`verifiedInferred: 0`；全 `[x]` Markdown 总账及与 `--issues` 联用时均保持 `OWNER_DECISION (LEDGER_UNVERIFIED)`） |

### 5.2 WB01–WB10 任务进度总表

| Task | 内容 | 状态 | 关键证据 |
|---|---|---|---|
| `WB01` | 基线核验与 `WB-F01..WB-F06` 复现去重 | `DONE` | `main@15533b57` 268/268 PASS；确认 PR #61 (`7dc3cf2`) 未覆盖 `WB-F01..WB-F06` |
| `WB02` | `WB-F01` 观测栈与建议路由分离 | `DONE` | Python `--type app` -> `stack=null`；Flutter 保留 `flutter` |
| `WB03` | `WB-F02` 证据 Schema 与 3 类示例 | `DONE` | 文档与 CLI 回归一致，门禁零削弱 |
| `WB04` | `WB-F03` 扫描控制与 `evals`/`docs`/`db` 探测 | `DONE` | Round 1 捕获 `.env*`/config/staged 边界并在 `bd4d608a` 修复通过 |
| `WB05` | `WB-F04` `investigation` 路由与离线 Eval 边界 | `DONE` | 低风险只读调查不再被未安装 `ai-hero` 误阻断 |
| `WB06` | `WB-F05` 统一输入路径解析与边界测试 | `DONE` | `--issues` / `--evidence` / `--ledger` 统一 `resolveInputPath` |
| `WB07` | `WB-F06` 总账只读结构索引与不解析边界 | `DONE` | `verifiedInferred: 0`，保留 `LEDGER_UNVERIFIED` |
| `WB08` | 全量回归、构建与公开仓隐私检查 | `DONE` | `npm run verify` 279/279 PASS、`npm run build` PASS、`xander doctor` 无漂移 |
| `WB09` | `@wb-reviewer` 两轮独立审查与 G02 对照 | `DONE` | Round 2 @ `bd4d608a` PASS（16/16 门禁 + 17 项对照） |
| `WB10` | G05 仓库规格文档原地同步与终验 | `DONE` | 本节同步完成，无私有数据泄露 |

### 5.3 G02 修复前后对照（`15533b57` vs `bd4d608a`）

- **16 项合成契约门禁**：修复前 `15533b57` **16/16 PASS** → 修复后 `bd4d608a` **16/16 PASS**（无任何安全/证据/审批门禁退化）。
- **17 项存量对照摘要**（同构隔离 Python 存量目标 + 合成夹具）：
  - **显著改善项（6 项）**：Python `--type app` 不再误推 `flutter`/`mobile`（`stack=null`、`target.observed.language="python"`）；证据文档补齐 5 字段与 3 类 CLI 实测 JSON；`evals.present` 从 `NOT_APPLICABLE` 升为精准 `PASS`；`docs.freshness` 与 `db.migrations` 从误报 `NOT_APPLICABLE` 升为诚实 `UNKNOWN`；默认/低风险 `--task investigation` 从 `ai-hero / EXTERNAL_BLOCKED` 升为 `direct / CAN_EXECUTE`；`--ledger` 新增只读结构摘要 `requirement.ledger.summary`（`authoritative: false`, `verifiedInferred: 0`）。
  - **严格守恒项（11 项）**：有效 Flutter 项目保留 `flutter`；未标记测试密钥与 `.env*`/config 即使加合成标记仍 `FAIL`（Exit 2）；`--issues`/`--evidence` 绝对与跨盘路径一致；缺失证据（`NEEDS_EVIDENCE`）、过期 SHA（`STALE_EVIDENCE`）、脏工作树（`DIRTY_TARGET_EVIDENCE`）、独立审者分离（`NEEDS_INDEPENDENT_REVIEW`）、发布人类 Gate（`OWNER_DECISION`）、预算/无进展（`STOP`）、未闭任务与未核总账（非 `COMPLETE`）全部 100% 保持。

### 5.4 脱敏 G03 真实引导验证汇总（聚合指标，零目标私有内容）

- 在外部复杂 Python 存量项目的独立修复周期中，使用候选 CLI（`@ bd4d608a`）真实运行 **15 次 `xander plan`**（覆盖 10 个有界整改与独立审查节点，单次约 `439–554ms`）与 **1 次 `xander audit`**（`763ms`），**0 次 CLI 报错或异常崩溃**。
- **行为验证**：15/15 契约全部正确观测 `target.observed.language="python", stack=null, profiles=[]` 与 `requirement.ledger.summary.verifiedInferred=0`；对未声明 `--workflow direct` 且未安装 `ai-hero` 的常规任务均触发 `EXTERNAL_BLOCKED (WORKFLOW_NOT_INSTALLED)`；指定 `--workflow direct` 或 `security` (`specialist`) 时返回 `CAN_EXECUTE` 且保留 `LEDGER_UNVERIFIED` 提示；`xander audit` 在目标仓正确报告 `evals.present=PASS`、`docs.freshness=UNKNOWN`、`db.migrations=UNKNOWN`，且对测试文件中未标记合成密钥串仍坚持 `security.secret_scan=FAIL`（未做一刀切豁免）。

### 5.5 WAC01–WAC12 最终评定（WB09 独立审阅）

| 验收项 | 结论 | 摘要说明 |
|---|---|---|
| `WAC01` CLI 可用性 | **PASS** | `npm run verify` 279/279 PASS、`doctor` 无漂移、文档示例与 CLI 一致 |
| `WAC02` 存量理解与恢复 | **PASS** | `target.observed` 准确识别存量栈；`--ledger` 提供非权威结构索引 |
| `WAC03` 工作流选择合理性 | **PASS** | 低风险/默认 `investigation` 走 `direct`；高风险与 AI 特征门禁不放松 |
| `WAC04` 需求与任务防漂移 | **PASS_WITH_NOTES** | 保留 `LEDGER_UNVERIFIED` 与 `--requirement-ref`；任意 Markdown 复选框按设计不自动解析为完成 |
| `WAC05` 证据与候选身份 | **PASS** | `sourceCommit`、`sha256`、`dirty`、冲突证据强校验全保留 |
| `WAC06` 依赖与恢复 | **PASS** | `--issues`/`--evidence` 路径解析统一，阻塞与非阻塞依赖区分准确 |
| `WAC07` 独立审查机制 | **PASS_WITH_NOTES** | 两轮独立审查实测抓出并关闭 `.env*`/staged 绕过；CLI 仍仅校验身份字符串不同 |
| `WAC08` 人类 Gate | **PASS** | `OWNER_DECISION`、`EXTERNAL_BLOCKED` 与不可自动发布边界完整保留 |
| `WAC09` 停止机制 | **PASS** | `BUDGET_EXHAUSTED`/`NO_PROGRESS` 及未闭任务禁 `COMPLETE` 保持一致 |
| `WAC10` 真实任务指导效果 | **PASS** | 本轮修复与外部 G03 周期均按 `Spec -> Contract -> Implement -> Verify -> Independent Review` 闭环 |
| `WAC11` 上游原生工作流 | **CAPABILITY_DEFINED / NOT_INSTALLED / NOT_RUN** | 未安装 `ai-hero`/`spec-kit` 时保持 `EXTERNAL_BLOCKED`，绝不擅自安装或假称调用 |
| `WAC12` 实际工程效率与卫生 | **MEASURED / PASS** | 279/279 用例（40.7s）、0 新增依赖、0 私有数据泄露；不编造无基线效率百分比 |
