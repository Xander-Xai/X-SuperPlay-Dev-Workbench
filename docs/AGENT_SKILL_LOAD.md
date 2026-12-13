# 上游 Skill 与工作流验证记录

本文件区分五层验证，任何一层都不能由另一层代替：

1. **文件已安装**：官方安装器退出 0，锁、hash 与所选 Agent 目录匹配（`FILES_VERIFIED`）。
2. **Agent 已发现**：Agent 的发现机制列出了项目级 Skill / 命令路径（`AGENT_DISCOVERY`）。
3. **按文档执行**：会话读取已安装 `SKILL.md` 并按其程序产出（`DOC_FOLLOWED`）。
4. **原生调用**：Agent 运行时原生调用 `Skill` 工具或斜杠命令入口，而非手工 `Read SKILL.md`（`NATIVE_INVOCATION`）。
5. **工作流完成**：原生调用跑完并留下真实可核验回执（`WORKFLOW_VERIFIED`）。

`xander upstream install/restore` 只证明第 1 层。`check-prerequisites` 成功不等于 `speckit-converge` 成功；隔离测试夹具（`ISOLATED_FIXTURE_VALIDATION`）中的通过**不等于**真实业务项目（SaaS / 微信小程序）验收通过。

## 1. 历史结论矩阵（2026-10-31，旧内置 Skill）

以下记录的是旧 `skill-kit` 内置 Skill 的实测，保留为历史，不适用于当前上游安装：

| Agent | 版本 | 安装目录 | 发现 | 调用 | 引用文件 | 结论 |
|---|---|---|---|---|---|---|
| Claude Code | 2.1.296 | `.claude/skills/<id>/` | PASS | PASS | PASS | `SKILL_LOAD_VERIFIED` |
| Codex CLI | 0.159.0 | `.agents/skills/<id>/` | PASS | BLOCKED | 未到该步 | `PARTIAL` |
| OpenCode | 1.18.35 | `.opencode/skills/<id>/` | PASS | PASS | PASS | `SKILL_LOAD_VERIFIED` |

## 2. 当前支持 Agent 集成矩阵（2026-12-01 观测）

| Agent | 本机观测版本 | 安装计划 (`src/oss-first.mjs`) | 文件安装 (`tools/oss-install.mjs`) | 原生加载 (`AGENT_DISCOVERY`) | 隔离原生工作流 (`NATIVE_INVOCATION` / `WORKFLOW_VERIFIED`) | 说明 |
|---|---|---|---|---|---|---|
| `claude-code` | `2.1.296` | 支持 | 支持（`.claude/skills/`） | `PASS`（9/9 Spec Kit + 39/39 AI Hero，非精简模式） | `PARTIAL`（`NATIVE_INVOCATION` 已验证单命令闭环；完整交互 TUI 流程待人工按需确认） | 当宿主注入 `CLAUDE_CODE_SIMPLE=1` 时进入精简模式，会隐藏 `Skill` 工具与项目级 `.claude/skills/` |
| `codex` | `0.159.0` | 支持 | 支持（`.agents/skills/`） | `PARTIAL`（干净 `CODEX_HOME` 可独立加载 `.agents/skills`，但仍扫描 `%USERPROFILE%\.agents\skills`） | `BLOCKED`（Windows 沙箱 `orchestrator_helper_exit_nonzero`；WSL2 包装器禁用运行） | 属于宿主环境沙箱与全局 Skill 治理问题，非 Workbench 目录映射缺陷 |
| `opencode` | `1.19.0` | 仅导航/交接（`catalog.mjs`） | 不支持（`oss-first.mjs` 未注册官方安装） | `NOT_RUN`（本轮不宣称上游工作流） | `NOT_RUN` | UI 明确提示仅输出阶段交接文案 |

> 2026-12-02 的有限完整工作流尝试见 §7；WSL2 注册尝试见 §8。

## 3. Claude Code 隔离原生验证（2026-12-01）

> 本节命令记录中的 `xeng` 是当时的真实入口。v0.7.0 起等价命令统一为 `xander`（`bin/xander.mjs` + `tools/xander.mjs`）。以下回执保留原始命令与结果，不重写历史事实。

