# CLI 参考

> 状态：`CURRENT`（2026-12-02，v0.7.1；2026-12-08 复核）。唯一正式 CLI 命令为 `xander`（品牌展示 `Xander`，核心实现 `tools/xander.mjs`）。旧命令 `xeng`、`npm run xeng` 与 `tools/xeng.mjs` 已于 v0.7.0 彻底退役，不再提供兼容入口。除 `upstream install` 与 `upstream restore` 外，命令离线运行。那两个命令只有在 `--apply --confirm-reviewed` 之后才调用固定版本的官方安装器。`init` 不覆盖已有文件。`skill-kit`、`assemble`、`agent-check` 与外部 Provider 编排注册表均已退役。**`xander plan`（§3.1）与 `src/agent-contract.mjs` 是在 v0.7.1 之后由 PR #59 引入的，不在 `v0.7.1` 标签内，需最新 `main` 或下一正式版本。**

## 1. 安装、更新与卸载（本地全局 `xander`）

需要先在本地克隆 `X-SuperPlay-Dev-Workbench`（npm 包设置为 `private: true`，不发布到 npm 公共仓库；GitHub 仓库为公开仓库）。

- **前置检查**（建议先确认没有同名冲突，不覆盖其他全局工具）：
  - `node -v`（要求 `>=20`）、`npm -v`、`npm prefix -g`
  - PowerShell：`Get-Command xander -All`（或 Linux / WSL2：`which -a xander`）
- **注册全局命令**（稳定版固定 Git 标签，不经过 npm 公共仓库）：
  ```bash
  git clone --branch v0.7.1 --depth 1 https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench.git
  cd X-SuperPlay-Dev-Workbench
  npm link
  xander version
  ```
  完成后可从任意工作目录运行 `xander <command>`（目标相对路径与 `.` 均按当前工作目录解析）。首次使用不需要先运行完整测试套件，也不需要启动本地网页。
- **更新**：稳定版执行 `git fetch --tags && git checkout vX.Y.Z`；开发分支执行 `git pull`。`npm link` 符号链接指向当前工作树，不是不可变的全局安装包；切换分支或标签会改变实际 CLI 行为，更新后用 `xander version` 确认。
- **卸载**：`npm unlink -g x-superplay-dev-workbench`。
- **WSL2 与 Windows 独立性**：Windows 与 WSL2 是各自独立的 Node/npm 运行环境，需分别在对应环境中执行 `npm link`。
- **尚未注册 / 存在同名冲突时的备用入口**：
  - `node <workbench>/tools/xander.mjs <command>`
  - `npm run xander -- <command>`（在 Workbench 仓库内）

## 2. `xander`

```bash
xander <command> [options]
```

