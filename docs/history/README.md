# 历史回执索引

本目录保存已经完成使命的历史审计与验收回执。它们的正文**保持原始事实，不随后续架构演进而改写**。

> 这些文件不是当前事实来源。当前架构、命令与版本请以 [ARCHITECTURE.md](../ARCHITECTURE.md)、[CLI_REFERENCE.md](../CLI_REFERENCE.md)、[ROADMAP.md](../ROADMAP.md) 和 [MIGRATION.md](../MIGRATION.md) 为准。

| 文件 | 日期 | 范围 | 结论摘要 | 当前状态 |
|---|---|---|---|---|
| [FINAL_ENGINEERING_MIGRATION_AUDIT.md](FINAL_ENGINEERING_MIGRATION_AUDIT.md) | 2026-10-31 | 旧 Engineering OS → Workbench 的工程内容迁移 | 冻结快照 106/106 文件有明确去向；内容迁移 PASS；真实项目 / 真机 / 生产验收 `NOT_RUN` / `BLOCKED` | 历史回执；运行时版本 `0.3.0` 已被后续版本取代 |
| [SECURITY_AND_MIGRATION_INDEPENDENT_ACCEPTANCE.md](SECURITY_AND_MIGRATION_INDEPENDENT_ACCEPTANCE.md) | 2026-10-31 | 安全 P0 整改与迁移独立复核（PR #21） | 密钥输出、fail-closed、跨仓 Git 边界等 Gate PASS；外部人工复核 `NOT_RUN` | 历史回执；安全机制此后继续演进 |

## 阅读提示

- 文中出现的 `xeng`、`tools/xeng.mjs`、`src/workspace.mjs`、`src/starter.mjs`、`src/orchestration.mjs`、内置 `skills/` 等，都是**当时**的真实系统组成。它们已于 2026-11-30 至 2026-12-02 退役，当前唯一正式 CLI 是 `xander`（`bin/xander.mjs` + `tools/xander.mjs`）。
- 文中提到的旧仓库名称与 commit 只作历史溯源，不构成本仓的运行时依赖或同步承诺。
- 2026-12-02 起本仓库采用 MIT License；本目录历史回执中的许可证描述（如 `UNLICENSED-PROPRIETARY`）保持当时事实，不随后续变更改写。
- 2026-12-02 的仓库治理只移动了这两个文件的位置（根目录 → `docs/history/`），并同步了因移动而失效的相对链接；事实、结论与验证数据均未改写。原始内容可通过 Git 历史核对。
