# 跨宿主接入与能力边界

> 状态：`DOCUMENTED_NOT_HOST_VERIFIED`（2026-12-17）。本文件记录**当前文档化**的自动加载路径与最小接入动作；不修改任何全局配置，不声称跨宿主自动同步，也不用文件存在替代真实宿主验证。R16 跨项目透明接入见 §6，全局入口与 Daily-OS 双宿主全新会话验证保持 `NOT_RUN`。
>
> 唯一规则源：Dev-Workbench 的[有界治理协议](BOUNDED-GOVERNANCE-PROTOCOL.md)。各宿主只保留短入口；详细规则按需加载。本仓既有验证记录见 [AGENT_SKILL_LOAD.md](../AGENT_SKILL_LOAD.md)，其中的原生验证状态优先于本文件的“文档支持”结论。

## 0. 原则

- 全局入口精简；协议正文留在仓库，按路径或话题加载。
- 项目本地规则优先于 Workbench 建议；不覆盖用户现有全局配置。
- `VERIFIED_DOC` 只表示官方文档如此描述；`HOST_VERIFIED` 才表示该宿主本轮实际跑通；两者不可替代。
- 目标项目已有项目规则时不要求新增固定文件名，不新建平行总账。

## 1. ChatGPT 网页端

| 项 | 事实 |
|---|---|
| 自定义指令 | 可放入长期偏好/回答方式文本；免费/Go 约 1500 字符，付费约 5000 字符。`VERIFIED_DOC`：https://help.openai.com/articles/8096356 |
| 本地仓库访问 | 普通网页端自定义指令没有读取本地 Git 仓库或调用本地工具的文档化能力。文件上下文来自显式上传/连接应用；本地文件夹 Project 属于桌面/Codex 侧能力，不是普通网页端。https://openai.com/academy/working-with-files · https://developers.openai.com/codex/projects |
| 自动同步 | **不支持声称已实现**。网页端无法直接访问仓库时，只提供可复制的最小指令。 |
| 本轮状态 | `DOCUMENTED_NOT_HOST_VERIFIED`；未在本轮登录网页端验证自定义指令生效。 |

最小可复制指令：

> 我无法直接访问你的本地仓库。请只分析我粘贴的文本；不要声称读过或运行过你看不到的代码。每项任务先写目标、范围、非目标、验收标准与停止条件；发现按 P0/P1/P2/P3/UNVERIFIED 分级，并给出需求/基线、代码位置、证据或复现、影响和最小修复；整改后只复验上轮阻塞项、回归和原验收标准；满足强制标准且无未解决 P0/P1 时停止。

网页端产出只能作为需求分析或待验证建议；开发、测试、运行证据必须由能访问真实仓库的宿主补齐。

## 2. Claude Code

| 项 | 事实 |
|---|---|
| 全局自动加载 | `~/.claude/CLAUDE.md`（或 `CLAUDE_CONFIG_DIR` 下）对所有项目加载。`VERIFIED_DOC`：https://code.claude.com/docs/en/memory.md |
| 项目自动加载 | `./CLAUDE.md`、`./.claude/CLAUDE.md` 及父目录 `CLAUDE.md`；子目录 `CLAUDE.md` 只在处理该目录时按需加载。 |
| `AGENTS.md` | v2.1.277+ 可直接读取，但默认在 cwd/祖先存在 `CLAUDE.md` / `CLAUDE.local.md` 时**不直接读取**项目 `AGENTS.md`。全局 `~/.claude/CLAUDE.md` 不抑制它；项目设置可同时选择两者。最稳妥做法是从 `CLAUDE.md` 写 `@AGENTS.md` 导入。`VERSION_DEPENDENT` |
| Skill | `.claude/skills/<name>/SKILL.md` 从会话起点目录向仓库根发现；描述用于相关性匹配，可用 `/<name>` 或匹配的自然语言触发。长时间、程序化规则适合 Skill；短规则放在自动加载文件即可，不必新增 Skill。`VERIFIED_DOC`：https://code.claude.com/docs/en/skills.md |
| 本仓现状 | 本仓 `CLAUDE.md` 已加入协议短入口并 `@AGENTS.md` 导入；`AGENTS.md` 直接被 Codex 与 Antigravity 自动加载。Claude Code 是否额外直接读 `AGENTS.md` 仍取决于版本与设置，因此以 `CLAUDE.md` 的入口为准。 |

