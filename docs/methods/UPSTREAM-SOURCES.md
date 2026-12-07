# 上游来源与采纳边界（Pinned Upstream Sources）

本页为 [AI-Native Spec-Driven Harness & Loop Engineering](AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md) 的**来源证明与学习入口**。来源固定版本沿用旧 Engineering OS 在 **2026-10-26** 的审核清单；本次仅迁移公开、可核对的引用，不声称在 2026-10-31 再度逐文件审计了上游运行行为。若需部署/再分发，必须独立复核当下版本、许可及供应链。

| 思路 | 固定上游 | 本仓库采纳 | 不可冒充 |
|---|---|---|---|
| **Matt Pocock Skills** | [mattpocock/skills @ `5beb35b040e3de97e54fa9e386d7e42d15c295c2`](https://github.com/mattpocock/skills/tree/5beb35b040e3de97e54fa9e386d7e42d15c295c2) · [README](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/README.md) · [MIT at pin](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/LICENSE) | Discovery→Spec→Tickets→实现→评审的分层工作流；本仓自有 Skill 仅为语义候选 | 原版 Skill 已在本仓安装、验证或原作者背书 |
| **OpenAI Harness Engineering** | [2026-02-11 官方工程文章](https://openai.com/index/harness-engineering/)（网页，没有 Git SHA） | 项目可读上下文、可执行约束、工具权限、测试反馈与持续修复 | 官方 Harness 代码包或生产级保证 |
| **Anthropic Ralph Wiggum** | [claude-code 插件 @ `2eff7a8d21c80be48904f62ebdea36d945d7b504`](https://github.com/anthropics/claude-code/tree/2eff7a8d21c80be48904f62ebdea36d945d7b504/plugins/ralph-wiggum) | 有界、文件/状态驱动、证据反馈的迭代原则 | 插件已安装、允许无限循环、允许绕过审批 |
| **本仓库旧工程方法** | 旧工程仓原方法 `X-SuperPlay-AI-Engineering-OS@bbd5910:03-ai-coding/ai-native-spec-harness-loop.md` · 适配 SOP `…:03-ai-coding/upstream-method-adoption.md` · 源清单 `…:09-reference/ai-native-upstream-source-manifest.md`（旧仓已退役，按提交与路径溯源，不提供在线链接） | Workbench 维护新的自有叙述、路由映射与 CLI 入口 | 旧仓仍是实时依赖或新方法已经 Dogfood |
| **Anthropic AI-Native SDLC Playbook** | [2026-08-21 官方文章](https://claude.com/blog/the-ai-native-sdlc-playbook)（网页，没有 Git SHA） | 六阶段交付视图、`intent.md` 产物链、plan mode、skills/hooks 分层、eval-in-CI、人工生产门 | 官方产品已采用本仓、自动合并或自动发布 |
| **Agent Skills 开放规范** | [agentskills.io/specification](https://agentskills.io/specification)（2026-11-01 观测，无 Git SHA） | frontmatter 顶层 `name`/`description`/`license`，扩展字段进 `metadata`；三级渐进披露 | 本仓 Skill 已被所有 host 自动发现或验证 |

## Matt Pocock 原始 Skills（只读参考）

这些链接是具体的**上游文件路径**；本仓 `src/catalog.mjs` 中的 `SKILLS` 仅作只读能力映射（`TAXONOMY`），不再内置 `skills/` 目录：

| Step | 原版入口 | Workbench 能力映射 | 当前等价性 |
|---|---|---|---|
| 澄清需求 | [grill-with-docs](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/skills/engineering/grill-with-docs/SKILL.md) | `project-discovery` | 语义借鉴，非功能等同 |
| 输出规格 | [to-spec](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/skills/engineering/to-spec/SKILL.md) | `specification` | 语义借鉴，非功能等同 |
| 拆分可追踪任务 | [to-tickets](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/skills/engineering/to-tickets/SKILL.md) · [设计说明](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/docs/engineering/to-tickets.md) | `implementation-plan` | 语义借鉴，非功能等同 |
| 执行任务 | [implement](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/skills/engineering/implement/SKILL.md) · [implement-spec](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/skills/engineering/implement-spec/SKILL.md) | `implementation` | 语义借鉴，非功能等同 |
| 测试驱动 | [tdd](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/skills/engineering/tdd/SKILL.md) | `implementation` + `verification` | 语义借鉴，非功能等同 |
| 代码评审 | [code-review](https://github.com/mattpocock/skills/blob/5beb35b040e3de97e54fa9e386d7e42d15c295c2/skills/engineering/code-review/SKILL.md) | `code-review` + `security-review` | 语义借鉴，非功能等同 |

## Ralph Wiggum（研究插件结构，不启用无限循环）

- [README](https://github.com/anthropics/claude-code/blob/2eff7a8d21c80be48904f62ebdea36d945d7b504/plugins/ralph-wiggum/README.md)
- [命令文档](https://github.com/anthropics/claude-code/blob/2eff7a8d21c80be48904f62ebdea36d945d7b504/plugins/ralph-wiggum/commands/ralph-loop.md)
- [停止 Hook](https://github.com/anthropics/claude-code/blob/2eff7a8d21c80be48904f62ebdea36d945d7b504/plugins/ralph-wiggum/hooks/stop-hook.sh)

插件许可状态：旧清单明确为**未独立确认**；不得基于 GitHub 可访问性推定可复制、修改、商业再分发。这里只学习终止策略，不引入插件本身。

## 安全阅读（不安装、不执行）

```bash
git clone https://github.com/mattpocock/skills.git
cd skills
git checkout --detach 5beb35b040e3de97e54fa9e386d7e42d15c295c2
git rev-parse HEAD
# 只读查看 skills/engineering 下的 SKILL.md / README；不运行未知脚本
```

这里的 `git clone` 仅是可选学习步骤，不属于 Workbench CLI 的在线依赖，也不是推荐自动安装方式。浏览器阅读以上固定 SHA 链接同样可行。

**采纳流程**：先参考、不复制；再在隔离实验仓审查和验证；仅在明确权限、路径、版本和许可证后考虑安装；产生至少两次真实复用证据后评估是否纳入本仓候选 Skill。禁止直接复制整套第三方 Skills、将下载当作安装验收或使 CI 隐式联网。

**证据状态**：`REFERENCE_PINNED` ≠ `SOURCE_AUDITED_NOW` ≠ `INSTALLED` ≠ `AGENT_LOADED` ≠ `WORKFLOW_VERIFIED`。

## 2026-11-30 执行入口使用的固定版本

上面的 `5beb35b` 仍是历史阅读 pin，不是 `xander upstream` 的安装 pin。2026-11-30 从官方 Release 与提交接口核到的执行 pin 是：

| 上游 | 固定版本 | 提交 | 许可 | 安装状态 |
|---|---|---|---|---|
| [vercel-labs/skills](https://github.com/vercel-labs/skills) | `v1.9.1` | `e7fd0e9e52f029fe87729d8185cb8caf7049f678` | MIT | `BLOCKED`：本会话未获准执行 `npx` |
| [mattpocock/skills](https://github.com/mattpocock/skills) | 提交 pin，无 release | `255351f0a1d3a3a1b6fcf87200c1110f5e8c5777` | MIT | `NOT_RUN`：文件副本未安装。官方 Claude 插件会自行升级，不能当成锁 |
| [github/spec-kit](https://github.com/github/spec-kit) | `v1.4.5` / PyPI `specify-cli==1.4.5` | `6ba8beefff8d6408cadd62038e92d459093e33a8` | MIT | `NOT_RUN`：`uvx` 未执行 |

这些行只证明版本被核过，不证明安装、加载或工作流跑通。细节见 [2026-11-30 对账](../research/2026-11-30-oss-first.md)。

## 2026-12-07 防漂移与可信交付补充来源

只读方法研究，不修改安装 pin、不新增安装或许可证授权。完整来源及取舍见 [调研与落盘对账](../research/2026-12-07-evidence-driven-vibe-coding.md)。

- [Spec Kit agentic SDD](https://github.github.com/spec-kit/reference/agentic-sdd.html)：规范、计划、任务、跨工件分析、converge；不能代替实际验收。
- [OpenSpec concepts](https://github.com/Fission-AI/OpenSpec/blob/main/docs/concepts.md)：稳定规范与变更/归档分离；只借鉴思想，不安装第三主工作流。
- [Anthropic long-running harness](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents)（2025-11-26）、[generator/evaluator](https://www.anthropic.com/research/harness-design-long-running-apps)（2026-03-24）：跨会话、真实运行、独立评估，不假定多 Agent 总是更优。
- [snarktank/ralph](https://github.com/snarktank/ralph)、[obra/superpowers](https://github.com/obra/superpowers)：持久化进度与规范/质量双轴评审；不安装、不无限循环。
- [NIST evaluation cheating](https://www.nist.gov/caissi/4-practices-detecting-and-preventing-evaluation-cheating)、[Playwright best practices](https://playwright.dev/docs/best-practices)：独立负例、留出测试、用户可观察行为。
- [OWASP ASVS](https://owasp.org/projects/ASVS)、[NIST SSDF](https://csrc.nist.gov/Projects/SSDF)、[Google Well-Architected](https://docs.cloud.google.com/architecture/framework)、[Google SRE canarying](https://sre.google/workbook/canarying-releases/)、[DORA](https://dora.dev/guides/dora-metrics/)：风险检查、发布回滚、交付实效。
- [掘金：民生银行规格驱动](https://juejin.cn/post/7638443925137129498)：行业实践分享，不能外推为普遍效果。社区经验与正式研究分别标注。

工程卫生专题（避免重复维护来源清单）：[同一调研记录的补充研究](../research/2026-12-07-evidence-driven-vibe-coding.md#5-补充研究工程熵增文档与代码减法2026-12-07) 汇总 Spec Kit 保留模型、Thoughtworks、OpenAI、最小修改实证、清理工具及社区反例；只作方法参考，不改变安装版本。
