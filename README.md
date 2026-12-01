# X-SuperPlay Dev Workbench

面向 AI Coding Agent 的软件工程工作台，提供唯一主工作流选型、存量工程治理、十一阶段工程导航、Profiles 约束与交付证据验证。

> **核心原则**：生成 ≠ 已安装 ≠ 已测试 ≠ 已发布 ≠ 已验收。所有导出产物为 `DRAFT_NOT_EXECUTED`，未取得真实回执的证据默认 `NOT_RUN`。

## 解决什么问题

- **避免重复造轮子**：不再内置第二套研发框架或本地 Skill 安装器，而是根据任务、范围与风险选出唯一主工作流（`direct` / `ai-hero` / `spec-kit` / `specialist`）。
- **防止多工作流冲突**：同一任务只运行一个权威需求/任务体系，明确列出 `doNotInstall` 边界。
- **区分文档与真实交付**：区分代码检查、真实环境与消费者验收三层证据，禁止用静态检查或 CI 绿灯冒充真机/生产验收。

## 在线入口

- 静态工作台：<https://xander-xai.github.io/X-SuperPlay-Dev-Workbench/>
- 浏览器端纯静态运行（CSP `connect-src 'none'`），不联网、不上传代码、不安装本地工具。

## Quick Start

需要 Node.js ≥ 20 与 Git。零运行时依赖，无需执行 `npm install`。

### 1. 获取并校验仓库

```bash
git clone https://github.com/Xander-Xai/X-SuperPlay-Dev-Workbench.git
cd X-SuperPlay-Dev-Workbench
npm run verify
npm run dev
```

打开 <http://127.0.0.1:4173>（仅监听本机 `127.0.0.1`，拒绝提供 `tools/`、`test/` 与点文件）。

### 2. 注册全局 `xander` CLI（推荐）

在 Workbench 仓库根目录执行本地全局链接（不发布到 npm 公共仓库）：

```bash
npm link
xander version
```

注册后可在**任意项目目录**直接运行 `xander`：

```bash
cd ../your-project
xander recommend --task feature
xander upstream plan --task feature --target . --agent claude-code
xander upstream install --task feature --target . --agent claude-code --apply --confirm-reviewed
xander status --target .
```

- **更新**：在 Workbench 仓库目录执行 `git pull && npm run verify`；因 `npm link` 直接指向本地仓库，代码更新即时生效。
- **卸载**：执行 `npm unlink -g x-superplay-dev-workbench`。
- **多环境说明**：Windows（PowerShell / CMD）与 WSL2（Linux）属于独立运行环境，需在各自环境中分别执行一次 `npm link`；若系统中已存在同名 `xander` 命令，请勿强制覆盖，使用下方备用入口。
- **尚未注册时的备用入口**：任意目录运行 `node <workbench>/tools/xander.mjs <command>`，或在 Workbench 仓库内运行 `npm run xander -- <command>`。旧命令 `xeng`、`npm run xeng` 与 `tools/xeng.mjs` 已于 v0.7.0 彻底退役，不再保留兼容入口。

## 核心能力

| 入口 | 作用 |
|---|---|
| **项目启动器** | 选择交付对象、任务类型、范围与风险 → 实时推导唯一主工作流与 CLI 命令，组合 Profiles 并导出 Markdown / JSON Manifest 与单阶段 Agent 交接 |
| **工作流浏览器** | 只读查看 11 个工程阶段、4 条路线 SOP 与路线包、13 种任务路由、17 个 Profiles、Git 工作流、L0–L6 成熟度缺口、协作模式、存量工程导航与 A/B/C/D 等级义务 |
| **工程 Playbook** | 4 份操作手册：AI 应用日常研发、企业 RAG 从零、企业 Agent 从零、存量工程（Brownfield）治理 |
| **证据与改进** | 证据状态机与三层阶梯；本地只读导入 `LOCAL_EVIDENCE_REPORT`（固定 `IMPORTED_NOT_TRUSTED`）并核对缺失 Gate |

