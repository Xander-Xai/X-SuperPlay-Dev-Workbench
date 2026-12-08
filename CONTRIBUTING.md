# Contributing

本文件是本仓的贡献约定。项目本地规则、`AGENTS.md` 与 `CLAUDE.md` 优先；两者冲突时以 `AGENTS.md` 为准。

## 1. 开发环境

- Node.js ≥ 20（CI 使用 22，本地 24 也通过）。
- 零运行时依赖；不要运行 `npm install` 添加依赖。
- 代码面向 Windows、macOS、Linux。已验证 Windows 11 本地与 Ubuntu CI；macOS 未实机验证。WSL2 Ubuntu-22.04 于 2026-12-02 尝试，但只有 Windows 侧 Node/npm，没有 Linux 原生 Node ≥20，因此未注册，保持 `NOT_RUN`。Windows 本地夹具存在时为 0 skip；CI 的 6 项 skip 为 5 项缺失的本地上游夹具加 1 项仅 Windows 运行的测试，跳过的测试不计为通过。

## 2. 分支与提交

- 从 `main` 创建短分支：`feat/<slug>`、`fix/<slug>`、`chore/<slug>`、`docs/<slug>`。
- 一个分支一个意图；不建立长期 `develop`/`staging` 分支。
- Conventional Commits，祈使句，主题 ≤72 字符。
- 不 force-push 共享分支；不回退他人的未提交工作。
- PR 只通过 PR 合并到 `main`；合并前 `verify` 必须在 head commit 上为绿。
- Agent 提交的 PR 需所有者对该 PR 明确批准后才能合并；绿灯、已合并的同类 PR 或笼统的“治理仓库”指令都不构成批准。

## 3. 验证

```bash
npm run verify    # check + dependency scan + security gate + tests
npm run build     # 构建并审计 Pages 白名单
```

`npm run verify` 不包含 `build` 与站点 smoke test；改动站点或发布相关文件时两者都要跑。

2026-12-08 的基线：Windows 11 / Node 24 本地 `npm run verify` 为 268 passed / 0 failed / 0 skipped。CI 的 6 项 skip 为 5 项缺失的本地上游夹具加 1 项仅 Windows 运行的测试。以 CI 运行记录为准确认当前数字，避免在多份文档重复维护动态计数。

单文件或单测试：

```bash
node --test test/engine.test.mjs
node --test --test-name-pattern="catalog contains" test/engine.test.mjs
```

## 4. 代码风格

- prose 文档用中文；代码、注释、CLI 输出、测试名与提交信息用英文。
- 浏览器代码不得导入 `node:` 模块；`src/` 不得依赖 `tools/`。
- 新模块必须同步：`src/app.mjs` 导入、`tools/build-site.mjs` 的 `FILES`、`tools/check.mjs` 的 `required`；新 UI 区域还要加 `id`。
- 不新增运行时依赖；不复制第三方 Skill 正文；不提交密钥或生产数据。

## 5. Issue

- 新 issue 使用 `.github/ISSUE_TEMPLATE/` 的 `task.md`（能力/缺口）或 `bug.md`（缺陷）。
- 每条验收项后面写证据：命令、运行环境、确切 commit SHA 与结果。
- `PLAN_ONLY`、`PARTIAL`、`NOT_RUN`、`BLOCKED`、`UNKNOWN` 都不算完成；没完成就保持 open，并把剩余项列出来。
- 关闭前把证据写进 issue 本身（或链接到可复核的 PR 检查），不要只写「已修复」。
- 公开 issue 不贴私有源码、客户数据、凭据或含凭据的截图；安全问题按 [SECURITY.md](SECURITY.md) 走私下报告。

## 6. 测试约定

- 用 `node:test` 与 `node:assert/strict`。
- 一个测试验证一个行为；测试名描述期望行为。
- Bug 修复先写复现测试，再改代码。
- 不删除或弱化失败断言来换取通过；先判断测试是否真的错了，再单独提交修改理由。
- 生成产物保持 `DRAFT_NOT_EXECUTED`；证据保持 `NOT_RUN`，除非有真实执行回执。

## 7. 文档与链接

- 新文档链接进 `README.md` 的文档索引。
- 已完成使命的审计与验收回执放入 `docs/history/` 并在其索引中登记；只移动位置，不改写历史事实。
- 命令示例必须可直接执行；路径必须可解析。
- 平台/合规规则标注观测日期，不写成永久承诺。
- 不把 `docs/` 或 `skills/` 当成已发布站点内容。

## 8. 发布

本仓的发布就是 `main` 合并后由 `.github/workflows/pages.yml` 部署静态站点。没有 npm 包发布，也没有服务端部署。

- 运行时版本同时写在 `package.json` 与 `src/catalog.mjs` 的 `RUNTIME.version`，两者必须一致。
- 版本追溯以 GitHub Releases 为唯一权威来源；不维护第二份 `CHANGELOG.md`。
- 发布说明必须保留真实测试数据、跳过原因与未验证边界。

详见 [DEPLOYMENT.md](docs/DEPLOYMENT.md)。

## 9. 许可证与贡献边界

本仓库采用 [MIT License](LICENSE)。允许商业使用、修改与再分发，但须保留版权与许可声明。提交贡献即表示你有权提供该内容，并同意它按本仓的 MIT License 分发；不要提交无权重新授权的企业资产或第三方内容。第三方上游项目各自保留其许可证，不因本仓的 MIT 许可而改变。MIT 仅覆盖本仓库自有代码、文档与能力映射，不自动覆盖已退役 Skills 或第三方 Skill 实现。

## 10. 提交前检查

- [ ] `npm run verify` 通过
- [ ] 涉及站点时 `npm run build` 通过
- [ ] 涉及 UI 时 1440px / 390px 截图与 Console 检查完成
- [ ] PR 描述包含 Why、Scope、Verification（命令+结果）、Risks、Rollback
- [ ] 未提交密钥、`.env`、生产数据或私有材料