| 命令 | 作用 | 主要参数 |
|---|---|---|
| `init <path>` | 生成项目基线（默认 dry-run） | `--profile a,b`（必填）、`--tier A\|B\|C\|D`、`--task`、`--mode new\|existing`、`--name`、`--dry-run` |
| `audit [path]` | 只读工程检查（含可控测试合成标记、eval/status/migrations 探测及诚实 `UNKNOWN`） | `--json` |
| `doctor [path]` | 链接/命令/漂移检查；同时输出 harness 状态 | `--json` |
| `maturity [path]` | L0–L6 缺口诊断 | `--json` |
| `playbook [id]` | 四份操作手册（含 `brownfield`） | `--json` |
| `brownfield` | 只读存量工程导航：能力分类、变更类型、工具矩阵、fitness functions、8 步 SOP | `--lang python\|javascript\|java\|go\|csharp\|rust`、`--json`；不读目标、不安装、不执行 |
| `method [...]` | 方法视图 | `overview\|sources\|pilot\|design\|skills\|activities\|matrix\|A01..A18`、`--json`、`--template` |
| `validate-registry` | 校验 catalog（能力映射只作导航） | — |
| `selftest` | 运行完整测试套件 | — |
| `task <task-id>` | 某任务类型的阶段路线 | `--tier=`、`--mode=`、`--type=`、`--impact=unknown\|docs\|deterministic\|contract\|state\|security\|model-behavior`、`--json`（含 `routePack`） |
| `route-pack [type]` | 四条路线的开工前检查、11 阶段流程、Gate、负例与能力侧重 | `--json`；无参数列出四条路线 |
| `matrix` | 8/18/11 矩阵 | `--json` |
| `delivery` | 交付状态、Loop、Ticket 契约、crosswalk、AI Overlay | `--json` |
| `skills-matrix` | 只读能力映射与外部 Skill 关系 | `--json` |
| `version` | 打印版本 | — |
| `recommend` | 选择一个主工作流，不安装；存量工程任务附带 `brownfield` 能力导航 | `--task`、`--scope`、`--risk`、`--mode`、`--type`（不参与选择）、`--language`（辅助工具筛选）、`--workflow`（固定选型；与规则一致时为 `pinned`，不一致时为 override）、`--text`、`--traceability`、`--new-product`、`--json` |
| `upstream plan` | 打印固定版本安装计划，不联网 | `--task`、`--scope`、`--risk`、`--workflow`、`--target`、`--agent claude-code\|codex`、`--json` |
| `upstream install` | 调用官方安装器 | 同 `plan`，另加 `--apply --confirm-reviewed`；Spec Kit 存量项目仅在干净 Git worktree 下显式加 `--existing-worktree`，插件检查未通过时需要已人工确认的 `--confirm-no-plugin` |
| `upstream restore` | 用 `skills-lock.json` 和 `--frozen-lockfile` 恢复缺失文件 | `--target`、`--agent`、`--apply --confirm-reviewed`；本地修改过的 Skill 需显式 `--confirm-overwrite-modified` |
| `upstream doctor` | 只读检查目标目录 | `--target`、`--json` |
| `status` | 只读原生进度：目标、已完成、未完成、阻塞、下一步 | `--target`、`--json` |
| `plan` | 只读合成 `AGENT_EXECUTION_CONTRACT`：唯一工作流、真实安装状态、观测栈与建议路线、当前阶段、证据门禁、下一步决策与阻断原因；不安装、不执行、不写目标 | `--target`、`--type`、`--task`、`--tier`、`--mode`、`--scope`、`--risk`、`--impact`、`--traceability`、`--new-product`、`--addons`、`--agent`、`--workflow`、`--requirement approved\|draft\|unknown`、`--requirement-ref`（可重复）、`--ledger`、`--evidence`、`--issues`（相对目标或绝对路径）、`--reviewer`、`--implementer`、`--release-authorized`、`--budget-exhausted`、`--no-progress`、`--json` |

### 退出码

| 码 | 含义 |
|---|---|
| 0 | 成功 |
| 1 | `doctor` 发现漂移，或 `maturity` 检查存在阻断项 |
| 2 | 参数错误、安全阻断、覆盖拒绝、未知命令 |

### 示例

```bash
xander init ../my-app --profile saas,web,backend --tier B --dry-run
xander recommend --task feature --scope large --json
xander upstream install --task feature --target ../my-app --agent codex --apply --confirm-reviewed
xander status --target ../my-app --json
xander plan --target ../my-app --type saas --task feature --requirement approved --requirement-ref SPEC-001 --json
xander plan --target ../my-app --requirement approved --requirement-ref SPEC-001 --ledger docs/governance-ledger.md --evidence evidence.json --json
xander task bug --type=saas --json
xander route-pack mini-program --json
xander recommend --task refactor --scope small --risk low --language python
xander brownfield --lang python --json
xander playbook brownfield
```

## 3. 原生进度与入口

- AI Hero：`.scratch/<feature>/spec.md` 的 Status，`issues/NN-*.md` 的 Status、复选框、`Blocked by`。
- Spec Kit：`.specify/feature.json` 指向的 `specs/<n>-<feature>/` 中的 `spec.md`、`tasks.md` 复选框。
- Git：当前 branch、HEAD、clean / dirty，以及本地已知上游的 ahead/behind。不 fetch；缺失或失败不是 0/0；已知上游不等于实时远端。