## 工作流选型（Open Source First）

一次任务只选一个权威主工作流；项目类型与 Tier 不决定工作流，避免小改动被强行套用重流程：

| 工作流 | 适用条件 | 固定版本与安装边界 |
|---|---|---|
| `direct` | 小型确定改动、低风险重构、文档/常规依赖更新 | 不安装任何框架，直接运行项目已有测试 |
| `ai-hero` | 常规功能开发、高风险 Bug、中等重构与架构审计 | 固定 `skills@1.9.1` + `mattpocock/skills@255351f0a1d3a3a1b6fcf87200c1110f5e8c5777`（仅 `--apply --confirm-reviewed` 后安装） |
| `spec-kit` | 新产品、跨模块大范围改造、要求强可追溯或迁移 | 固定 `specify-cli==1.4.5`（存量项目仅在干净 Git worktree 显式启用 `--existing-worktree`） |
| `specialist` | 安全、性能、事故、发布、容器、Web 测试、AI Eval | 复用项目已有工具（如 Docker Compose / Playwright / 项目 Eval），不安装通用框架 |

原生工作流入口：
- **AI Hero**：首次 `/setup-matt-pocock-skills` → 需求未定先 `/grill-with-docs`（或 `/grilling`），已确认再 `/to-spec` → `/to-tickets` → `/implement`；支持 `xander upstream restore` 按 `skills-lock.json` 恢复。
- **Spec Kit**：`/speckit-constitution` → `/speckit-specify` →（`/speckit-clarify`）→ `/speckit-plan` → `/speckit-tasks` → `/speckit-implement` → `/speckit-converge`；无锁恢复，使用 Git 恢复。

## 系统架构

两套运行入口共享同一份浏览器安全的领域目录（数据单向流动，`src/` 永不依赖 `tools/`）：

```text
Domain Catalog:   src/catalog.mjs (11 stages, 13 tasks, 17 profiles, capability map)
                       ├── src/route-packs.mjs   (4 route packs, PREFLIGHT, stage flows)
                       ├── src/brownfield.mjs    (capabilities, change classes, tooling, SOP)
                       └── src/playbooks.mjs · src/git-workflow.mjs · src/delivery.mjs · src/collaboration.mjs
Shared App:       src/routing.mjs ──► src/engine.mjs ──► src/handoff.mjs (+ src/oss-first.mjs)
Evidence:         src/evidence.mjs · src/evidence-identity.mjs · src/baseline.mjs · src/maturity.mjs
Presentation/CLI: index.html + styles.css + src/app.mjs  |  bin/xander.mjs + tools/xander.mjs + tools/oss-install.mjs + tools/project-probe.mjs
Quality/Pages:    tools/check.mjs · tools/dependency-scan.mjs · tools/security-gate.mjs · tools/build-site.mjs
```

详细职责与边界见 [架构与所有权](docs/ARCHITECTURE.md)。

## CLI 示例

```bash
xander recommend --task refactor --mode existing --scope large --risk medium
xander brownfield --lang javascript
xander playbook brownfield
xander init ../your-project --profile saas,web,backend --tier B --dry-run
xander audit .
xander doctor .
xander maturity . --json
xander route-pack saas --json
npm run probe -- --target ../your-project --type saas --output project-baseline.json
```

完整命令与退出码见 [CLI 参考](docs/CLI_REFERENCE.md)。

## 使用场景

- **四条交付路线**：SaaS、企业自研系统、微信小程序、移动 APP（Flutter / RN / Android / iOS 择一），详见代码生成的 [路线包](docs/routes/saas.md) 与 [合规 Gate](docs/ROUTE_COMPLIANCE.md)。
- **存量工程（Brownfield）治理**：接管陌生仓库、只读架构审计、技术债排序、行为基线保护、渐进迁移与架构防退化，见 [存量工程方法](docs/methods/BROWNFIELD-ENGINEERING.md)。
- **AI 应用 / RAG / Agent**：评测数据集、工具契约、HITL 权限边界与诊断，见 [工程 Playbook](docs/PLAYBOOKS.md)。

