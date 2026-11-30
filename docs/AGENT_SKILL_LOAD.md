# 上游 Skill 与工作流验证记录

本文件区分五层验证，任何一层都不能由另一层代替：

1. **文件已安装**：官方安装器退出 0，锁、hash 与所选 Agent 目录匹配（`FILES_VERIFIED`）。
2. **Agent 已发现**：Agent 的发现命令列出了 Skill 路径（`AGENT_DISCOVERY`）。
3. **按文档执行**：会话读取已安装 `SKILL.md` 并按其程序产出（`DOC_FOLLOWED`）。
4. **原生调用**：Skill 工具或 `/speckit-*` 被原生调用（`NATIVE_INVOCATION`）。
5. **工作流完成**：原生调用跑完并留下真实回执（`WORKFLOW_VERIFIED`）。

`xeng upstream install/restore` 只证明第 1 层。`check-prerequisites` 成功不等于 `speckit-converge` 成功；文件存在不等于 Agent 已加载。

## 历史结论矩阵（2026-10-31，旧内置 Skill）

以下记录的是旧 `skill-kit` 内置 Skill 的实测，保留为历史，不适用于当前上游安装。

| Agent | 版本 | 安装目录 | 发现 | 调用 | 引用文件 | 结论 |
|---|---|---|---|---|---|---|
| Claude Code | 2.1.296 | `.claude/skills/<id>/` | PASS | PASS | PASS | `SKILL_LOAD_VERIFIED` |
| Codex CLI | 0.159.0 | `.agents/skills/<id>/` | PASS | BLOCKED | 未到该步 | `PARTIAL` |
| OpenCode | 1.18.35 | `.opencode/skills/<id>/` | PASS | PASS | PASS | `SKILL_LOAD_VERIFIED` |

Codex 调用被 HTTP 403 与用量上限阻断，调用保持 `BLOCKED`，没有写成 PASS。

## 当前上游安装与恢复

```bash
# 选择并安装一个固定的上游工作流
node tools/xeng.mjs recommend --task feature --json
node tools/xeng.mjs upstream install --task feature --target <project> --agent claude-code --apply --confirm-reviewed

# 文件缺失或换机：按固定锁恢复
node tools/xeng.mjs upstream restore --target <project> --agent claude-code --apply --confirm-reviewed
```

- AI Hero 安装/恢复 39 个 Skill，校验固定 commit 与完整 content hash 集合。
- 本地修改过的 Skill 目录会被识别为 `modified`；restore 默认拒绝覆盖，需显式 `--confirm-overwrite-modified`。
- Spec Kit 校验所选 Agent 的 integration、平台脚本类型、模板与 workflow 文件。
- Spec Kit 没有锁恢复；`upstream restore` 只适用于 AI Hero。Spec Kit 项目用 Git 恢复，或在空的干净目录重新 `specify init`。

## 原生工作流入口

- **AI Hero**：首次 `/setup-matt-pocock-skills` 配置 Issue Tracker（GitHub / GitLab / 本地 `.scratch`）、五个 triage 标签与 domain docs；需求未确认先 `/grill-with-docs`（或 `/grilling`）；确认后 `/to-spec` → `/to-tickets` → `/implement`（内部 `/tdd`、`/code-review`）。
- **Spec Kit 1.4.5**：`/speckit-constitution` → `/speckit-specify` →（`/speckit-clarify`）→ `/speckit-plan` → `/speckit-tasks` →（`/speckit-analyze`、`/speckit-checklist`）→ `/speckit-implement` → `/speckit-converge`。
- 这些入口是用户显式调用的 slash command；`disable-model-invocation: true` 的 AI Hero Skill 不会被模型自动触发。

## 证据位置

外部证据不提交进 Git。2026-11-30 的安装、恢复与工作流记录见 [research/2026-11-30-oss-first.md](research/2026-11-30-oss-first.md)；fixture 位于 `D:\Temp\AI-Agents\claude\`。

## 边界

- Codex、WSL2 与生产部署在当前环境为 `NOT_RUN`。
- 原生 Skill 调用与完整 `WORKFLOW_VERIFIED` 在本次记录中为 `NOT_RUN`：本次会话的工作目录没有加载 fixture 内的 Skill。
- Agent 版本变化后需重新验证，旧结论不自动延续。

### 最短人工验证步骤（原生入口）

AI Hero：在已安装的项目仓库启动 Claude Code，依次输入 `/setup-matt-pocock-skills`（完成 Issue Tracker、标签与 domain docs 配置）→ 需求未确认时 `/grill-with-docs` → `/to-spec` → `/to-tickets` → `/implement`。观察 issue、`.scratch/<feature>/`（本地 tracker）或 `gh issue list`（GitHub）是否由原生 Skill 产出。

Spec Kit：在已 `specify init` 的项目启动 Claude Code，输入 `/speckit-constitution` → `/speckit-specify <描述>` →（`/speckit-clarify`）→ `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`，观察 `specs/<n>-<feature>/` 是否由原生命令生成。只有这些命令真实执行并留下回执，才可把 `NATIVE_INVOCATION` / `WORKFLOW_VERIFIED` 标为通过。