它只读，不写任务数据库，也不把摘要提升为权威来源。输出中的 `next` 是建议，不是自动执行。AI Hero 的 issue 可能配置在 GitHub / GitLab；此时进度看远端 tracker，`xander status` 只读本地 `.scratch`。任意自定义 Markdown 治理总账不属于该命令的解析范围；若 Owner 已指定总账，Agent 应直接读取并在授权范围内原地更新，不把 CLI 未识别解释成空任务或重新初始化，也不建立平行任务源。

### 原生工作流入口（不属于 xander）

- AI Hero：`/setup-matt-pocock-skills`（首次；配置 Issue Tracker、triage 标签、domain docs）→ 需求未确认时 `/grill-with-docs`（或 `/grilling`）→ `/to-spec` → `/to-tickets` → `/implement`（内部调用 `/tdd` 与 `/code-review`）。
- Spec Kit：`/speckit-constitution` → `/speckit-specify` →（`/speckit-clarify`）→ `/speckit-plan` → `/speckit-tasks` →（`/speckit-analyze`、`/speckit-checklist`）→ `/speckit-implement` → `/speckit-converge`。
- 需求尚未确认与已经确认是两种入口：未确认先质询（AI Hero `/grill-with-docs`，Spec Kit `/speckit-clarify`）；已确认再进入 spec/tickets。`/to-spec` 明确只做综合，不质询。

### 恢复不是同一种机制

- **AI Hero**：有 `skills-lock.json`。`upstream restore` 用官方 `skills install --frozen-lockfile` 把缺失或被改动的 Skill 文件恢复到固定 commit；不升级，默认拒绝覆盖本地修改。
- **Spec Kit**：没有锁恢复，也没有对应的 `upstream restore`。用 Git 恢复项目，或在空的干净目录重新 `specify init`；不要承诺不存在的恢复能力。

## 3.1 `plan`：外部项目 Agent 执行契约

`xander plan` 是外部目标项目 Coding Agent 的唯一机器入口（说明见 [AGENT_ENTRY.md](AGENT_ENTRY.md)）。它只读目标目录并组合既有规则，不调用模型、不安装、不执行工作流、不写目标文件。