## 文档导航

| 主题 | 文档 |
|---|---|
| 架构、依赖方向与安全边界 | [ARCHITECTURE.md](docs/ARCHITECTURE.md) · [CLI_REFERENCE.md](docs/CLI_REFERENCE.md) · [DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| 方法体系与存量工程 | [METHOD.md](docs/METHOD.md) · [BROWNFIELD-ENGINEERING.md](docs/methods/BROWNFIELD-ENGINEERING.md) · [AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md](docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md) |
| 上游来源与试点模板 | [UPSTREAM-SOURCES.md](docs/methods/UPSTREAM-SOURCES.md) · [PROJECT-PILOT.md](docs/methods/PROJECT-PILOT.md) · [SKILL-ENGINEERING-FACTORY.md](docs/methods/SKILL-ENGINEERING-FACTORY.md) |
| 路线包与产品开发指南 | [saas.md](docs/routes/saas.md) · [enterprise.md](docs/routes/enterprise.md) · [mini-program.md](docs/routes/mini-program.md) · [app.md](docs/routes/app.md) · [PRODUCT-GUIDES.md](docs/learning/PRODUCT-GUIDES.md) |
| 学习体系与协作规则 | [START-HERE.md](docs/learning/START-HERE.md) · [GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md) · [COLLABORATION.md](docs/COLLABORATION.md) · [MATURITY.md](docs/MATURITY.md) |
| 路线图、迁移与历史溯源 | [ROADMAP.md](docs/ROADMAP.md) · [MIGRATION.md](docs/MIGRATION.md) · [2026-12-01 目录迁移](docs/research/2026-12-01-catalog-migration.md) · [历史审计](FINAL_ENGINEERING_MIGRATION_AUDIT.md) |

> 关联学习执行仓（只作按需知识索引，不构成运行时依赖）：[X-SuperPlay-FullStack-Learning-OS](https://github.com/Xander-Xai/X-SuperPlay-FullStack-Learning-OS)。

## 当前能力与验证边界

- **本地与 CI 验证**：以当前分支 `npm run verify`、`npm run build` 及 [GitHub Actions (Workbench checks)](.github/workflows/ci.yml) 与 [Pages 发布工作流](.github/workflows/pages.yml) 的实际运行结果为准。
- **已退役机制**：本地 `tools/skill-kit.mjs`、内置 `skills/`、`src/workspace.mjs`、`src/starter.mjs`、`src/orchestration.mjs` 与 `xeng assemble` / `agent-check` / `orchestrator` 已于 2026-11-30～2026-12-01 退役；旧 CLI 入口 `xeng`、`tools/xeng.mjs`、`npm run xeng` 与 `xengDryRun` 亦于 2026-12-02（v0.7.0）彻底退役，由 `xander`（`bin/xander.mjs` + `tools/xander.mjs`）作为唯一正式入口；`SKILLS` 仅作只读能力映射。
- **未验证边界**：本仓 CI 通过与 Pages 部署只证明静态站点构建与离线 CLI 测试通过，**不代表**上游原生调用（`NATIVE_INVOCATION` / `WORKFLOW_VERIFIED`）、真实 SaaS 租户隔离、微信小程序真机审核或外部用户验收已通过。详情见 [AGENT_SKILL_LOAD.md](docs/AGENT_SKILL_LOAD.md)。

## 贡献、安全与许可

- 贡献流程与分支/PR 规则：[CONTRIBUTING.md](CONTRIBUTING.md)
- 漏洞披露与密钥扫描边界：[SECURITY.md](SECURITY.md)
- 许可证：本仓库当前未声明开源许可证（未提供 `LICENSE` 文件）；未经所有者明确许可不得再分发。