最小接入（目标项目，需用户自行应用）：外部目标项目统一经 [AGENT_ENTRY.md](../AGENT_ENTRY.md) 与只读 `xander plan` 进入，**不要**直接把协议正文路径写进目标项目规则文件。

```markdown
<!-- 放在目标项目已有的 CLAUDE.md 顶部；不要覆盖原有内容 -->
本项目按 Dev-Workbench 的有界治理执行：先读 <workbench>/docs/AGENT_ENTRY.md，
再运行只读的 xander plan --target <目标项目> --json，按返回的 AGENT_EXECUTION_CONTRACT
与本项目自有规则执行；本项目规则优先。协议细则见
<workbench>/docs/methods/BOUNDED-GOVERNANCE-PROTOCOL.md。
接入完成后，日常只需输入任务意图（例如「帮我复验上轮修复」）。
```

如果目标仓没有 `CLAUDE.md` 且宿主版本支持，可依靠 `AGENTS.md`；有 `CLAUDE.md` 时优先在其中加入上面的短入口。Claude Code 原生 Hook/connect/guard 的既有真实验证记录见 [AGENT_SKILL_LOAD.md](../AGENT_SKILL_LOAD.md) 与 [WB-HARNESS-001](../requirements/2026-12-11-wb-harness-001.md)；本轮未重跑宿主验证。

## 3. Codex CLI

| 项 | 事实 |
|---|---|
| 指令自动加载 | `AGENTS.md` 每次运行通常加载一次；`CODEX_HOME/AGENTS.md`（默认 `~/.codex/AGENTS.md`）是全局源；同目录 `AGENTS.override.md` 优先。项目侧从 Git/仓库根到 cwd 发现，近处优先；合并上限默认 32 KiB。`VERIFIED_DOC`：https://developers.openai.com/codex/guides/agents-md |
| `config.toml` | 只配置发现选项（如 `project_doc_fallback_filenames`、`project_doc_max_bytes`），**不是指令注入源**。不要为本次任务修改它。 |
| Skill | 项目 `.agents/skills/<name>/SKILL.md` 与用户 `~/.agents/skills/<name>/SKILL.md`；发现不等于原生调用。`VERIFIED_DOC`（页面重定向/访问不稳定，置信度中等）：https://developers.openai.com/codex/skills |
| 本机状态 | 既有实测记录为：干净 `CODEX_HOME` 能发现项目 `.agents/skills`，但 Windows 沙箱 `orchestrator_helper_exit_nonzero` 使工作流执行 `BLOCKED`；全局 Skill 目录数量多导致上下文膨胀。见 [AGENT_SKILL_LOAD.md](../AGENT_SKILL_LOAD.md) §4。本轮未重跑 Codex。 |

最小接入：与 Claude Code 相同——在目标项目已有 `AGENTS.md` 顶部加入同一段短入口（先读 `AGENT_ENTRY.md`，再跑只读 `xander plan --target <目标项目>`），不把协议正文路径直接写成入口；不修改 `~/.codex/config.toml`，不批量改动 `~/.agents/skills`。需要 Skill 时再由用户在目标项目 `.agents/skills/` 下自行安装详细程序。

## 4. Antigravity

官方文档（本轮为文档核验，非实机验证）：https://antigravity.google/docs/rules · https://antigravity.google/docs/skills