- **环境**：Windows 11 Core (64-bit)，Node `v24.16.0`，Claude Code `2.1.296`，`uvx 0.13.6`，`skills@1.9.1`。
- **Workbench 基线**：`main` `7c78753eaf7617929d2a107a0bb3d598dc9e3c6e`（PR #52 合并后）→ `v0.6.1` 收敛分支。
- **固定上游版本**：`specify-cli==1.4.5`（`github/spec-kit@6ba8beefff8d6408cadd62038e92d459093e33a8`）；`mattpocock/skills@255351f0a1d3a3a1b6fcf87200c1110f5e8c5777`（`skills@1.9.1`）。
- **已核实宿主变量影响**：当父进程存在 `CLAUDE_CODE_SIMPLE=1` 时，`claude -p` 会省略 `Skill` 工具并忽略项目级 `.claude/skills/`。取消 `CLAUDE_CODE_SIMPLE` 后恢复标准发现与调用行为。

### 3.1 Spec Kit (`--existing-worktree`)

- **隔离夹具**：`D:\Temp\Workbench-Validation\speckit-native`（干净 Git 仓库，非生产仓）。
- **安装结果 (`FILES_VERIFIED`)**：记录时为 `node tools/xeng.mjs upstream install ...`（该入口已于 v0.7.0 退役；当前等价命令为 `xander upstream install ...`）→ 退出 `0`；`.specify/integration.json` 版本 `1.4.5`，脚本类型为 `ps`，diff 严格落在 `.specify/` 与 `.claude/skills/` 内。
- **自动发现 (`AGENT_DISCOVERY`)**：`claude -p --output-format stream-json --verbose` 初始化事件（`subtype: init`）中 `tools` 包含 `"Skill"`，`slash_commands` 与 `skills` 完整列出全部 9 个 Spec Kit 命令（`speckit-analyze`、`speckit-checklist`、`speckit-clarify`、`speckit-constitution`、`speckit-converge`、`speckit-implement`、`speckit-plan`、`speckit-specify`、`speckit-tasks`）。
- **原生调用与产物 (`NATIVE_INVOCATION`)**：输入 `/speckit-constitution ...` 后，会话真实发出 `tool_use` `{ "name": "Skill", "input": { "skill": "speckit-constitution" } }`（非手工 `Read SKILL.md`），运行 `.specify/scripts/powershell/resolve-template.ps1` 并生成 `.specify/memory/constitution.md`（`is_error: false`，`subtype: success`）。

### 3.2 AI Hero

- **隔离夹具**：`D:\Temp\Workbench-Validation\aihero-native`（干净 Git 仓库，非生产仓）。
- **安装结果 (`FILES_VERIFIED`)**：记录时为 `node tools/xeng.mjs upstream install ...`（该入口已于 v0.7.0 退役；当前等价命令为 `xander upstream install ...`）→ 退出 `0`；`skills-lock.json` v2 校验 39/39 个固定 commit 与 content hash 全部匹配。
- **自动发现 (`AGENT_DISCOVERY`)**：`claude -p --output-format stream-json --verbose` 初始化事件（`subtype: init`）中 `tools` 包含 `"Skill"`，`slash_commands` 与 `skills` 完整包含全部 39 个 AI Hero Skill。
- **原生调用与产物 (`NATIVE_INVOCATION`)**：输入 `/setup-matt-pocock-skills ...` 后，会话真实发出 `tool_use` `{ "name": "Skill", "input": { "skill": "setup-matt-pocock-skills" } }`（非手工 `Read SKILL.md`），并生成 `CLAUDE.md`、`docs/agents/issue-tracker.md`、`docs/agents/triage-labels.md` 与 `docs/agents/domain.md`（`is_error: false`，`subtype: success`）。
- **Restore 校验**：2026-11-30 已在 `D:\Temp\AI-Agents\claude\oss-first-restore-2026-11-30` 验证 `xeng upstream restore` 恢复 39/39 锁定 Skill（`FILES_VERIFIED`）。本轮针对此前 `skills@1.9.1` 并发下载失败时进度条截断尾部报错的问题，在 `tools/oss-install.mjs` 新增 `formatDiagnosticOutput()` 与 `diagnosticTailLine()`（先脱敏，再清除 ANSI/进度条/回车覆写噪声，保留首尾上下文与退出码），并以合成错误输出完成单测回归。

### 3.3 人工交互终端补充验证步骤（可选）

如需在交互式 TTY 中亲自确认 `/speckit-*` 或 AI Hero 完整链路（不在受管非交互终端自动代跑）：

