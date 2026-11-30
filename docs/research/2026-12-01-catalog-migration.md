# Catalog Migration 与统一入口记录

日期：2026-12-01。基线：`feat/oss-first` 的 `98bddff`（PR #47）。本分支 `feat/catalog-migration` 明确依赖 PR #47，不绕过合并规则。

## 目标

把 Workbench 从“自建工程方法框架”收敛为“成熟开源方案的选型、装配、使用导航、进度恢复和交付工作台”。旧模块有网站/测试消费者，不是永久保留理由；本次迁移这些消费者并删除被上游替代的自建能力。

## 删除清单

| 删除项 | 内容 | 原因 |
|---|---|---|
| `skills/` | 14 个内置候选 Skill 目录 | 由 AI Hero / Spec Kit 的上游 Skill 替代 |
| `tools/skill-kit.mjs` | 自建安装器、锁、回执、回滚 | 官方 `skills` CLI 已安装、恢复、校验 |
| `src/install-contract.mjs` | 依赖闭包与复制契约 | 只服务于已删除的 skill-kit |
| `src/starter.mjs` | 自建 Spec / Tickets 模板 | 重复上游原生 Spec/Tickets |
| `src/workspace.mjs` | 19 份工作区资产生成器 | 重复上游原生文档与模板 |
| `test/install.test.mjs`、`test/assemble.test.mjs`、`test/starter.test.mjs`、`test/workspace.test.mjs` | 上述模块的测试 | 模块已删除 |
| `docs/SKILL_KIT.md`、`docs/CATALOG_CHANGES.md` | 旧安装器与旧 catalog 流程文档 | 已失效 |
| `xeng assemble`、`xeng agent-check`、`npm run skills` | 已失效 CLI 入口 | 依赖已删除的安装器 |
| 14-Skill 固定数量断言 | `engine.mjs` 与 `test/engine.test.mjs` | 能力映射不再有固定数量 |

保留：11 阶段导航、4 条路线、13 种任务、17 个 Profiles、证据模型、Playbooks、Git 建议、路线包、交付兼容视图（只读）、协作模式与人工 Gate。

`SKILLS` 现在是只读能力映射 `status: "TAXONOMY"`，没有 `bundle`、`installMethod`、`tests`、`owner`、`license` 字段，不安装任何文件。

## 迁移记录

`migration/eng-os-semantic-reconciliation-20261031.json` 新增 `retired_implementation_paths`、`retired_at`、`retirement_note`；历史条目保留，测试只跳过明确退役的路径，不重写冻结快照。

## 统一入口

Web 与 CLI 共用 `src/oss-first.mjs` 的 `recommend()`：

```bash
node tools/xeng.mjs recommend --task feature --scope large
node tools/xeng.mjs recommend --text "修复登录 bug"
node tools/xeng.mjs recommend --task container
```

- 输出 `workflow`（direct / ai-hero / spec-kit / specialist）、`reason`、`specialist`、`doNotInstall`。
- 关键词命中多个任务时返回 `BLOCKED`，要求澄清或显式选择，不猜参数。
- 网站“项目启动器”新增同名选型面板，展示为什么推荐、完整方案、需要/不需要安装、如何执行、原生文档、下一步；网站不安装、不联网。
- 专项场景补齐 Docker Compose、Playwright Web 测试、AI/RAG/Agent Eval 的选择与官方按需安装提示；工作台不安装这些工具，也不自建测试框架或评测引擎。

## 原生进度

新增 `xeng status --target <dir> [--json]`，只读：

- AI Hero：`.scratch/<feature>/spec.md` 与 `issues/NN-*.md` 的 Status、复选框、`Blocked by`。
- Spec Kit：`.specify/feature.json` 指向的 `specs/<n>-<feature>/{spec,plan,tasks}.md`。
- Git：branch、HEAD、dirty。

不建任务数据库，不把摘要当权威来源。

实测（AI Hero fixture，跨进程重新读取）：

```text
Native progress: D:\Temp\AI-Agents\claude\oss-first-2026-11-30\ai-hero
Git: no repo

[ai-hero] quote-totals
goal: Quote totals
done: 2 · pending: 0 · blocked: 0
next: all tickets complete; run code review and human acceptance
```

## 专项实跑：Docker Compose

隔离目录 `D:\Temp\AI-Agents\claude\compose-specialist-2026-11-30`，`nginx:alpine` + 静态页 + healthcheck：

```bash
docker compose up -d --wait
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:4190/   # 200
docker compose ps                                               # running healthy
docker compose down -v
```

`up --wait` 输出 `Healthy`；HTTP 200；`down -v` 移除容器与网络。不是生产部署。

## 真实业务纵切验收（Workbench 自身）

选择：`xeng recommend --task feature --scope small --workflow direct`（在本仓做有界改动，不安装框架）。