| 项 | 事实 |
|---|---|
| 项目指令 | `AGENTS.md` / `GEMINI.md`（也可在 `.agents/` 下）从工作目录向仓库根自动发现；无需 frontmatter，始终加载。`VERIFIED_DOC` |
| 工作区规则 | `.agents/rules/*.md`（兼容旧 `.agent/rules/`），一层深度；带 YAML `trigger: always_on/model_decision/glob/manual`，缺省会被忽略；单文件 24,000 字节、全局+always_on 约 20,000 token 预算。`VERIFIED_DOC` |
| 全局规则 | `~/.gemini/AGENTS.md`、`~/.gemini/GEMINI.md`、`~/.gemini/config/AGENTS.md`、`~/.gemini/config/GEMINI.md`、`~/.gemini/config/rules/*.md`；CLI 另读 `~/.gemini/antigravity-cli/rules/*.md`。**本轮不修改。** `VERIFIED_DOC` |
| Skill | `<workspace>/.agents/skills/<name>/SKILL.md`、`~/.gemini/config/skills/<name>/`、共享 `~/.agents/skills/`；CLI 和 IDE 还有各自附加路径。渐进加载 name/description，完整正文按需读取。`VERIFIED_DOC` |
| 本轮状态 | `DOCUMENTED_NOT_HOST_VERIFIED`；未运行 Antigravity 会话验证自动加载或原生调用。 |

最小接入：与 Claude Code / Codex 相同——在目标项目根 `AGENTS.md`（或 `GEMINI.md`）加入同一段短入口（先读 `AGENT_ENTRY.md`，再跑只读 `xander plan --target <目标项目>`），不把协议正文路径直接写成入口；需要更长程序时再建 `.agents/skills/<name>/SKILL.md`。全局 `~/.gemini/...` 只在用户明确同意后改动。

## 5. 各宿主验证台账（不可互相替代）

| 宿主 | 文档支持 | 本轮宿主实测 | 既有实测/限制 | 结论 |
|---|---|---|---|---|
| ChatGPT 网页端 | 自定义指令；无本地仓库自动访问 | `NOT_RUN` | 无 | 只能粘贴最小指令 |
| Claude Code | 自动加载 CLAUDE.md；条件性直接读 AGENTS.md | `NOT_RUN`（本轮） | 既有 Hook/connect/guard 与 Skill 发现 PARTIAL；全局精简模式环境会影响 | `DOCUMENTED_NOT_HOST_VERIFIED` |
| Codex CLI | AGENTS.md 自动加载；Skill 发现 ≠ 调用 | `NOT_RUN`（本轮） | 既有 Windows 沙箱 BLOCKED，全局 Skill 膨胀 | 接入文档可用，执行 BLOCKED 记录保留 |
| Antigravity | AGENTS.md/GEMINI.md/rules/skills 路径 | `NOT_RUN` | 无 Workbench 专属验证 | `DOCUMENTED_NOT_HOST_VERIFIED` |

“全新会话仅输入自然语言自动加载”场景因此保持 `NOT_RUN`：已有文档路径和本仓入口不足以替代宿主实测。后续验证必须由用户在各自宿主中打开新会话，记录实际加载内容与调用回执；不得把一次宿主通过写成四宿主通用。

## 6. R16 跨项目透明接入（文档约定；宿主验证 `NOT_RUN`）

R16 目标是让用户在任意业务仓库或新项目目录只输入自然语言即可使用同一开发、审计与交付协议，无需切换到 Workbench、手动加载 Skill 或记忆特殊命令：复用宿主原生全局指令与 Skill 的自动发现/按需加载能力，全局只保留指向 [AGENT_ENTRY.md](../AGENT_ENTRY.md) 与只读 `xander plan --target <目标项目>` 的短入口；详细公共规则由 Workbench 维护并按需读取，业务规则与任务证据留在目标项目且目标规则优先。公共规则版本身份继续使用 `xander plan` 输出的 Workbench 版本/源码 SHA 与既有 `xander connect` 配置哈希，不覆盖现有项目规则；不新增中间服务、调度系统或不必要依赖。

验证顺序固定为：先选择 Daily-OS 作为首个真实接入验证项目，分别使用 Claude Code 与 Codex 各开全新会话，仅输入自然语言需求和验收指令，独立记录实际加载文件、路由与验收回执，验证规则是否实际生效；验证完成前不向其他项目推广，也不批量修改全局或项目配置。本轮未配置全局入口、未修改 Daily-OS，也未启动全新验证会话，因此 R16 各子项保持[验收矩阵](../requirements/2026-12-17-wb-bounded-governance-protocol.md) §1.1 的状态（R16.7 `NOT_RUN`）；未验证宿主不得宣称接入成功。