```powershell
# 1. Spec Kit 交互验证（确认进入独立隔离目录，且当前壳层未设置 CLAUDE_CODE_SIMPLE=1）
cd D:\Temp\Workbench-Validation\speckit-native
claude
# 在交互界面输入：/speckit-specify Add add and subtract subcommands to the tiny CLI calculator

# 2. AI Hero 交互验证
cd D:\Temp\Workbench-Validation\aihero-native
claude
# 在交互界面输入：/to-spec
```

## 4. Codex CLI 环境有界诊断（2026-12-01）

- **检查版本与配置**：`codex-cli 0.159.0`（npm 全局安装）；`CODEX_HOME=D:\Projects\codex`；`[windows] sandbox = "elevated"`；`codex doctor` 检查通过环境/数据库完整，同时报告 `reachability`（外部端点超时）与本地代理 `127.0.0.1:15722`。
- **问题 1 — 全局 Skills 上下文膨胀**：
  - 实测分布：`C:\Users\Administrator\.agents\skills` 存在 `239` 个目录，`C:\Users\Administrator\.codex\skills` 存在 `210` 个目录，`D:\Projects\codex\skills` 存在 `132` 个目录（含嵌套多份同源目录及临时目录），历史会话 `<skills_instructions>` 同时加载 `r0..r6` 全部根路径。
  - 隔离验证：将 `CODEX_HOME` 指向全新空目录并启用 `--enable skip_host_skill_discovery` 后，Codex **成功屏蔽**了 `D:\Projects\codex\skills` 与插件缓存 Skill，并独立发现了测试项目 `.agents/skills/demo-skill/SKILL.md`；但 `codex-cli 0.159.0` 仍无条件扫描 `%USERPROFILE%\.agents\skills`（239 个全局目录），单轮提示词仍消耗 `24,299` input tokens。
  - **结论**：必须对 `%USERPROFILE%\.agents\skills` 与 `D:\Projects\codex\skills` 进行专项目录治理（去重、清理历史副本），并在后续升级 `codex-cli` 后复测 `skip_host_skill_discovery`；本轮不批量删除用户全局 Skills。
- **问题 2 — Windows Sandbox `orchestrator_helper_exit_nonzero`**：
  - 日志定位（`D:\Projects\codex\.sandbox\sandbox.2026-12-01.log` 与同时间戳会话 rollout `2026-12-01T17:07:42`）：当 Windows 沙箱选择 `mxc` 并检测到 `offline firewall settings changed (stored_ports=[], desired_ports=[10808])` 时，触发 `codex-windows-sandbox-setup.exe`，随即退出 1 报错：`top-level error: registered Core owns these sandbox accounts; helper provisioning is not permitted`，导致 `unified_exec` 返回 `orchestrator_helper_exit_nonzero: setup helper exited with status Some(1)`。
  - 另观测到 `codex-command-runner-0.159.0.exe` 在 `hide users` 阶段对 `C:\Users\Default` 返回 `SetFileAttributesW failed ... 5 (拒绝访问。)`。
  - **WSL2 复现检查**：`wsl -d Ubuntu-22.04` 中的 `/home/dev/.local/bin/codex`（与 `claude`）均被宿主 CC Switch 包装脚本显式禁用（`disabled from WSL to keep CC Switch Windows-only`），无法在未另行安装/认证 Linux 原生客户端的情况下于 WSL2 合法复现。
  - **结论**：Codex Windows 执行保持 `BLOCKED`（遵循不禁用沙箱、不修改全局安全策略、不绕过权限边界原则）。

## 5. Specialist 剩余低风险能力验证矩阵（2026-12-01）

Specialist 职责是推荐与导航复用项目已有工具，不安装通用框架或新增 Runtime。

