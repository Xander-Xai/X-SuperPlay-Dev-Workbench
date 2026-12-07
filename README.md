# Xander · X-SuperPlay Dev Workbench

[![Release](https://img.shields.io/github/v/release/Xander-Xai/X-SuperPlay-Dev-Workbench)](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/releases)
[![verify](https://img.shields.io/github/actions/workflow/status/Xander-Xai/X-SuperPlay-Dev-Workbench/ci.yml?label=verify)](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

面向 AI Coding Agent 的工程工作台：用一个 CLI 完成工程诊断、唯一主工作流选型、固定版本上游安装、原生进度读取与交付证据校验。

> 核心边界：生成 ≠ 已安装 ≠ 已测试 ≠ 已发布 ≠ 已验收。导出产物固定为 `DRAFT_NOT_EXECUTED`；没有真实执行回执的证据保持 `NOT_RUN`。

在线工作台：<https://xander-xai.github.io/X-SuperPlay-Dev-Workbench/>

## 它是什么，不是什么

| 它是 | 它不是 |
|---|---|
| 工程诊断、工作流选型与上游安装工具 | 独立的 Coding Agent |
| 11 阶段工程导航与 Profiles 约束 | Agent Runtime、Provider 编排平台或第二套生命周期 |
| 固定版本上游工作流的官方安装适配层 | 通用包管理器，或自研上游 Skills 框架 |
| 交付证据与验证边界的记录者 | 自动完成业务开发、自动发布或自动验收的平台 |

`xander` 负责**选择并安装**一个固定的上游工作流，不代替上游工作流执行任务。`direct` 与 `specialist` 直接复用项目已有工具，不安装新框架。

## 快速开始

要求 Node.js ≥ 20 与 Git。零运行时依赖，不需要 `npm install`。

### A. 直接使用在线工作台

打开 <https://xander-xai.github.io/X-SuperPlay-Dev-Workbench/>。页面纯静态运行（CSP `default-src 'self'` / `connect-src 'none'`），不联网、不上传代码、不安装本地工具。

### B. 安装稳定版 Xander CLI（推荐）

当前稳定版本：`v0.7.1`。npm 包设置为 `private: true`，**不发布到 npm 公共仓库**；GitHub 仓库为公开仓库；安装来源是固定 Git 标签。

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

- **更新稳定版**：`git fetch --tags && git checkout vX.Y.Z`，再运行 `xander version` 确认。`npm link` 指向当前工作树，不是不可变的全局安装包；切换分支或标签会改变实际 CLI 行为。
- **卸载**：`npm unlink -g x-superplay-dev-workbench`。
- **Windows 与 WSL2**：属于独立 Node/npm 环境，需分别执行一次 `npm link`。
- **同名冲突或尚未注册**：不要强制覆盖其他 `xander`；改用 `node <workbench>/tools/xander.mjs <command>`，或在仓库内运行 `npm run xander -- <command>`。
- **旧入口**：`xeng`、`npm run xeng` 与 `tools/xeng.mjs` 已于 v0.7.0 彻底退役，不提供兼容别名。

### C. 开发 Workbench 本身

```bash
git clone https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench.git
cd X-SuperPlay-Dev-Workbench
npm run verify
npm run dev        # http://127.0.0.1:4173
```

`npm run dev` 仅监听 `127.0.0.1`，并拒绝提供 `tools/`、`test/` 与点文件。开发分支必须通过 `npm run verify` 与 PR 检查后再合并。

## 从提示词到可验收交付（推荐日常入口）

不要把聊天记录作为任务权威，也不要每轮要求 ChatGPT 重写整个计划。先选一个原生工作流，让本地 Agent 直接读批准的 Spec、任务状态与证据。风险决定是否需要独立 Reviewer。

1. 在目标环境确认 `node -v`、`xander version`、`xander audit .`；Windows 与 WSL 分别验证，不把文件安装当工作流通过。
2. 用 `xander recommend` 选唯一工作流，按原生入口澄清需求、确认 AC、拆纵向 Ticket。已有存量治理总账或原生任务系统就复用，不重建。
3. Agent 每次读取当前任务及基线 SHA，执行有界实现/测试/审查，原地更新原生任务状态或 Owner 指定的原治理总账。`xander status --target .` 只读支持的原生格式，不解析任意 Markdown 总账；后一类直接读取指定原文件。Reviewer 直接读 Spec、diff、运行结果；阶段证据就绪不等于最终验收，没有证据不标完成。
4. 按产品风险验证真实端到端、安全、性能、部署、回滚及用户验收；Review 时检查最小充分实现，交付时同步现行规范并按保留策略收口 Spec、报告及临时产物。达到批准交付目标即停止。普通修复不必做全景治理。

执行手册：[防漂移与证据闭环](docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md) · [独立协作](docs/COLLABORATION.md) · [18维治理与代码减法](docs/methods/BROWNFIELD-ENGINEERING.md) · [真实交付试点](docs/methods/PROJECT-PILOT.md) · [调研及 To-Do 覆盖对账](docs/research/2026-12-07-evidence-driven-vibe-coding.md)。

### 外部项目的 Agent 入口

目标项目里的 Coding Agent 不会自动读取本仓的 `AGENTS.md`。给 Agent 本仓路径并附一句启动指令，让它先读 [docs/AGENT_ENTRY.md](docs/AGENT_ENTRY.md)，再运行：

```bash
xander plan --target <目标项目> --type saas --task feature --requirement approved --requirement-ref SPEC-001 --json
node <workbench>/tools/xander.mjs plan ...   # 未注册全局 CLI 时
```

`plan` 只读目标、离线、不写文件，输出 `AGENT_EXECUTION_CONTRACT`：唯一主工作流、真实安装状态、当前阶段、必需证据、人类 Gate、下一步决策（可执行 / 需澄清 / 需批准 / 需证据 / 需独立审查 / 需 Owner 决策 / 外部阻塞 / 可推进 / 停止）与阻断原因。契约是执行指导，不是授权，也不是第二套任务状态；目标项目规则始终优先。

企业项目：使用 `xander route-pack enterprise --json` 查看专项路线、`xander task feature --type=enterprise --tier=A --mode=new --json` 查看任务证据计划（已有项目改 `--mode=existing`）；主工作流仍由 `xander recommend --task feature --scope large --risk high --type enterprise --traceability --json` 选择。详见 [企业生产准备与交付指南](docs/learning/PRODUCT-GUIDES.md#企业-web--管理系统)，先确定实际合同和适用义务。静态 `maturity` 不代表生产就绪。

以上是执行方法，不代表 Workbench 自动执行、运行时强制约束或真实产品验收已经完成。

## 核心命令

以下命令均与 `xander --help` 及 [CLI 参考](docs/CLI_REFERENCE.md) 一致。

```bash
# 诊断与选型（离线，不安装）
xander audit .
xander doctor .
xander maturity . --json
xander recommend --task feature
xander recommend --task refactor --mode existing --scope large --risk medium
xander route-pack saas --json
xander brownfield --lang python

# 外部项目 Agent 执行契约（只读，离线）
xander plan --target ../your-project --type saas --task feature --requirement approved --json
xander plan --target ../your-project --ledger docs/governance-ledger.md --evidence evidence.json --json

# 上游安装：先只读计划，人工审阅后才允许执行
xander upstream plan --task feature --target . --agent claude-code
xander upstream install --task feature --target . --agent claude-code --apply --confirm-reviewed

# 只读读取上游原生进度
xander status --target .
```

`upstream install` 与 `upstream restore` 是唯一可能联网的命令；只有同时给出 `--apply --confirm-reviewed` 才会调用固定版本的官方安装器。普通用户首次使用**不需要**先运行完整测试套件，也不需要启动本地网页。

## 工作流选型（Open Source First）

一次任务只选一个权威主工作流。项目类型与 Tier 不决定工作流，避免小改动被套用重流程。

| 工作流 | 适用条件 | 固定版本与安装边界 |
|---|---|---|
| `direct` | 小型确定改动、低风险重构、文档或常规依赖更新 | 不安装任何框架，直接运行项目已有测试 |
| `ai-hero` | 常规功能、高风险 Bug、中等重构与架构审计 | `skills@1.9.1` + `mattpocock/skills@255351f0a1d3a3a1b6fcf87200c1110f5e8c5777`；仅 `--apply --confirm-reviewed` 后安装 |
| `spec-kit` | 新产品、跨模块大范围改造、强可追溯或迁移 | `specify-cli==1.4.5`；存量项目仅在干净 Git worktree 下显式启用 `--existing-worktree` |
| `specialist` | 安全、性能、事故、发布、容器、Web 测试、AI Eval | 复用项目已有工具（如 Docker Compose / Playwright / 项目 Eval），不安装通用框架 |

原生入口（由所选上游工作流提供，不属于 `xander`）：

- **AI Hero**：首次 `/setup-matt-pocock-skills` → 需求未定先 `/grill-with-docs` → `/to-spec` → `/to-tickets` → `/implement`；`xander upstream restore` 可按 `skills-lock.json` 恢复缺失文件。
- **Spec Kit**：`/speckit-constitution` → `/speckit-specify` →（`/speckit-clarify`）→ `/speckit-plan` → `/speckit-tasks` → `/speckit-implement` → `/speckit-converge`；没有锁恢复，用 Git 恢复。

## Web 与 CLI 的职责

| 入口 | 职责 | 边界 |
|---|---|---|
| **Web**（`index.html` + `src/app.mjs`） | 只读浏览阶段、路线包、Profiles、证据模型与方法视图；实时推导选型与命令 | 不联网、不读写文件系统、不安装工具、不执行上游工作流 |
| **CLI**（`bin/xander.mjs` + `tools/xander.mjs`） | 诊断、选型、只读计划、固定版本安装、原生进度读取 | 默认离线；只有 `upstream install/restore` 在人工确认后联网 |

两者共用同一份浏览器安全的领域数据（`src/catalog.mjs`、`src/routing.mjs`、`src/oss-first.mjs`）。CLI 导入 `src/`，反向不成立。

## Agent 与平台兼容矩阵

观测日期 2026-12-01；完整证据与未验证边界见 [AGENT_SKILL_LOAD.md](docs/AGENT_SKILL_LOAD.md)。

| Agent | 安装计划 | 文件安装 | 原生发现 | 原生工作流 | 说明 |
|---|---|---|---|---|---|
| Claude Code | 支持 | 支持（`.claude/skills/`） | `PASS`（9/9 Spec Kit，39/39 AI Hero） | `PARTIAL`（2026-12-02：AI Hero `to-spec`/`to-tickets` 原生成功；`implement` 被宿主权限阻断；Spec Kit `specify` 被阻断） | `CLAUDE_CODE_SIMPLE=1` 会隐藏 `Skill` 工具与项目级 Skills |
| Codex | 支持 | 支持（`.agents/skills/`） | `PARTIAL` | `BLOCKED`（Windows 沙箱） | 宿主环境问题，不是目录映射缺陷 |
| OpenCode | 仅导航与交接 | 不支持 | `NOT_RUN` | `NOT_RUN` | 不宣称上游工作流已加载 |

平台：Windows 11 本地已验证；Linux CI 通过；macOS 未实机验证。WSL2 Ubuntu-22.04 于 2026-12-02 尝试，但只有 Windows 侧 Node/npm，没有 Linux 原生 Node ≥20，因此未注册，保持 `NOT_RUN`；最小需求见 [AGENT_SKILL_LOAD.md](docs/AGENT_SKILL_LOAD.md)。

## 系统架构

~~~text
Catalog       src/catalog.mjs (11 stages, 13 tasks, 17 profiles, capability map)
                 ├── route-packs.mjs · brownfield.mjs · playbooks.mjs
                 └── git-workflow.mjs · delivery.mjs · collaboration.mjs
Shared app    src/routing.mjs → src/engine.mjs → src/handoff.mjs (＋ oss-first.mjs)
Evidence      src/evidence.mjs · evidence-identity.mjs · baseline.mjs · maturity.mjs
Entry points  index.html + styles.css + src/app.mjs
              bin/xander.mjs + tools/xander.mjs + tools/agent-cli.mjs + tools/native-progress.mjs
              tools/oss-install.mjs + tools/project-probe.mjs
Quality       tools/check.mjs · dependency-scan.mjs · security-gate.mjs · build-site.mjs
~~~

数据单向流动：catalog → routing → engine → handoff。`src/` 永不依赖 `tools/`。详细所有权、证据模型与浏览器安全边界见 [ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 仓库结构

```text
X-SuperPlay-Dev-Workbench/
├── README.md · AGENTS.md · CLAUDE.md
├── CONTRIBUTING.md · SECURITY.md · ENGINEERING_PROFILE.yaml
├── bin/xander.mjs          # npm bin 入口
├── src/                    # 浏览器安全领域模块 + Web UI
├── tools/                  # CLI 实现、检查、构建与安全门禁
├── test/                   # node:test 测试套件（本地 247 项；CI 跳过依赖本地上游夹具的用例）
├── docs/                   # 架构、CLI、方法、路线包、学习材料与历史回执
├── migration/              # 迁移清单与历史溯源
└── .github/                # CI、Pages、Issue/PR 模板、Dependabot
```

## 文档导航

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

## 版本与发布

- 运行时版本在 `package.json` 与 `src/catalog.mjs` 的 `RUNTIME.version`，当前 `0.7.1`。
- `v0.7.0` 标签的发布提交早于 MIT LICENSE，从该标签安装的副本不包含 LICENSE；`v0.7.1` 起稳定标签包含 LICENSE。
- 版本追溯以 [GitHub Releases](https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench/releases) 为唯一权威来源；本仓不维护第二份 `CHANGELOG.md`。
- 发布即 `main` 合并后由 [Pages 工作流](.github/workflows/pages.yml) 部署静态站点；没有 npm 包发布或服务端部署。

## 验证边界

- **本地**：2026-12-02 在 Windows 11 / Node 24 运行 `npm run verify`，203 passed / 0 failed / 0 skipped。
- **CI**：`check → scan → security → test → build`，再启动静态站点并断言 `tools/check.mjs` 不被提供。CI 会跳过 6 项：5 项依赖本地 AI Hero / Spec Kit 夹具，1 项仅 Windows 运行；**跳过不计为通过**。
- **不代表**：CI 绿灯与 Pages 部署只证明本仓的构建、测试与静态发布；不代表上游原生调用（`NATIVE_INVOCATION` / `WORKFLOW_VERIFIED`）、真实设备、真实 SaaS 租户隔离、微信小程序审核或客户验收已完成。
- **未验证项**保持显式记录，不以静态检查或 CI 通过代替真实回执。

## 贡献、安全与许可

- 贡献流程、分支与 PR 规则：[CONTRIBUTING.md](CONTRIBUTING.md)；仓库治理的权威规则是 [AGENTS.md](AGENTS.md)。
- 漏洞披露与密钥扫描边界：[SECURITY.md](SECURITY.md)。不要在公开 Issue / PR 中提交凭据或私有数据。
- **许可**：本仓库采用 [MIT License](LICENSE)。允许商业使用、修改与再分发，但须保留版权与许可声明。第三方上游项目各自保留其许可证，不因本仓的 MIT 许可而改变。MIT 仅覆盖本仓库自有代码、文档与能力映射，不自动覆盖已退役 Skills 或第三方 Skill 实现。
