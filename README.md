# Xander · X-SuperPlay Dev Workbench

[![Release](https://img.shields.io/github/v/release/Xander-Xai/X-SuperPlay-Dev-Workbench)](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/releases)
[![verify](https://img.shields.io/github/actions/workflow/status/Xander-Xai/X-SuperPlay-Dev-Workbench/ci.yml?label=verify)](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

面向 AI Coding Agent 的工程工作台：用一个默认离线的 CLI 为外部项目选一个唯一主工作流、给出 `AGENT_EXECUTION_CONTRACT` 执行契约、按固定版本安装上游工作流，并只读汇总原生进度与交付证据门禁。

> 核心边界：生成 ≠ 已安装 ≠ 已测试 ≠ 已发布 ≠ 已验收。导出产物固定为 `DRAFT_NOT_EXECUTED`；没有真实执行回执的证据保持 `NOT_RUN`。Workbench 是**指导协议**，不是强制运行时。

在线工作台：<https://xander-xai.github.io/X-SuperPlay-Dev-Workbench/>

---

## 1. 它是什么，不是什么

| 它是 | 它不是 |
|---|---|
| 工程诊断、唯一主工作流选型、上游固定版本安装的适配层 | 独立的 Coding Agent，或 Agent Runtime / Provider 编排平台 |
| `AGENT_EXECUTION_CONTRACT` 的只读生成器（外部项目 Coding Agent 的机器入口） | 第二套生命周期、第二套任务数据库或自动执行引擎 |
| 11 阶段工程导航与 Profiles 约束（兼容视图） | 一段可以自动完成业务开发、发布或验收的流水线 |
| 交付证据与验证边界的记录者 | 通用包管理器，或自研上游 Skills 框架 |

`xander` 负责**选择并安装**一个固定的上游工作流，**不代替**上游工作流执行任务。`direct` 与 `specialist` 直接复用项目已有工具，不安装新框架。目标项目自己的 `AGENTS.md` / 规则 / 授权始终优先。

## 2. 当前版本与能力状态

| 概念 | 事实（2026-12-08 核查） |
|---|---|
| 稳定 Release | `v0.7.1`，tag 指向 `3b17836`（2026-12-02）。含 `xander audit/recommend/upstream/status` 等命令，**不含** `xander plan`。 |
| 最新 `main` | 以 [main 提交历史](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/commits/main) 为当前状态（本文核查基线 `94cbff5`，PR #58/#59 合并后；其后 #57 仅更新 CI Action 版本）。在 v0.7.1 之上新增 `xander plan` / `AGENT_EXECUTION_CONTRACT`（`src/agent-contract.mjs`、`tools/agent-cli.mjs`、`tools/native-progress.mjs`）。**尚未正式打 tag**。 |
| `xander version` | 稳定标签与最新 `main` 都打印 `0.7.1`（main 尚未做下一版本号）。**不要**据此假设两者能力相同。 |
| npm 发布 | `private: true`，不发布到 npm 公共仓库；GitHub 为公开仓库，安装来源是固定 Git 标签。 |

> 需要 `xander plan`（外部 Coding Agent 契约）时，使用最新 `main` 或等待下一正式版本；**不要**假设 `v0.7.1` 标签支持它。

## 3. 快速开始

要求 Node.js ≥ 20 与 Git。零运行时依赖，不需要 `npm install`。

### A. 直接用在线工作台

打开 <https://xander-xai.github.io/X-SuperPlay-Dev-Workbench/>。页面纯静态运行（CSP `default-src 'self'` / `connect-src 'none'`），不联网、不上传代码、不安装本地工具。

### B. 安装稳定版 CLI（`v0.7.1`）

```bash
git clone --branch v0.7.1 --depth 1 https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench.git
cd X-SuperPlay-Dev-Workbench
npm link
xander version
```

注册后可在任意项目目录运行 `xander`：

```bash
cd ../your-project
xander audit .
xander recommend --task feature
xander upstream plan --task feature --target . --agent claude-code
xander status --target .
```

### C. 使用最新 `main`（含 `xander plan`）

```bash
git clone https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench.git
cd X-SuperPlay-Dev-Workbench
npm link
xander plan --target ../your-project --type saas --task feature --requirement approved --requirement-ref SPEC-001 --json
```

Harness（Phase 1，最新 `main`）：`xander connect plan/apply` 写入项目级 Claude Code hooks；首次接入用 route 输入，版本更新时直接 `xander connect apply --target <dir> --apply`（无额外 flags）即可保留工作项、Spec、需求引用与工作流，授权记录不变。`xander guard` 给出 `ALLOW/DENY/REQUIRE_OWNER_DECISION`；`xander doctor` 报告接入状态并给出安全刷新入口；`xander evidence audit` 与 `xander governance` 做证据与受保护资产校验。本地 Hook 不是安全边界，远端强制门禁与真实试点是独立状态；详见 [CLI_REFERENCE.md](docs/CLI_REFERENCE.md) §3.2。

### D. 开发 Workbench 本身

```bash
git clone https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench.git
cd X-SuperPlay-Dev-Workbench
npm run verify
npm run dev        # http://127.0.0.1:4173
```

**通用说明**

- **更新**：稳定版 `git fetch --tags && git checkout vX.Y.Z`；开发分支 `git pull`。`npm link` 指向当前工作树，不是不可变的全局安装包；切换分支或标签会改变实际 CLI 行为，更新后用 `xander version` 确认。
- **卸载**：`npm unlink -g x-superplay-dev-workbench`。
- **Windows 与 WSL2**：属于独立 Node/npm 环境，需分别执行一次 `npm link`。
- **同名冲突或尚未注册**：不要强制覆盖其他 `xander`；改用 `node <workbench>/tools/xander.mjs <command>`，或在仓库内运行 `npm run xander -- <command>`。
- **旧入口**：`xeng`、`npm run xeng` 与 `tools/xeng.mjs` 已于 v0.7.0 彻底退役，不提供兼容别名。
- `npm run dev` 仅监听 `127.0.0.1`，并拒绝提供 `tools/`、`test/` 与点文件。

## 4. 外部 Coding Agent 的最短入口

目标项目里的 Coding Agent 不会自动读取本仓的 `AGENTS.md`。**推荐做法**：给 Agent 本仓本地路径，并附一句启动指令，让它先读 [docs/AGENT_ENTRY.md](docs/AGENT_ENTRY.md)，再运行 `xander plan` 拿到机器可读执行契约。

```bash
# 已注册全局 xander（需要最新 main 或下一正式版本）
xander plan --target <目标项目> --type saas --task feature \
  --requirement approved --requirement-ref SPEC-001 --json

# 未注册全局 CLI（写成本地路径）
node <workbench>/tools/xander.mjs plan --target <目标项目> ... --json
```

`plan` 只读目标、离线、不写文件，输出 `AGENT_EXECUTION_CONTRACT`：唯一主工作流、真实安装状态、当前阶段、必需证据、人类 Gate，以及唯一下一步决策：

| 决策 | 含义 |
|---|---|
| `NEEDS_CLARIFICATION` | 需求不明确，先澄清（低风险有界修复例外） |
| `AWAITING_APPROVAL` | 需求是草案，或标记 approved 但没有可追溯引用 |
| `CAN_EXECUTE` / `CAN_ADVANCE` | 可执行当前获授权任务 / 当前阶段证据成立可推进 |
| `BLOCKED_DEPENDENCY` / `EXTERNAL_BLOCKED` | 原生任务依赖未满足 / 工作流不可用、总账缺失等真实外部阻塞 |
| `NEEDS_EVIDENCE` / `NEEDS_INDEPENDENT_REVIEW` | 缺证据、证据冲突或过期 / 需要非实现者的独立审查 |
| `OWNER_DECISION` / `STOP` | 发布、生产、预算等需 Owner 授权 / 停止对应执行路线。`STOP` 不表示交付完成；导入声明齐全时原因是 `DECLARATIONS_RECORDED`，不是验收 |

契约是**执行指导**，不是授权，也不是第二套任务状态；目标项目规则始终优先。决策细则见 [AGENT_ENTRY.md](docs/AGENT_ENTRY.md) 与 [CLI_REFERENCE.md](docs/CLI_REFERENCE.md)。

## 5. 三个典型场景

- **新项目**：“使用 Dev-Workbench 指导开发当前项目。先审查需求，按风险选择唯一工程工作流，从批准的规格持续推进到约定交付标准。”
- **已有项目**：“使用 Dev-Workbench 恢复当前项目，读取原 Spec、任务清单或指定治理总账，从依赖满足的下一项获授权任务继续，不重新生成任务体系。”
- **专项治理**：“使用 Dev-Workbench 对当前项目开展指定专项治理，基于真实问题建立有限范围，完成修复、独立验收及原始问题对账后停止。”

把短句交给 Agent 并附上 Workbench 本地路径；Agent 应：读 [AGENT_ENTRY.md](docs/AGENT_ENTRY.md) → 运行 `xander plan` → 按 `decision` 行动 → 用目标项目原生机制更新任务 → 结束前原地记录证据。

> 这一手工入口适用于**尚未接入**的项目或非 Claude Code 宿主。已执行 `xander connect apply` 的 Claude Code 项目，`SessionStart` 会自动注入工作项、批准引用、范围与 Guard 状态，无需再粘贴路径和启动句；版本刷新只运行无额外 flags 的 `xander connect apply --target <项目> --apply`。

## 6. 从提示词到可验收交付（日常方法）

不要把聊天记录当任务权威，也不要每轮重写整个计划。日常执行统一以 [docs/AGENT_ENTRY.md](docs/AGENT_ENTRY.md) + `xander plan` 为**外部 Agent 的推荐入口**：先取只读执行契约，再让本地 Agent 直接读批准的 Spec、任务状态与证据；风险决定是否需要独立 Reviewer。`xander recommend` 是**独立选型工具**，只在尚无既有工作流 footprint 时用于挑选主工作流；目标已有获批准的工作流时由 `xander plan` 恢复它（`recovered`），`recommend` 不应覆盖该恢复。

1. 在目标环境确认 `node -v`、`xander version`、`xander audit .`；Windows 与 WSL 分别验证，不把文件安装当工作流通过。
2. 运行 `xander plan` 取执行契约，按原生入口澄清需求、确认 AC、拆纵向 Ticket。仅在确实没有既有工作流时才用 `xander recommend` 选主工作流；已有原生任务系统或治理总账就复用，不重建。
3. Agent 每次读取当前任务及基线 SHA，执行有界实现/测试/审查，原地更新原生任务状态或 Owner 指定的原治理总账。`xander status --target .` 只读支持的原生格式，不解析任意 Markdown 总账；后者直接读取指定原文件。阶段证据就绪不等于最终验收。
4. 按产品风险验证真实端到端、安全、性能、部署、回滚及用户验收；检查最小充分实现，交付时同步现行规范并按保留策略收口临时产物。达到批准交付目标即停止。

执行手册：[防漂移与证据闭环](docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md) · [独立协作](docs/COLLABORATION.md) · [18维治理与代码减法](docs/methods/BROWNFIELD-ENGINEERING.md) · [真实交付试点](docs/methods/PROJECT-PILOT.md) · [调研覆盖对账](docs/research/2026-12-07-evidence-driven-vibe-coding.md)。

## 7. 核心命令

以下命令与 `xander --help` 及 [CLI 参考](docs/CLI_REFERENCE.md) 一致。

```bash
# 诊断与选型（离线，不安装）
xander audit .
xander doctor .
xander maturity . --json
xander recommend --task feature
xander recommend --task refactor --mode existing --scope large --risk medium
xander route-pack saas --json
xander brownfield --lang python

# 外部项目 Agent 执行契约（只读，离线；需最新 main）
xander plan --target ../your-project --type saas --task feature --requirement approved --requirement-ref SPEC-001 --json
xander plan --target ../your-project --requirement approved --ledger docs/governance-ledger.md --evidence evidence.json --json

# 上游安装：先只读计划，人工审阅后才允许执行
xander upstream plan --task feature --target . --agent claude-code
xander upstream install --task feature --target . --agent claude-code --apply --confirm-reviewed

# 只读读取上游原生进度
xander status --target .
```

- `--requirement approved` **必须**配 `--requirement-ref`（或非空 `--ledger`）才可追溯；否则契约返回 `AWAITING_APPROVAL`。首次模糊需求用默认 `unknown`（→ `NEEDS_CLARIFICATION`），不要预设为 approved。
- `upstream install` 与 `upstream restore` 是唯一可能联网的命令；只有同时给出 `--apply --confirm-reviewed` 才会调用固定版本的官方安装器。
- 普通用户首次使用**不需要**先运行完整测试套件，也不需要启动本地网页。

企业项目——**新任务选型**：`xander route-pack enterprise --json` 查看专项路线，`xander task feature --type=enterprise --tier=A --mode=new --json` 查看任务证据计划，主工作流由 `xander recommend --task feature --scope large --risk high --type enterprise --traceability --json` 选择。

企业项目——**原生任务恢复**：已有批准 Spec / 原生任务系统 / 治理总账时，用 `xander plan --target <项目> --type enterprise --mode existing --requirement approved --requirement-ref <ID> --json`（或 `--ledger <总账>`）恢复既有工作流与下一项获授权任务，不重新选型、不重建任务体系。详见 [企业 Web / 管理系统指南](docs/learning/PRODUCT-GUIDES.md)。静态 `maturity` 不代表生产就绪。

## 8. 核心能力与架构

### 8.1 工作流选型（Open Source First）

一次任务只选一个权威主工作流。项目类型与 Tier 不决定工作流，避免小改动被套用重流程。

| 工作流 | 适用条件 | 固定版本与安装边界 |
|---|---|---|
| `direct` | 小型确定改动、低风险重构、文档或常规依赖更新 | 不安装任何框架，直接运行项目已有测试 |
| `ai-hero` | 常规功能、高风险 Bug、中等重构与架构审计 | `skills@1.9.1` + `mattpocock/skills@255351f0…`；仅 `--apply --confirm-reviewed` 后安装 |
| `spec-kit` | 新产品、跨模块大范围改造、强可追溯或迁移 | `specify-cli==1.4.5`；存量项目仅在干净 Git worktree 下显式启用 `--existing-worktree` |
| `specialist` | 安全、性能、事故、发布、容器、Web 测试、AI Eval | 复用项目已有工具（如 Docker Compose / Playwright / 项目 Eval），不安装通用框架 |

### 8.2 系统架构

```text
Owner → Coding Agent → Workbench 决策契约 → 原生工作流 → 目标项目 → 真实证据 → 下一步决策
                       (xander plan)        (AI Hero / Spec Kit / direct / specialist)
```

```text
Catalog        src/catalog.mjs (11 stages, 13 tasks, 17 profiles, capability map)
                 ├── route-packs.mjs · brownfield.mjs · playbooks.mjs
                 └── git-workflow.mjs · delivery.mjs · collaboration.mjs
Shared app     src/routing.mjs → src/engine.mjs → src/handoff.mjs (＋ oss-first.mjs)
Evidence       src/evidence.mjs · evidence-identity.mjs · baseline.mjs · maturity.mjs
Agent contract src/agent-contract.mjs          # 纯函数、浏览器安全地组装执行契约（由 CLI 消费）
Entry points   index.html + styles.css + src/app.mjs                       # Web（静态只读）
               bin/xander.mjs + tools/xander.mjs                           # CLI 主入口
               tools/agent-cli.mjs + tools/native-progress.mjs             # plan 组合 + 原生进度只读读取
               tools/oss-install.mjs + tools/project-probe.mjs             # 固定版本安装适配 / 基线探测
Quality        tools/check.mjs · dependency-scan.mjs · security-gate.mjs · build-site.mjs
```

数据单向流动：catalog → routing → engine → handoff。`src/` 永不依赖 `tools/`。`src/agent-contract.mjs` 是纯函数模块，仅由 Node CLI 消费，不进入浏览器发布白名单。详细所有权、证据模型与浏览器安全边界见 [ARCHITECTURE.md](docs/ARCHITECTURE.md)。

### 8.3 Web / CLI / Coding Agent / 目标项目的职责

| 入口 | 职责 | 边界 |
|---|---|---|
| **Web**（`index.html` + `src/app.mjs`） | 只读浏览阶段、路线包、Profiles、证据模型与方法视图；实时推导选型与命令 | 不联网、不读写文件系统、不安装工具、不执行上游工作流 |
| **CLI**（`bin/xander.mjs` + `tools/xander.mjs`） | 诊断、选型、`plan` 只读契约、固定版本安装、原生进度读取 | 默认离线；只有 `upstream install/restore` 在人工确认后联网 |
| **Coding Agent**（宿主里的 Claude Code / Codex 等） | 读 `xander plan` 契约，真实实现、运行测试、更新原生任务 | 契约是指导，不是授权；不得绕过宿主权限或目标项目规则 |
| **目标项目** | 保存需求、Spec、任务、代码、真实证据与交付状态 | 目标项目自己的规则与授权优先 |

Web 与 CLI 共用同一份浏览器安全的领域数据（`src/catalog.mjs`、`src/routing.mjs`、`src/oss-first.mjs`）。CLI 导入 `src/`，反向不成立。

### 8.4 原生入口（由所选上游工作流提供，不属于 `xander`）

- **AI Hero**：首次 `/setup-matt-pocock-skills` → 需求未定先 `/grill-with-docs` → `/to-spec` → `/to-tickets` → `/implement`；`xander upstream restore` 可按 `skills-lock.json` 恢复缺失文件。
- **Spec Kit**（`specify-cli==1.4.5`，9 个命令）：`/speckit-constitution` → `/speckit-specify` →（`/speckit-clarify`）→ `/speckit-plan` → `/speckit-tasks` →（`/speckit-analyze`、`/speckit-checklist`）→ `/speckit-implement` → `/speckit-converge`；没有锁恢复，用 Git 恢复。

## 9. 宿主兼容矩阵

观测日期 2026-12-01（完整证据与未验证边界见 [AGENT_SKILL_LOAD.md](docs/AGENT_SKILL_LOAD.md)）。

| Agent | 安装计划 | 文件安装 | 原生发现 | 原生工作流 | 说明 |
|---|---|---|---|---|---|
| Claude Code | 支持 | 支持（`.claude/skills/`） | `PASS`（9/9 Spec Kit，39/39 AI Hero） | `PARTIAL`（AI Hero `to-spec`/`to-tickets` 只有斜杠命令入口与文档加载路径；命名日志中 0 个 `Skill` tool_use，保持 `WIRED_NOT_VERIFIED`/`UNKNOWN`；`implement` 被宿主权限阻断；Spec Kit `specify` 被阻断） | `CLAUDE_CODE_SIMPLE=1` 会隐藏 `Skill` 工具与项目级 Skills |
| Codex | 支持 | 支持（`.agents/skills/`） | `PARTIAL` | `BLOCKED`（Windows 沙箱） | 宿主环境问题，不是目录映射缺陷 |
| OpenCode | 仅导航与交接 | 不支持 | `NOT_RUN` | `NOT_RUN` | 不宣称上游工作流已加载 |

平台：Windows 11 本地已验证；Linux CI 通过；macOS 未实机验证。WSL2 Ubuntu-22.04 于 2026-12-02 尝试：nvm 已安装 Linux 原生 Node 24（可用），但宿主 WSL 服务超时（`Wsl/Service/0x8007274c`）导致 CLI 注册未取得回执，保持 `NOT_RUN`。

## 10. 仓库结构与文档导航

```text
X-SuperPlay-Dev-Workbench/
├── README.md · AGENTS.md · CLAUDE.md
├── CONTRIBUTING.md · SECURITY.md · ENGINEERING_PROFILE.yaml
├── bin/xander.mjs          # npm bin 入口
├── src/                    # 浏览器安全领域模块 + Web UI + Agent 契约（纯函数）
├── tools/                  # CLI 实现、plan 组合、检查、构建与安全门禁
├── test/                   # node:test 测试套件（本地全量运行；CI 跳过依赖本地上游夹具的用例；计数规则见 §11）
├── docs/                   # 架构、CLI、方法、路线包、学习材料与历史回执
├── migration/              # 迁移清单与历史溯源
└── .github/                # CI、Pages、Issue/PR 模板、Dependabot
```

| 主题 | 文档 |
|---|---|
| 外部项目 Agent 入口与执行契约 | [AGENT_ENTRY.md](docs/AGENT_ENTRY.md) |
| 架构、依赖方向与安全边界 | [ARCHITECTURE.md](docs/ARCHITECTURE.md) · [CLI_REFERENCE.md](docs/CLI_REFERENCE.md) · [DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| 方法体系与存量工程 | [METHOD.md](docs/METHOD.md) · [BROWNFIELD-ENGINEERING.md](docs/methods/BROWNFIELD-ENGINEERING.md) · [AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md](docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md) |
| 上游来源与试点模板 | [UPSTREAM-SOURCES.md](docs/methods/UPSTREAM-SOURCES.md) · [PROJECT-PILOT.md](docs/methods/PROJECT-PILOT.md) · [SKILL-ENGINEERING-FACTORY.md](docs/methods/SKILL-ENGINEERING-FACTORY.md) |
| 路线包与产品开发指南 | [saas.md](docs/routes/saas.md) · [enterprise.md](docs/routes/enterprise.md) · [mini-program.md](docs/routes/mini-program.md) · [app.md](docs/routes/app.md) · [PRODUCT-GUIDES.md](docs/learning/PRODUCT-GUIDES.md) |
| 学习体系与协作规则 | [START-HERE.md](docs/learning/START-HERE.md) · [GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md) · [COLLABORATION.md](docs/COLLABORATION.md) · [MATURITY.md](docs/MATURITY.md) |
| 路线图、迁移与历史回执 | [ROADMAP.md](docs/ROADMAP.md) · [MIGRATION.md](docs/MIGRATION.md) · [目录迁移](docs/research/2026-12-01-catalog-migration.md) · [历史回执索引](docs/history/README.md) |

关联学习执行仓（只作按需知识索引，不构成运行时依赖）：[X-SuperPlay-FullStack-Learning-OS](https://github.com/Xander-Xai/X-SuperPlay-FullStack-Learning-OS)。

## 11. 验证边界

- **本地**：2026-12-13 在 Windows 11 / Node 24 对候选运行 `npm run verify`：**362 total / 362 pass / 0 skip / 0 fail**（LOCAL）。CI 运行同一套件为 **362 total / 356 pass / 6 skip / 0 fail**；6 项 skip 为 5 项依赖本地 AI Hero / Spec Kit 夹具加 1 项仅 Windows 运行，**skip 不计为 pass**。以 [CI 运行记录](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/actions/workflows/ci.yml) 为准，本文档不重复维护动态数字；引用计数时必须同时给出日期、环境与候选 SHA。
- **未完成（保持记录，不宣称完成）**：`AC05` 真实宿主原生完整工作流 = `NOT_RUN/BLOCKED`；`AC11` 端到端证据闭环 = `PASS_WITH_CAVEATS`；`D20/H09` 真实客户治理/效率实测 = `NOT_RUN`。
- **不代表**：CI 绿灯与 Pages 部署只证明本仓的构建、测试与静态发布；**不代表生产就绪**，也不代表上游原生调用（`NATIVE_INVOCATION` / `WORKFLOW_VERIFIED`）、真实设备、真实 SaaS 租户隔离、微信小程序审核或客户验收已完成。

## 12. 版本与发布

- **稳定 Release**：Git tag + [GitHub Releases](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/releases) 是版本追溯的唯一权威来源；当前稳定标签为 `v0.7.1`，本仓不维护第二份 `CHANGELOG.md`。
- **未发版 `main`**：相对 `v0.7.1` 仍有尚未打 tag 的增量（含 `xander plan` / `AGENT_EXECUTION_CONTRACT`）。`package.json` 与 `src/catalog.mjs` 的 `RUNTIME.version` 仍为 `0.7.1`，不能据此判断 `main` 与标签能力相同。
- **静态发布**：`main` 合并后由 [Pages 工作流](.github/workflows/pages.yml) 部署[在线工作台](https://xander-xai.github.io/X-SuperPlay-Dev-Workbench/)；这只是本仓静态站点的部署，不是版本发布，也不发布 npm 包或服务端。
- `v0.7.0` 标签的发布提交早于 MIT LICENSE，从该标签安装的副本不包含 LICENSE；`v0.7.1` 起稳定标签包含 LICENSE。

## 13. 贡献、安全与许可

- 贡献流程、分支与 PR 规则：[CONTRIBUTING.md](CONTRIBUTING.md)；仓库治理的权威规则是 [AGENTS.md](AGENTS.md)。
- 漏洞披露与密钥扫描边界：[SECURITY.md](SECURITY.md)。不要在公开 Issue / PR 中提交凭据或私有数据。
- **许可**：本仓库采用 [MIT License](LICENSE)。允许商业使用、修改与再分发，但须保留版权与许可声明。第三方上游项目各自保留其许可证，不因本仓的 MIT 许可而改变。MIT 仅覆盖本仓库自有代码、文档与能力映射，不自动覆盖已退役 Skills 或第三方 Skill 实现。