- 输出 `kind: AGENT_EXECUTION_CONTRACT`、`contractVersion: agent-execution-contract/v1`、`status: DERIVED_NOT_EXECUTED`。
- `target.observed` 与 `route` 分离：`plan` 只读检查目标的 `ENGINEERING_PROFILE.yaml` 与磁盘语言/栈标记；Python 等非移动存量项目传入 `--type app` 时不会强行套用 `flutter`/`mobile` 默认栈，有效 Flutter 项目（含 `pubspec.yaml` 或声明 `flutter`）保持 `flutter`。
- `workflow` 来自 `recommend`；低风险/默认只读 `investigation`（未标 `--risk high`、`--scope large`、`--traceability`、`--new-product` 或 `scope=feature + risk=medium`）路由至 `direct`，高风险/大范围调查仍路由 `ai-hero`。离线确定性 eval harness 准备可使用 `xander recommend --task eval` 或 `xander plan --task bug --scope small --risk low --addons ai-application --impact deterministic`，不会放松常规 `--task feature --addons ai-application` 或 `model-behavior`/`unknown` 的 `eval` 必需门禁。`--workflow` 固定选型，与规则一致记为 pinned，不一致标记为 override。未给 `--workflow` 时，若目标已有主工作流 footprint（`.specify` / `specs`、`.scratch`、`skills-lock.json`）则恢复该工作流并记 `recovered`，不按当前任务启发式静默切换；显式选型与既有 footprint 不一致时记 `conflictWithExisting`；两种主工作流 footprint 同时存在时退出 2，要求显式 `--workflow`。`installState` 为 `NOT_REQUIRED / NOT_INSTALLED / FILES_PRESENT / FILES_VERIFIED / INTEGRATION_PRESENT / UNKNOWN`，文件存在不等于宿主已发现。
- `capabilities.status` 分开记录五层：能力已定义 / 文件已安装 / 宿主已发现 / 原生已调用 / 工作流已验证；后三层没有真实回执时保持 `NOT_RUN`。
- `stage.nativeEntry` 给出当前阶段的原生命令入口（如 `/speckit-plan`、`/to-tickets`）、宿主适用性、安装状态、必要输入与预期工件；`invocation` 恒为 `NOT_RUN`，除非有真实宿主回执。direct / specialist 无上游原生命令，`command` 为 `null`。需求未决时 `NEEDS_CLARIFICATION` 仍给出该工作流的澄清入口（spec-kit `/speckit-clarify`、ai-hero `/grill-with-docs`，`sequence` 为对应短序列）；`AWAITING_APPROVAL` 给出阶段上下文但不给命令与序列，等待批准。
- `--requirement` 决定澄清与批准：`unknown` → `NEEDS_CLARIFICATION`（低风险有界 `bug` / `documentation` / `dependency-update`，且显式 `--risk low` 与 `--scope small` 时例外）；`draft` → `AWAITING_APPROVAL`；`approved` 但没有 `--requirement-ref` 且没有非空 `--ledger` 时同样 `AWAITING_APPROVAL`（批准不可追溯）；有可追溯批准后才进入执行判断。
- `--ledger` 只检查 Owner 指定总账是否存在并输出指针与只读文件结构索引（`requirement.ledger.summary`：字节数、行数、标题目录、`authoritative: false`、`verifiedInferred: 0`）；缺失 → `EXTERNAL_BLOCKED`，不初始化新任务清单。若已知本地上游 `behind > 0`，缺失只说明当前工作树没有该文件，不能证明上游没有它，也不等于实时 GitHub；不要据此新建平行总账。任意 Markdown 总账仍由 Agent 直接读取，契约不解析其复选框为 `VERIFIED`；需要机器任务计数时可同时传入 `--issues <export.json>`，但仍保留 `OWNER_DECISION (LEDGER_UNVERIFIED)`。
- `target.upstream` 的 ahead/behind 只来自本地 remote-tracking ref。`plan` / `audit` 不 fetch。缺失、失败或无法解析时 ahead/behind 为未知，不伪造成 0/0。`remoteFreshness` 恒为 `UNKNOWN_LOCAL_REF_ONLY`，已知上游不等于实时远端。
- `--ledger`、`--evidence` 与 `--issues` 路径解析规则一致：**相对目标项目路径与仓外绝对路径（含 Windows 盘符路径）均可使用**，缺失、不可读、目录或非法 JSON 一律退出 `2`。
- `--evidence` 导入 `LOCAL_EVIDENCE_REPORT`：证据默认不可信；缺少必需证据 → `NEEDS_EVIDENCE`；没有 `sourceCommit` 身份链、目标不是可识别 HEAD 的 Git 仓库、工作树有未提交改动或状态未知、或身份 `sourceCommit` 与当前 HEAD 不一致（过期）都会阻断；同一阶段内 `VERIFIED` 与 `BLOCKED` 冲突，或路线内阶段存在任意 `BLOCKED` / `UNKNOWN` 观察，也不得晋级。证据文件是输入，不是候选的一部分：必须放在目标外，或目标内被 Git 忽略的路径。目标内任何未提交路径（含证据文件本身、重命名、删除）都阻断；不要用“提交证据后立即导入”规避。`git status` 强制 `--untracked-files=all`，不受本地 `status.showUntrackedFiles=no` 影响；`--assume-unchanged` / `--skip-worktree` 等 Git 机制属于已知不可检测边界。
- `--issues` 读取远程 Issue Tracker 的本地只读导出（数组或 `{issues:[...]}`）：最多 500 条 / 2 MiB，重复 ID 或非法字段退出 2；`blockedBy` 必须是 ID 数组；`state` 精确小写匹配 `closed/done/completed/resolved` 才算关闭，未知阻塞 ID 视为未满足；id/title 截断 200、阻塞引用截断 100。`plan` 不联网、不读凭证。
- 原生任务依赖与关闭：存在可执行的 pending 任务时，被阻塞的后续任务只记 `DOWNSTREAM_BLOCKED`，不整体 `BLOCKED_DEPENDENCY`；仅当没有可执行任务且仍有被依赖阻塞任务时才 `BLOCKED_DEPENDENCY`。路线阶段证据齐全但原生任务未关闭时不得 `STOP(COMPLETE)`；自定义治理总账由 Agent 直接读取，契约不自动推断完成（`LEDGER_UNVERIFIED`）。尚无证据的阶段视为未开始，可开始执行（`STAGE_NOT_STARTED`），完成仍需全部必需证据。
- 独立审查由风险、Tier、任务类型和发布/运行门禁决定，不因路线缺少 `review` 阶段而跳过。评审需要同时给出且规范化后不同的 `--reviewer` 与 `--implementer`；省略任一、相同、或仅大小写/首尾/内部空白不同，均为 `NEEDS_INDEPENDENT_REVIEW`。不同字符串不能证明两个真实执行者。低风险、小范围且不含发布/运行阶段的文档修改不强制多 Agent 流程。发布/运行阶段无 `--release-authorized` 时返回 `OWNER_DECISION`；`--budget-exhausted` 返回 `STOP(BUDGET_EXHAUSTED)`，`--no-progress` 返回 `STOP(NO_PROGRESS)`。
- 决策对象包含 `type`、`canProceed`、`reasons`、`blockers`、`nextAction`、可选 `nextCommand`；`STOP` 带 `stopReason`（`COMPLETE` / `DECLARATIONS_RECORDED` / `BUDGET_EXHAUSTED` / `NO_PROGRESS`）。只有 `COMPLETE`、`BUDGET_EXHAUSTED`、`NO_PROGRESS` 映射到既有 `LOOP_TERMINAL_STATES`（`decision.loopTerminal`）。`DECLARATIONS_RECORDED` 表示导入声明齐全，不映射为 `VERIFIED` 或 `ACCEPTED`，`loopTerminal` 保持 `null`。`STOP` 是停止对应执行路线，不是交付、发布或消费者验收。契约不推断任何交付层，`gates.deliveryState.consumerAccepted` 恒为 `false`。
- 退出码：`0` 契约已生成（含阻断决策）；`2` 参数、目标或证据文件非法。契约是执行指导，不是授权，也不能强制控制外部 Agent。

