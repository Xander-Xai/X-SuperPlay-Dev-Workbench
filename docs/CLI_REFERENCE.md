# CLI 参考

> 状态：`CURRENT`（2026-12-01）。除 `upstream install` 与 `upstream restore` 外，命令离线运行。那两个命令只有在 `--apply --confirm-reviewed` 之后才调用固定版本的官方安装器。`init` 不覆盖已有文件。`skill-kit`、`assemble`、`agent-check` 与外部 Provider 编排注册表均已退役。

## 1. `xeng`

```bash
node tools/xeng.mjs <command> [options]
```

| 命令 | 作用 | 主要参数 |
|---|---|---|
| `init <path>` | 生成项目基线（默认 dry-run） | `--profile a,b`（必填）、`--tier A\|B\|C\|D`、`--task`、`--mode new\|existing`、`--name`、`--dry-run` |
| `audit [path]` | 只读工程检查 | `--json` |
| `doctor [path]` | 链接/命令/漂移检查 | — |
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

### 退出码

| 码 | 含义 |
|---|---|
| 0 | 成功 |
| 1 | `doctor` 发现漂移，或 `maturity` 检查存在阻断项 |
| 2 | 参数错误、安全阻断、覆盖拒绝、未知命令 |

### 示例

```bash
node tools/xeng.mjs init ../my-app --profile saas,web,backend --tier B --dry-run
node tools/xeng.mjs recommend --task feature --scope large --json
node tools/xeng.mjs upstream install --task feature --target ../my-app --agent codex --apply --confirm-reviewed
node tools/xeng.mjs status --target ../my-app --json
node tools/xeng.mjs task bug --type saas --json
node tools/xeng.mjs route-pack mini-program --json
node tools/xeng.mjs recommend --task refactor --scope small --risk low --language python
node tools/xeng.mjs brownfield --lang python --json
node tools/xeng.mjs playbook brownfield
```

## 2. 原生进度与入口

- AI Hero：`.scratch/<feature>/spec.md` 的 Status，`issues/NN-*.md` 的 Status、复选框、`Blocked by`。
- Spec Kit：`.specify/feature.json` 指向的 `specs/<n>-<feature>/` 中的 `spec.md`、`tasks.md` 复选框。
- Git：当前 branch、HEAD 与 clean / dirty 状态。

它只读，不写任务数据库，也不把摘要提升为权威来源。输出中的 `next` 是建议，不是自动执行。AI Hero 的 issue 可能配置在 GitHub / GitLab；此时进度看远端 tracker，`xeng status` 只读本地 `.scratch`。

### 原生工作流入口（不属于 xeng）

- AI Hero：`/setup-matt-pocock-skills`（首次；配置 Issue Tracker、triage 标签、domain docs）→ 需求未确认时 `/grill-with-docs`（或 `/grilling`）→ `/to-spec` → `/to-tickets` → `/implement`（内部调用 `/tdd` 与 `/code-review`）。
- Spec Kit：`/speckit-constitution` → `/speckit-specify` →（`/speckit-clarify`）→ `/speckit-plan` → `/speckit-tasks` →（`/speckit-analyze`、`/speckit-checklist`）→ `/speckit-implement` → `/speckit-converge`。
- 需求尚未确认与已经确认是两种入口：未确认先质询（AI Hero `/grill-with-docs`，Spec Kit `/speckit-clarify`）；已确认再进入 spec/tickets。`/to-spec` 明确只做综合，不质询。

### 恢复不是同一种机制

- **AI Hero**：有 `skills-lock.json`。`upstream restore` 用官方 `skills install --frozen-lockfile` 把缺失或被改动的 Skill 文件恢复到固定 commit；不升级，默认拒绝覆盖本地修改。
- **Spec Kit**：没有锁恢复，也没有对应的 `upstream restore`。用 Git 恢复项目，或在空的干净目录重新 `specify init`；不要承诺不存在的恢复能力。

## 3. 验证层级

- `FILES_VERIFIED`：官方安装器退出 0，文件、锁、hash 与所选 Agent 目录匹配。
- `AGENT_DISCOVERY`：Agent 能读取到已安装 Skill。
- `DOC_FOLLOWED`：会话按已安装 SKILL.md 程序执行。
- `NATIVE_INVOCATION`：Skill 工具或 `/speckit-*` 被原生调用。
- `WORKFLOW_VERIFIED`：完整工作流由原生调用执行并留下回执。

`check-prerequisites` 成功不是 `speckit-converge` 成功；文件存在不是 Agent 已加载。

## 4. 其他工具

| 命令 | 作用 |
|---|---|
| `node tools/project-probe.mjs --target <dir> --type <type> --output <file>` | 只读项目基线探测 |
| `node tools/check.mjs` | catalog、DOM、必需文件校验 |
| `node tools/dependency-scan.mjs` | 拒绝活跃的旧仓依赖引用 |
| `node tools/security-gate.mjs` | 密钥扫描；fail-closed、脱敏 |
| `node tools/build-site.mjs` | 构建并审计 Pages 白名单 |
| `node tools/serve.mjs` | 本地静态预览（默认 `127.0.0.1:4173`，可选 `PORT` 1–65535，见 `.env.example`） |