| 步骤 | 实际结果 |
|---|---|
| 需求 | 新会话能读取原生进度：目标、已完成、未完成、阻塞、下一步 |
| 选型 | `direct`，拒绝安装 AI Hero/Spec Kit |
| 装配 | 无（direct 不安装） |
| 原生开发 | `xeng status` + `test/status.test.mjs` |
| 进度读取 | 对 AI Hero fixture 输出 done 2 / pending 0 / next |
| 新会话恢复 | 独立进程再次运行 `status`，结果一致 |
| 测试 | `npm test` 164/164（当时）；收尾后 167/167 |
| 交付 | `npm run build` 通过；Docker Compose 专项单独跑通 |

## 最终收尾（2026-12-01）

### 1. 选型命令统一

问题：网站用 `task / text / scope / risk` 得出推荐，但生成的安装命令只带 `--task`；CLI 重新选择时可能从 Spec Kit 落到 AI Hero。

修复：

- `src/oss-first.mjs` 新增 `upstreamInstallCommand(recommendation, agent)`，网站显示与复制按钮共用同一函数。
- 命令携带 `--task`、`--scope`、`--risk` 与最终 `--workflow`；`direct` / `specialist` 返回空命令。
- `recommend({ workflow })` 与规则结果一致时返回 `confidence: "pinned"`、`override: false`；只有真正不一致才是 `user override`。

实测（无网络，`upstream plan`）：

| 场景 | 网站 / `recommend` | 生成命令 | CLI 重新推导与 plan |
|---|---|---|---|
| 大型 feature | `spec-kit` | `--task feature --scope large --workflow spec-kit ...` | `spec-kit` · `specify-init` |
| 常规 feature | `ai-hero` | `--task feature --workflow ai-hero ...` | `ai-hero` · `skills-add` |
| 简单 bug | `direct` | 无安装命令 | 不安装框架 |
| 专项 container | `specialist` | 无安装命令 | 不安装通用框架 |

### 2. 初学者指南修正

- README 顶部新增《从哪里开始》：先选主工作流，再安装，再用上游原生命令；11/8/18 只作可选导航。
- AI Hero：首次 `/setup-matt-pocock-skills` 配置 Issue Tracker、五个 triage 标签与 domain docs；需求未确认先 `/grill-with-docs`，已确认再 `/to-spec` → `/to-tickets` → `/implement`。
- Spec Kit 1.4.5：补全 `/speckit-clarify`、`/speckit-analyze`、`/speckit-checklist` 等原生入口。
- 明确 AI Hero 的锁恢复（`skills-lock.json` + `--frozen-lockfile`）与 Spec Kit 的项目恢复（Git 或重新 `specify init`）不是同一种机制；不为 Spec Kit 承诺锁恢复。
- 网站启动器新增 `native-start` 面板；把“候选 Skills”改为“能力映射”，并说明网站不安装、CLI 仅在确认后安装。
- 修正 `xeng status` 的 Git 干净状态显示（此前恒显示 dirty）。

### 3. 真实验收

- 已在 CLI 层验证选型、生成命令与 `upstream plan` 一致（上表）。
- 原生入口 `NATIVE_INVOCATION` / `WORKFLOW_VERIFIED` 仍为 `NOT_RUN`：本次交互会话的工作目录没有加载 fixture 内的 AI Hero / Spec Kit Skill，无法在会话内原生调用 `/to-spec` 或 `/speckit-*`。没有启动嵌套 Agent、没有绕过权限。
- 最短人工步骤见 [docs/AGENT_SKILL_LOAD.md](../AGENT_SKILL_LOAD.md)。

## 验证

- `npm run check`：PASS（11 stages / 13 tasks / 17 profiles / capability map / `native-start` DOM id）。
- `npm run verify`：PASS，167 passed / 0 failed / 0 skipped（新增：选型命令回推、pin 语义、Git 干净状态）。
- `npm run build`：PASS。
- `xeng doctor .`：no drift findings。
- 网站 HTTP 冒烟：index 200、`src/app.mjs` 200、`src/oss-first.mjs` 200、`tools/check.mjs` 404，`native-start` 面板存在。
- 网站视觉截图：`NOT_RUN`，当前 harness 没有浏览器截图工具；未用代码阅读代替截图结论。

## 未执行 / 边界

- 原生 Skill 调用与完整 `WORKFLOW_VERIFIED`：`NOT_RUN`（会话未加载 fixture 内 Skill）。未启动嵌套 Agent、未绕过权限；最短人工步骤见 [docs/AGENT_SKILL_LOAD.md](../AGENT_SKILL_LOAD.md)。
- Codex、WSL2、生产部署：`NOT_RUN`。
- Playwright 与 AI Eval：只完成选型与官方安装导航，未在真实项目执行。
- 网站视觉验收：只做 HTTP 与 DOM id 冒烟，没有截图。

## 复现

```bash
npm run verify && npm run build
node tools/xeng.mjs recommend --task feature --scope large --json
node tools/xeng.mjs status --target <native-project> --json
node tools/xeng.mjs upstream install --task feature --target <project> --agent claude-code --apply --confirm-reviewed
```