### `LOCAL_EVIDENCE_REPORT` 格式与 CLI 可验证示例

| 字段 | 要求与合法枚举 |
|---|---|
| 顶层字段 | `schemaVersion: 1`、`kind: "LOCAL_EVIDENCE_REPORT"`、`status: "IMPORTED_NOT_TRUSTED"`、`items`（数组，最多 200 项）、`identities`（数组，最多 50 项） |
| `items[]` | `stage`（`intake \| discovery \| specification \| architecture \| planning \| implementation \| verification \| review \| release \| operation \| postmortem`）、`kind`（`test \| eval \| integration-probe \| manual-probe \| receipt \| review \| doc-update \| adr`）、`layer`（`VERIFIED` 必须为 `LOCAL_TESTED \| CI_VERIFIED \| RELEASED \| ACCEPTED`，不得为 `NOT_RUN`）、`state`（`NOT_RUN \| BLOCKED \| IN_PROGRESS \| VERIFIED \| UNKNOWN`）；`VERIFIED` 必须带非空 `command`、`result`、`artifact`（最多 500 字符），可选 `recordedAt`（最多 40 字符） |
| `identities[]` | `kind`（`reviewed_candidate \| built_artifact \| released_artifact \| runtime_receipt \| consumer_acceptance`）、`algorithm: "sha256"`、`digest`（64 位小写十六进制）、`sourceCommit`（40 位小写十六进制，全链一致且等于目标 HEAD）、`locator`（非空字符串，最多 500 字符），可选 `recordedAt` |

**最小有效示例**（`sourceCommit` 等于目标干净工作树 `HEAD`，`xander plan --evidence` 退出 `0` 且保持 `trusted: false`）：

```json
{
  "schemaVersion": 1,
  "kind": "LOCAL_EVIDENCE_REPORT",
  "status": "IMPORTED_NOT_TRUSTED",
  "identities": [
    {
      "kind": "reviewed_candidate",
      "algorithm": "sha256",
      "digest": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "sourceCommit": "1111111111111111111111111111111111111111",
      "locator": "artifacts/local-verify.log"
    }
  ],
  "items": [
    {
      "stage": "intake",
      "kind": "doc-update",
      "layer": "LOCAL_TESTED",
      "state": "VERIFIED",
      "command": "node --test",
      "result": "all tests passed",
      "artifact": "artifacts/local-verify.log"
    }
  ]
}
```