| 类别 | 路由工具 (`oss-first.mjs`) | 本轮验证方式与结果 | 状态 | 边界说明 |
|---|---|---|---|---|
| `container` | `docker-compose` | 隔离目录 `D:\Temp\Workbench-Validation\compose-smoke`：`docker compose config --quiet` (0)、`up -d --wait` (`healthy`)、`http://127.0.0.1:4192/` HTTP 200、`down -v` 清理 | `PASS`（隔离冒烟） | 非生产编排/集群发布 |
| `eval` | `project-eval` | 隔离目录 `D:\Temp\Workbench-Validation\eval-smoke`：确定性合成评测脚本 `eval.mjs` 验证 `threshold=1.0` 通过（exit 0）与 `threshold=1.1` fail-closed（exit 1） | `PASS`（确定性合成） | 不调用真实大模型 API |
| `incident` | `project-logs` | 隔离目录 `D:\Temp\Workbench-Validation\incident-smoke`：`recommend --task incident` + `task incident` 流程核对合成故障日志 `app.log` 定位 `ECONNREFUSED 5432` 与恢复记录 | `PASS`（合成日志） | 非真实生产监控接入 |
| `security` | `gitleaks` / `security-gate` | 复用本仓 `npm run security`（`tools/security-gate.mjs` 扫描工作区跟踪+暂存+未忽略文件，0 findings） | `PASS`（仓内扫描） | 本机未安装 `gitleaks` CLI |
| `web-test` | `playwright` | 复用本地 `127.0.0.1:4173` 无头 Chromium 桌面端（1440x900）与移动端（390x844）交互验收 | `PASS`（本机静态站） | 仅验证 Workbench 自身 UI |
| `release` | `project-ci` | 复用本仓 GitHub Actions `Workbench checks` 与 `Publish Workbench to Pages` 真实运行记录 | `PASS`（本仓静态发布） | 不代表真实业务系统上线 |
| `performance` | `k6` | 检查本机未安装 `k6`、`hey`、`wrk`、`ab`、`autocannon`、`bombardier`；按边界不临时安装工具 | `NOT_RUN` | 缺少现成压测工具 |

## 6. 长期归档与未验证边界