**过期 SHA 示例**（将上面 `sourceCommit` 替换为旧提交 `0000000000000000000000000000000000000000`）：退出 `0`，`evidence.stale: true`，`decision.type: "NEEDS_EVIDENCE"`（`STALE_EVIDENCE`）。

**非法示例**（`VERIFIED` 缺少 `command`/`artifact` 或使用 `layer: "NOT_RUN"`，或 `digest` 非 64 位十六进制）：

```json
{
  "schemaVersion": 1,
  "kind": "LOCAL_EVIDENCE_REPORT",
  "status": "IMPORTED_NOT_TRUSTED",
  "identities": [],
  "items": [
    {
      "stage": "verification",
      "kind": "test",
      "layer": "NOT_RUN",
      "state": "VERIFIED",
      "command": "",
      "result": "ok",
      "artifact": ""
    }
  ]
}
```

上述非法示例运行 `xander plan --evidence` 时立即退出 `2`。

### `xander audit` 合成测试夹具与未知态规则

- `security.secret_scan` 不一刀切跳过 `tests/` / `docs/`；未标记的测试植入负例仍触发 `FAIL`（退出 `2`）。仅测试、夹具或文档路径中的故意合成夹具行可使用行内注释 `xander-ignore: synthetic-fixture`（`secret.private-key` 永不豁免；生产/配置/ `.env*` 路径出现该标记无效并保持 `FAIL`）。
- `evals.present` 除检查 `evals/` 等标准目录外，也识别常见评测脚本与数据集路径；缺 `ENGINEERING_PROFILE.yaml` 且未检出评测时诚实返回 `UNKNOWN`。
- `docs.freshness` 识别 `STATE.md`、`docs/current-state.md`、`STATUS.md`、`docs/STATUS.md`、`docs/implementation/STATUS.md`（及 `ENGINEERING_PROFILE.yaml` 的 `docs.current_state`）；缺少显式 `last_verified: YYYY-MM-DD` 时返回 `UNKNOWN`。
- `db.migrations` 在检测到数据库/ORM/建表使用信号却无标准迁移目录时诚实返回 `UNKNOWN`（无数据库使用时返回 `NOT_APPLICABLE`）。
## 3.2 Harness Guard、connect、证据审计与治理检查（Phase 1）

> 这些命令由 WB-HARNESS-001 引入，批准范围见 `docs/requirements/2026-12-11-wb-harness-001.md` §16。它们把 `plan` 的决策核心复用为 Guard，并把强制点放到宿主 Hook 与独立 CI；本地 Hook 不是不可绕过的安全边界。

### `xander guard`

```bash
xander guard --target <dir> --operation write --path src/app.mjs --json
xander guard --target <dir> --request <file|->   # 严格 HARNESS_GUARD_REQUEST JSON
```

- 工程决策由 `decideNext` 产生；**操作授权**来自 Owner 记录（`connect authorize`），二者分离。`--requirement approved` 等 Agent 可填参数只算声明，不构成写入授权。
- 授权绑定：项目 Git 根 + 基线 commit、Spec 路径与 SHA-256、工作项 ID、允许路径/操作/命令、批准引用与有效期。任一不匹配即未授权。
- 风险分级：`L0_READ_ONLY`（只读，直接 ALLOW）；`L1_SCOPED_WRITE`（范围与命令匹配才 ALLOW）；`L2_HIGH_RISK`（merge/release/deploy/spend/destructive、受保护路径、远程命令）永远 `REQUIRE_OWNER_DECISION`，Guard 不自行授权。
- fail-closed：请求非法 → DENY；契约/配置缺失 → 退出 30；验证器摘要不匹配 → DENY。
- 退出码：`0 ALLOW`、`10 DENY`、`20 REQUIRE_OWNER_DECISION`、`30 CONTRACT_ERROR`、`2 INVALID_INPUT`。

### `xander connect`

```bash
xander connect plan   --target <dir> [--json]          # 默认只读诊断
xander connect apply  --target <dir> ... --apply       # 首次接入或刷新项目级 Claude Code hooks
xander connect update --target <dir> --apply           # 与 apply 相同；刷新时不需要重复全部 flags
xander connect status --target <dir> [--json]
xander connect uninstall --target <dir> [--apply]
xander connect authorize --target <dir> --work-item WBH-01 --requirement-ref REQ-1 \
  --spec SPEC.md --allow-path "src/**" --expires 2026-12-31 --approval-ref ISSUE-65 --apply
```

- `plan`/`status` 不写文件；`apply`/`update`/`uninstall`/`authorize` 需要 `--apply`。
- 只修改 `<target>/.claude/settings.json` 中自己的 hook 条目，保留用户其它配置；不覆盖 `AGENTS.md`/`CLAUDE.md`，不修改全局或 managed 配置。
- 接入记录放在 `XANDER_HOME`（可配置）：`projects/<id>/guard-config.json`、`connect-manifest.json`、`authorization.json`；项目内只留 `.xander/harness/connect.json` 指针。
- 检测 `.specify`/`specs`/`.scratch`/`skills-lock.json`/既有 AGENTS 的 footprint；两种主工作流同时存在时 `BLOCKED`，不静默切换。
- Phase 1 只适配 Claude Code；`--host` 其它值直接拒绝。

**首次接入与刷新是两种操作：**

1. 首次接入：`connect plan` → `connect apply` 给出 route 输入（`--type/--task/--tier/--mode/--workflow/--requirement/--requirement-ref/--spec/--work-item`）→ 业务需求确定后再执行 `connect authorize`。
2. 刷新（Workbench 版本更新、hook 摘要变化）：只运行 `xander connect apply --target <dir> --apply`，**不要**重放原始 flags。`apply`/`update` 与现有 `guard-config.json` 合并：未显式给出的字段保留原值，不套用 CLI 默认值；work item、route、requirement refs、Spec 绑定都会保留。重复执行字节幂等，输出 `guardConfig.changedFields` 与实际变更。`doctor` 的 `harness.refresh.command` 自带 `--apply`，`harness.refresh.argv` 是可直接执行的参数数组。
3. 保护路径：`--protect-path` 只在默认控制资产基线上**追加**，不会替换 `.github/workflows/**`、`tools/check.mjs`、`governance/**`、`package.json` 等默认项；重复项会去重，绝对路径、越出项目根目录的路径和超过 100 项会在写入前以 `INVALID_INPUT` 失败。
4. `apply`/`update` 从不改写 `authorization.json`，不扩大权限、不延长有效期、不恢复失效授权、不自动批准变化的 Spec。显式 `--work-item/--requirement-ref/--spec` 与现有 Owner 授权冲突时直接拒绝；`--allow-path` 等授权参数在 `apply` 上会被拒绝，只能用于 `authorize`。
5. 状态检查：`xander doctor <dir> [--json]`。`connect-freshness`/`guard-integrity`/`hook-integrity` 为 `STALE` 时，按其 `recommendation` 或 `harness.refresh.command` 执行无额外 flags 的 `connect apply`；授权失效、过期或基线变化时只提示 `connect authorize`，刷新不会自动修复。`guard-config.json` 缺失时 `BLOCKED`，无 flags 的刷新会拒绝重建默认值；确认要重建时显式使用 `--recreate-config` 并给出原始 route 输入，授权记录中的工作项、需求引用与 Spec 只会回填空字段。配置存在但不可读时同样 `BLOCKED`，`apply` 拒绝覆盖。`doctor` 的 `PARTIAL` 不是错误，退出码仍为 0；自动化应读取 `harness.status`，`BLOCKED`/`STALE`/`FAIL` 才产生退出码 1。
6. `apply` 输出中的 `diagnosis.status/reasons/host` 如实回显 `PARTIAL` 的原因（例如宿主 CLI 未安装）；`PARTIAL` 表示能力边界，不等于拒绝写入。
7. 自动恢复：接入项目的 `SessionStart` hook 会注入工作项、批准引用、范围与 Guard 状态，新会话无需再次粘贴提示词。卸载：`xander connect uninstall --target <dir> --apply`；备份与授权记录保留在 `XANDER_HOME` 供审计。