- **历史研究资产长期归档**：3 个历史研究分支 Git Bundle 已归档至本机受控备份体系 `D:\Archives\git-branches\X-SuperPlay-Dev-Workbench\legacy-experiments\`（遵循本机 `D:\AgentGovernance` 策略允许根 `D:\Archives`，而非未纳入策略的 `D:\Backups`），并附 `MANIFEST.tsv` 与 `README.md`；SHA256 与 `D:\Temp\Workbench-Backups\` 完全一致，`git bundle verify` 与临时克隆恢复校验 `HEAD` 全部匹配；五项历史实验能力已正式核销为 `RETIRED_AND_SUPERSEDED`，不提交至本公开仓库。
- **仍未验证（保持开放）**：真实 SaaS（含租户隔离与 PostgreSQL RLS）与微信小程序（含真机开发者工具与平台审核）业务试点均保持 `NOT_RUN` / 延期，Issue #3 保持 `OPEN`。

## 7. 完整原生工作流有限尝试（2026-12-02）

环境：Windows 11，Node `v24.16.0`，Claude Code `2.1.296`；`CLAUDE_CODE_SIMPLE` 未设置。两套夹具均为独立 Git 仓库，未修改真实项目。

### 7.1 AI Hero（`D:\Temp\Workbench-Validation\aihero-native`）

- 基线：`768ae7fec4d02da88823242bde4adc728d62c33c`（tiny calculator with `add`）；`skills-lock.json` v2，39/39 Skills；证据提交 `777f030`。
- `/to-spec`：斜杠命令入口可运行，退出 `0`；产物 `.scratch/subtract-operation/spec.md`；日志 `.x-superplay/validation-aihero-to-spec.jsonl`。复核对数：日志中 **0 个** `tool_use {name:"Skill"}`，只有 Skill 内容进入上下文；因此只能记为 `WIRED_NOT_VERIFIED` / `UNKNOWN`，不能记为原生调用。
- `/to-tickets`：首次因 Git Bash 路径转换把 `/to-tickets` 变成 Windows 路径而失败（该次失败日志中有 1 个被拒绝的 `Skill` 调用）；改用字面命令后退出 `0`。Skill 在发布前请求确认，追加批准后生成 `.scratch/subtract-operation/issues/01-subtract-operation.md`。成功日志 `validation-aihero-to-tickets-2.jsonl`、`validation-aihero-to-tickets-3.jsonl` 中均为 **0 个** `Skill` tool_use，同样保持 `WIRED_NOT_VERIFIED` / `UNKNOWN`。
- `/implement`：`--permission-mode auto` 被宿主安全分类器拒绝；`manual` 模式下 TDD Skill 已加载并尝试写入与运行 `node`，均被权限拒绝。`src/`、`bin/`、`test/` 无改动，`node --test` 仍为基线 1 passed，`node bin/calc.mjs subtract 7 2` 打印用法并退出 `2`。日志 `validation-aihero-implement-manual.jsonl`。
- 结论：`to-spec` / `to-tickets` 只有斜杠命令与文档加载路径，没有真实 `Skill` tool_use 回执，`NATIVE_INVOCATION` 保持 `WIRED_NOT_VERIFIED` / `UNKNOWN`；`implement` 与最终验收为 `BLOCKED`，**未达到 `WORKFLOW_VERIFIED`**。上述日志位于仓外 `D:\Temp\Workbench-Validation\aihero-native\.x-superplay\`，且当次会话使用占位 session id，引用时须保留该限制。

### 7.2 Spec Kit（`D:\Temp\Workbench-Validation\speckit-native`）

- 基线：`e8929f7706dd88aef6cefbdf52109d709c36ce91`；`specify-cli==1.4.5`；9/9 Skills；`.specify/memory/constitution.md` 复用 2026-12-01 的 constitution 原生调用证据；证据提交 `0c889b7`。
- `/speckit-specify`：`--permission-mode auto` 在启动前被宿主安全分类器拒绝；`manual` 重试需要运行 `.specify/scripts/powershell/resolve-template.ps1`，该 Bash 调用被权限拒绝并持续等待，已停止。未生成 `specs/` 产物。日志 `.x-superplay/validation-speckit-specify-manual.jsonl`。
- 结论：Spec Kit 完整链路在 `specify` 步骤 `BLOCKED`；不宣称新增 `NATIVE_INVOCATION` 或 `WORKFLOW_VERIFIED` 完成项。

### 7.3 边界

- 上述结果为隔离夹具验证，不是真实业务项目验收。
- 未禁用沙箱、未使用 `--dangerously-skip-permissions`、未扩大宿主权限。
- 两套工作流未同时驱动同一任务：AI Hero 使用 `subtract`，Spec Kit 使用 `multiply`。

## 8. WSL2 实机 CLI 注册尝试（2026-12-02）

- 发行版：Ubuntu-22.04（WSL2，`dev` 用户）。
- 首次检查（可用）：Linux `git 2.34.1` 存在；默认 PATH 中没有 Linux 原生 `node` / `nodejs`；`npm` 解析到 `/mnt/c/Program Files/nodejs/npm`（Windows 侧）；Windows 全局 `xander` 位于 `/mnt/d/Toolchains/npm-global`，不是 Linux 安装。
- 版本管理器（可用）：`nvm 0.39.7` 已在 `/home/dev/.nvm`，已安装 `v20.20.2` 与 `v24.16.0`，`default -> 24`。执行 `nvm use 24` 后得到 Node `v24.16.0`、npm `11.13.0`；`command -v node` 与 `npm prefix -g` 均指向 `/home/dev/.nvm/versions/node/v24.16.0`，不是 `/mnt/c` 或 `/mnt/d`。因此本轮不需要重新下载 Node。
- 非交互登录 shell 不会加载 nvm（`.bashrc` 有交互式保护），这是默认 `command -v node` 为空的原因。计划的最小修复是在 `~/.profile` 追加一个仅在 `node` 缺失时 source nvm 的块；该修改未能执行，`~/.profile` 未被改动。
- 阻塞：本轮后段所有 `wsl.exe --exec` 调用均返回 `Wsl/Service/0x8007274c`（WSAETIMEDOUT），连 `/bin/echo` 也失败，因此无法在 Linux checkout 中执行 `npm link`、`xander version` 或隔离目录调用。未重启或终止 WSL 发行版，避免影响其中可能运行的其他会话。
- 结论：WSL2 注册保持 `BLOCKED` / `NOT_RUN`。已确认 Linux 原生 Node 24 与 npm 11 可用，但 CLI 注册与验证未取得回执。

### 8.1 最小人工步骤（在 WSL2 终端中执行）

```bash
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm use 24
mkdir -p "$HOME/src" && cd "$HOME/src"
git clone --branch main --depth 1 https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench.git
cd X-SuperPlay-Dev-Workbench
npm link
command -v xander
xander version
xander --help
xander recommend --task feature
xander audit .
xander upstream plan --task feature --target . --agent claude-code
xander status --target .
cd /tmp && xander version
```

`v0.7.1` 标签发布后，把 `--branch main` 换成 `--branch v0.7.1`。若 WSL 服务仍不可用，先人工确认没有活动会话，再由所有者决定是否重启发行版；不要用 `--dangerously-skip-permissions` 或关闭沙箱绕过。