### Claude Code 项目级 Hook

`apply` 写入四个事件，每个 handler 带 `onFailure: "block"`：

- `PreToolUse`：`Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell` → Guard 决策；拒绝时退出 2。
- `PostToolUse`：记录真实工具调用到 `XANDER_HOME/projects/<id>/audit/audit.jsonl`。
- `SessionStart`：注入最小任务上下文（工作项、批准引用、范围、Guard 状态），新会话无需再次粘贴提示词。
- `ConfigChange`：项目/本地设置重载时，若 harness hooks 被删除或改写则阻断。

已知绕过面（必须如实记录）：`claude --bare` 跳过 settings hooks、`--dangerously-skip-permissions`、settings 热重载、Bash 文本匹配是启发式、拥有完整本地写权限的 Agent 可同时修改 Hook 与授权记录。managed settings 与远程 required check 才能构成更强边界（需 Owner 授权，Phase 3）。

### `xander evidence audit`

```bash
xander evidence audit --target <dir> --evidence <report.json> --baseline <sha> [--candidate <sha>] --json
```

- 校验证据的 `sourceCommit` 必须等于候选 SHA；工作树脏、旧 SHA、未执行层冒充 `VERIFIED` 均 FAIL。
- 受保护测试资产：删除、新增 `.skip/.only/todo`、断言数量下降、阈值下降均 FAIL；修改测试资产给出 WARNING（需独立审查）。
- 产物 digest 校验绑定**候选 commit 的 Git 对象**（`git show <candidate>:<path>`），不读取当前工作树冒充历史候选产物。已纳入 Git 但不在该候选中的产物记为 `ARTIFACT_NOT_IN_CANDIDATE`；候选与工作树都不存在的产物记为 `ARTIFACT_UNVERIFIABLE`，二者均 FAIL。非 Git 构建产物必须另有能证明候选归属的证据，否则不能通过。
- 产物 digest 与记录身份不一致 → FAIL。`PASS` 只表示“声明与候选内部一致”，不证明真实执行或验收。

### `xander governance`

```bash
xander governance --base <sha> --head <sha> [--manifest governance/protected-files.json] [--json]
xander governance --base-sha <sha> --head-sha <sha> --changed <pr-files.json> --head-dir <dir> --json
```

- 用 `governance/protected-files.json` 的 SHA-256 对比候选内容；受保护文件被修改/删除/改名离开受保护路径、或保护模式内新增未登记文件 → FAIL。
- manifest 自身的修改始终报告 `PROTECTED_MANIFEST_MODIFIED`，候选不能自我批准；只能由 Owner 批准的更新替换。
- CI 模式只比较经 API 取回的字节，**不 checkout、不执行**候选代码；`pull_request_target` 工作流从 base 读取定义与 manifest。
- 远端 required check 是否生效是独立状态：未实际观测前只能记 `PARTIAL`。

## 4. 验证层级

- `FILES_VERIFIED`：官方安装器退出 0，文件、锁、hash 与所选 Agent 目录匹配。
- `AGENT_DISCOVERY`：Agent 能读取到已安装 Skill。
- `DOC_FOLLOWED`：会话按已安装 SKILL.md 程序执行。
- `NATIVE_INVOCATION`：Skill 工具或 `/speckit-*` 被原生调用。
- `WORKFLOW_VERIFIED`：完整工作流由原生调用执行并留下回执。

`check-prerequisites` 成功不是 `speckit-converge` 成功；文件存在不是 Agent 已加载。

## 5. 其他工具

| 命令 | 作用 |
|---|---|
| `node tools/project-probe.mjs --target <dir> --type <type> --output <file>` | 只读项目基线探测 |
| `node tools/check.mjs` | catalog、DOM、必需文件校验 |
| `node tools/dependency-scan.mjs` | 拒绝活跃的旧仓依赖引用 |
| `node tools/security-gate.mjs` | 密钥扫描；fail-closed、脱敏 |
| `node tools/build-site.mjs` | 构建并审计 Pages 白名单 |
| `node tools/serve.mjs` | 本地静态预览（默认 `127.0.0.1:4173`，可选 `PORT` 1–65535，见 `.env.example`） |
