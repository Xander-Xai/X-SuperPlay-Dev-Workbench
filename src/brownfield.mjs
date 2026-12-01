// Brownfield engineering navigation. Pure data and pure functions; browser-safe.
// It classifies existing-project work, points at the existing upstream skills and
// helper tools, and states evidence/stop conditions. It installs nothing, scans
// nothing, executes nothing, and never promotes evidence. The 11-stage lifecycle
// and the selected upstream workflow remain authoritative.
import { STAGE_IDS, TASK_IDS } from "./catalog.mjs";

export const BROWNFIELD_STATUS = "BROWNFIELD_NAVIGATION_NOT_EXECUTED";

export const BROWNFIELD_BOUNDARY =
  "Advisory navigation only. One authoritative upstream workflow per task. This module selects and points; it does not install, execute, analyse a target repository, or promote evidence.";

// ---------------------------------------------------------------------------
// Capabilities. These are navigation categories, not new lifecycle stages and
// not ten mandatory skills. Each maps back onto the 11 canonical stages via the
// SOP below.

export const CAPABILITIES = Object.freeze([
  {
    id: "onboarding",
    name: "Codebase Onboarding",
    nameZh: "陌生项目接管",
    when: "第一次进入一个陌生仓库，需要在不改动代码的前提下建立可核验的系统理解。",
    tasks: ["investigation"],
    upstreamSkills: ["improve-codebase-architecture", "research", "grill-with-docs"],
    evidence: ["入口与启动命令", "模块职责与调用链", "数据与配置来源", "真实 owner 与可复核 CI/日志", "明确的 UNKNOWN 清单"],
    stopConditions: [
      "无法访问真实仓库、CI 或运行环境时，停止声明“已理解”，保留 UNKNOWN。",
      "文档与代码冲突且无法核验时，停止采纳任何一侧，记录冲突。",
      "只读任务一旦需要修改或运行未知脚本，停止并请求授权。"
    ]
  },
  {
    id: "reverse-engineering",
    name: "Reverse Engineering",
    nameZh: "真实架构还原",
    when: "没有可信架构文档，或文档与实现已分叉，需要从真实 import/调用链还原架构。",
    tasks: ["investigation", "architecture"],
    upstreamSkills: ["improve-codebase-architecture", "codebase-design", "domain-modeling"],
    evidence: ["实测模块依赖方向", "运行期延迟依赖", "职责过载文件清单", "与现有 ADR/文档的偏差记录"],
    stopConditions: [
      "模块级 import 环为零但存在延迟依赖时，不得把它写成架构缺陷，只能记录为耦合风险。",
      "代码行数、文件数、复杂度分数只作为线索，不得单独判定为架构缺陷。"
    ]
  },
  {
    id: "architecture-review",
    name: "Architecture Review",
    nameZh: "架构审计",
    when: "已有系统需要判断“是否需要架构迁移”，或验证主要架构是否自洽。",
    tasks: ["architecture"],
    upstreamSkills: ["improve-codebase-architecture", "grilling", "codebase-design"],
    evidence: ["带 file:line 的证据索引", "按收益/风险排序的候选清单", "明确“不做”的观察", "是否迁移的结论与停止点"],
    stopConditions: [
      "主架构自洽时，允许输出 NO_CHANGE_RECOMMENDED 并停止。",
      "只读审计阶段不得修改业务代码；停止于报告与人工决策。"
    ]
  },
  {
    id: "tech-debt",
    name: "Technical Debt Management",
    nameZh: "技术债管理",
    when: "已确认局部重复、语义分叉、状态丢失或初始化重复，需要按收益排序后定点治理。",
    tasks: ["refactor", "architecture"],
    upstreamSkills: ["improve-codebase-architecture", "codebase-design", "to-tickets", "tdd"],
    evidence: ["每项问题的唯一标识与基准 SHA", "维护成本与回归风险", "最多三个优先任务", "剩余技术债登记"],
    stopConditions: [
      "收益不足时输出 NO_CHANGE_RECOMMENDED，不为了“更整洁”扩大范围。",
      "默认最多执行三个最值得的问题；其余登记，不要求全部完成。"
    ]
  },
  {
    id: "characterization-testing",
    name: "Characterization Testing",
    nameZh: "现有行为保护",
    when: "旧代码缺少测试，任何重构或修复前都需要先固定可观察行为。",
    tasks: ["refactor", "bug"],
    upstreamSkills: ["tdd", "diagnosing-bugs", "code-review"],
    evidence: ["base SHA 与工作树状态", "当前公共接口与可观察行为", "已知失败基线", "接口级 characterization / contract 测试"],
    stopConditions: [
      "不得修改原测试以掩盖回归。",
      "已知缺陷不应被永久固化；如需纠正，单独记录期望行为变化与验收条件。"
    ]
  },
  {
    id: "refactoring",
    name: "Refactoring",
    nameZh: "局部重构",
    when: "行为明确、范围小、风险低的局部结构改善，不需要框架或新工作流。",
    tasks: ["refactor"],
    upstreamSkills: ["codebase-design", "tdd", "code-review", "pr"],
    evidence: ["行为等价证据（测试前后）", "最小 diff", "相关调用者回归", "可回滚的小步提交"],
    stopConditions: [
      "把行为变化伪装成“纯重构”时立即停止，改为独立 Bug Fix 或迁移任务。",
      "目录搬迁不等于架构改善；没有行为证据的结构调整不算完成。"
    ]
  },
  {
    id: "repo-cleanup",
    name: "Repository Cleanup",
    nameZh: "代码、文档与配置整理",
    when: "删除死代码/失效配置、修正文档漂移、整理仓库，但不改变业务行为。",
    tasks: ["documentation", "dependency-update", "refactor"],
    upstreamSkills: ["improve-codebase-architecture", "code-review", "pr"],
    evidence: ["无引用证据（搜索/调用链）", "文档与真实命令一致", "依赖变更 CHANGELOG", "定向静态检查"],
    stopConditions: [
      "无引用未证实时不得删除；保留别名需注明“保留原因 + 移除条件”。",
      "删除被部署模板引用的配置需同步更新模板，单独处理。"
    ]
  },
  {
    id: "legacy-modernization",
    name: "Legacy Modernization",
    nameZh: "旧系统现代化",
    when: "跨模块的渐进式替换或现代化，需要兼容窗口、双跑或 Strangler Fig。",
    tasks: ["migration", "refactor"],
    upstreamSkills: ["improve-codebase-architecture", "to-spec", "to-tickets", "implement-spec", "tdd"],
    evidence: ["扩展/迁移/收缩三阶段计划", "双向兼容与升降级验证", "Feature Flag 或双跑证据", "回滚方案"],
    stopConditions: [
      "没有兼容窗口与回滚方案时停止实施。",
      "禁止大爆炸重写；未通过行为基线保护不得替换旧路径。"
    ]
  },
  {
    id: "architecture-migration",
    name: "Architecture Migration",
    nameZh: "重大架构迁移",
    when: "需要强可追溯的跨边界迁移：数据、状态机、持久化或服务边界变化。",
    tasks: ["migration", "architecture"],
    upstreamSkills: ["to-spec", "to-tickets", "implement-spec", "improve-codebase-architecture"],
    evidence: ["Spec/计划/任务链", "数据与状态兼容性", "真实依赖的集成/故障验证", "迁移与回滚回执"],
    stopConditions: [
      "必须先判断是否真的需要迁移；主架构自洽时应输出 NO_CHANGE_RECOMMENDED。",
      "自动执行改造工具前必须先预览差异并取得授权。"
    ]
  },
  {
    id: "fitness-functions",
    name: "Architecture Fitness Functions",
    nameZh: "架构防退化",
    when: "已确认值得长期保护的依赖、状态或安全不变量，需要可执行规则防止退化。",
    tasks: ["architecture", "refactor"],
    upstreamSkills: ["codebase-design", "tdd", "code-review"],
    evidence: ["真实存在且已被接受的约束", "现有违规基线", "新增违规即失败的规则", "CI 中的执行证据"],
    stopConditions: [
      "不在所有项目强制 Clean Architecture / DDD 或分层。",
      "历史违规可用基线逐步收敛，但不得允许新增违规，也不得掩盖安全问题。"
    ]
  }
]);

export const CAPABILITY_IDS = Object.freeze(CAPABILITIES.map(c => c.id));

export function capabilityById(id) {
  return CAPABILITIES.find(c => c.id === id) ?? null;
}

// Single-valued primary capability for one task selection. The scope/risk decide
// the sub-scenario; risk never lowers verification (see guidance.riskNote).
export function capabilityFor(input = {}) {
  const task = input.task ?? null;
  const scope = input.scope ?? null;
  const traced = input.traceability === true || scope === "large";
  if (task === "investigation") return scope === "small" ? "onboarding" : "reverse-engineering";
  if (task === "architecture") return traced ? "architecture-migration" : "architecture-review";
  if (task === "refactor") {
    if (traced) return "legacy-modernization";
    if (scope === "small") return "refactoring";
    return "tech-debt";
  }
  if (task === "migration") return "architecture-migration";
  if (task === "bug") return "characterization-testing";
  if (task === "documentation" || task === "dependency-update") return "repo-cleanup";
  return null;
}

// ---------------------------------------------------------------------------
// Change classes. A behavior change must never be dressed up as a pure
// refactoring. Each class has its own contract and acceptance requirement.

export const CHANGE_CLASSES = Object.freeze([
  {
    id: "behavior-preserving",
    name: "纯行为保持型重构",
    contract: "公共行为不变；用 characterization / contract 测试证明前后等价；任何有意的行为变化必须单独列出。",
    acceptance: ["前后等价测试", "公共接口未变或经批准", "无未声明的行为变化"],
    cannotPretend: "不能把行为变化、安全纠正或功能变更伪装成重构。"
  },
  {
    id: "bug-fix",
    name: "Bug Fix",
    contract: "先复现为失败测试，再修根因；修复不改变其他已声明的行为。",
    acceptance: ["失败用例转绿", "根因说明", "相关回归测试"],
    cannotPretend: "不得用“重构”绕过对缺陷行为的验收。"
  },
  {
    id: "security-correction",
    name: "安全行为纠正",
    contract: "从放行改为拒绝属于安全修复，必须具有独立负例、fail-closed 验收和明确的安全回执。",
    acceptance: ["越权/未知分类的负例", "fail-closed 证明", "安全回归通过"],
    cannotPretend: "不得伪装为纯重构；安全语义变化必须显式声明。"
  },
  {
    id: "feature-change",
    name: "功能变更",
    contract: "新增或改变可观察行为；需要独立 AC、负例与按影响范围的验证。",
    acceptance: ["AC→测试", "负例", "影响范围验证"],
    cannotPretend: "不得混入纯重构提交，避免回归归因失败。"
  },
  {
    id: "config-data-migration",
    name: "配置与数据迁移",
    contract: "需要扩展/迁移/收缩阶段、兼容窗口、双向兼容与回滚方案。",
    acceptance: ["升降级验证", "真实依赖集成验证", "迁移与回滚回执"],
    cannotPretend: "没有回滚方案的迁移不得开始。"
  },
  {
    id: "repo-cleanup",
    name: "仓库整理",
    contract: "只整理代码、文档与配置，不改变业务行为；删除需有引用证据。",
    acceptance: ["无引用证据", "静态检查", "文档与命令一致"],
    cannotPretend: "目录搬迁不等于架构改善。"
  }
]);

export const CHANGE_CLASS_IDS = Object.freeze(CHANGE_CLASSES.map(c => c.id));

// ---------------------------------------------------------------------------
// Tooling catalogue. Every entry is a pointer to the tool's own official source.
// The Workbench never installs these; the target project decides and pins.
// "adoption" is ADOPT (recommend reuse), CANDIDATE (per-need), or REJECT.

const T = (t) => Object.freeze(t);

export const TOOLING = Object.freeze([
  T({
    id: "ast-grep", lang: "common", role: "结构化搜索与 codemod",
    source: "https://github.com/ast-grep/ast-grep", license: "MIT",
    network: "NO", readOnly: "YES (scan)", dryRun: "preview diff before --update-all",
    modifiesSource: "ONLY with --update-all", output: "text/json", exitCodes: "0 ok, non-zero on matches/errors",
    adoption: "ADOPT", reason: "语言无关的结构匹配，适合定位重复模式；先把命中差异审阅后再改。",
    limits: "不是类型检查器；复杂重写仍需人工审阅，避免误匹配。"
  }),
  T({
    id: "git", lang: "common", role: "热点、历史、变更范围、worktree 隔离",
    source: "https://git-scm.com", license: "GPL-2.0",
    network: "NO", readOnly: "YES", dryRun: "log/blame/diff 天然只读",
    modifiesSource: "NO", output: "text/porcelain", exitCodes: "0 ok, non-zero on error",
    adoption: "ADOPT", reason: "热点与调用链的真实使用证据优于行数/复杂度分数。",
    limits: "history 不证明架构质量；需结合真实调用与测试难度判断。"
  }),
  T({
    id: "ruff", lang: "python", role: "lint 与安全自动修复",
    source: "https://github.com/astral-sh/ruff", license: "MIT",
    network: "NO", readOnly: "YES with `ruff check`", dryRun: "`ruff check --diff`",
    modifiesSource: "ONLY with `--fix`", output: "text/json/sarif", exitCodes: "0 clean, 1 findings",
    adoption: "ADOPT", reason: "项目已有 Ruff 时直接复用；无则按需，不新增长期双 linter。",
    limits: "自动修复可能改变行为；批量修复必须预览 diff 并跑回归。"
  }),
  T({
    id: "libcst", lang: "python", role: "保留格式的 CST codemod",
    source: "https://github.com/Instagram/LibCST", license: "MIT",
    network: "NO", readOnly: "YES (parse)", dryRun: "write to a diff first",
    modifiesSource: "YES (when applied)", output: "python API", exitCodes: "n/a (library)",
    adoption: "CANDIDATE", reason: "机械重写且需保留注释/格式时使用。",
    limits: "需自写 codemod 脚本；复杂语义变换仍要测试。"
  }),
  T({
    id: "rope", lang: "python", role: "重构库（rename/move/extract）",
    source: "https://github.com/python-rope/rope", license: "LGPL-3.0",
    network: "NO", readOnly: "YES (analysis)", dryRun: "via editor refactor preview",
    modifiesSource: "YES (when applied)", output: "library/IDE", exitCodes: "n/a (library)",
    adoption: "CANDIDATE", reason: "优先复用 IDE/LSP 的 rename/move，而不是新装一套。",
    limits: "LGPL 许可需在分发场景评估；动态代码可能漏改。"
  }),
  T({
    id: "import-linter", lang: "python", role: "架构依赖契约（fitness function）",
    source: "https://github.com/seddonym/import-linter", license: "BSD-3-Clause",
    network: "NO", readOnly: "YES (`lint-imports`)", dryRun: "n/a; read-only check",
    modifiesSource: "NO", output: "text", exitCodes: "0 contracts kept, 1 broken",
    adoption: "ADOPT", reason: "Python 项目保护真实依赖方向的成熟选择。",
    limits: "只能表达 import 层约束；运行期延迟依赖需另行测试。"
  }),
  T({
    id: "vulture", lang: "python", role: "死代码线索",
    source: "https://github.com/jendrikseipp/vulture", license: "MIT",
    network: "NO", readOnly: "YES", dryRun: "n/a",
    modifiesSource: "NO", output: "text", exitCodes: "0/3 depending on findings",
    adoption: "CANDIDATE", reason: "删除前用它缩小候选，但不能单独作为删除证据。",
    limits: "动态引用/反射会导致误报；删除前需调用链证据。"
  }),
  T({
    id: "radon", lang: "python", role: "复杂度指标",
    source: "https://github.com/rubik/radon", license: "MIT",
    network: "NO", readOnly: "YES", dryRun: "n/a",
    modifiesSource: "NO", output: "text/json", exitCodes: "0 ok",
    adoption: "CANDIDATE", reason: "只作为线索，不直接认定为架构缺陷。",
    limits: "复杂度分数不等于可维护性问题；需真实痛点与调用链佐证。"
  }),
  T({
    id: "dependency-cruiser", lang: "javascript", role: "依赖规则与架构 fitness function",
    source: "https://github.com/sverweij/dependency-cruiser", license: "MIT",
    network: "NO", readOnly: "YES (`depcruise`)", dryRun: "n/a; read-only validate",
    modifiesSource: "NO", output: "text/json/dot", exitCodes: "0 valid, non-zero on violations",
    adoption: "ADOPT", reason: "JS/TS 项目保护禁止依赖方向的成熟选择。",
    limits: "需维护规则与已知违规基线；不替代单元/集成测试。"
  }),
  T({
    id: "knip", lang: "javascript", role: "未使用文件/导出/依赖线索",
    source: "https://github.com/webpro-nl/knip", license: "ISC",
    network: "NO", readOnly: "YES", dryRun: "n/a",
    modifiesSource: "NO (can suggest)", output: "text", exitCodes: "0 clean, 1 findings",
    adoption: "CANDIDATE", reason: "清理死代码前缩小范围；删除仍需引用证据。",
    limits: "入口配置不当会误报；动态加载需显式配置。"
  }),
  T({
    id: "ts-morph", lang: "javascript", role: "TS/JS codemod",
    source: "https://github.com/dsherret/ts-morph", license: "MIT",
    network: "NO", readOnly: "YES (project load)", dryRun: "save to memory then diff",
    modifiesSource: "YES (when applied)", output: "library", exitCodes: "n/a (library)",
    adoption: "CANDIDATE", reason: "类型感知的机械重写。",
    limits: "需要编译配置；复杂重构仍要回归测试。"
  }),
  T({
    id: "jscodeshift", lang: "javascript", role: "批量 AST codemod",
    source: "https://github.com/facebook/jscodeshift", license: "MIT",
    network: "NO", readOnly: "NO", dryRun: "`--dry`/`--print`",
    modifiesSource: "YES", output: "transformed files", exitCodes: "0 ok, 1 on errors",
    adoption: "CANDIDATE", reason: "大范围机械替换先 dry-run 再授权应用。",
    limits: "无类型信息；需先预览差异并跑测试。"
  }),
  T({
    id: "typescript-language-service", lang: "javascript", role: "IDE/LSP 重构",
    source: "https://github.com/microsoft/TypeScript", license: "Apache-2.0",
    network: "NO", readOnly: "YES (analysis)", dryRun: "editor preview",
    modifiesSource: "YES (when applied)", output: "LSP", exitCodes: "n/a",
    adoption: "CANDIDATE", reason: "优先复用现有 IDE 的 rename/extract，而不是新装工具。",
    limits: "依赖编辑器/语言服务状态；跨包移动需人工确认。"
  }),
  T({
    id: "openrewrite", lang: "java", role: "大规模机械迁移/codemod",
    source: "https://github.com/openrewrite/rewrite", license: "Apache-2.0",
    network: "YES (recipe artifacts; offline mirror possible)", readOnly: "YES (`rewrite:dryRun`)",
    dryRun: "`rewrite:dryRun` emits a diff", modifiesSource: "ONLY with `rewrite:run`",
    output: "diff/patch", exitCodes: "0 ok, non-zero on failure",
    adoption: "ADOPT", reason: "Java 大规模机械升级（框架/API）成熟；先 dry-run。",
    limits: "需要 Maven/Gradle 插件与网络拉取 recipe；离线需自建镜像。"
  }),
  T({
    id: "archunit", lang: "java", role: "架构依赖契约（fitness function）",
    source: "https://github.com/TNG/ArchUnit", license: "Apache-2.0",
    network: "NO", readOnly: "YES (test)", dryRun: "n/a; test-based",
    modifiesSource: "NO", output: "JUnit report", exitCodes: "test pass/fail",
    adoption: "ADOPT", reason: "Java/Kotlin 项目保护分层依赖的成熟选择。",
    limits: "只能检查字节码可见的依赖；动态代理需额外验证。"
  }),
  T({
    id: "pmd", lang: "java", role: "静态规则检查",
    source: "https://github.com/pmd/pmd", license: "BSD-style",
    network: "NO", readOnly: "YES", dryRun: "n/a",
    modifiesSource: "NO", output: "text/xml/sarif", exitCodes: "0 ok, non-zero on violations (configurable)",
    adoption: "CANDIDATE", reason: "复用项目已有规则集；避免再叠一套。",
    limits: "规则噪音需按项目调优；不作为架构结论。"
  }),
  T({
    id: "spotbugs", lang: "java", role: "缺陷模式检测",
    source: "https://github.com/spotbugs/spotbugs", license: "LGPL-2.1",
    network: "NO", readOnly: "YES", dryRun: "n/a",
    modifiesSource: "NO", output: "xml/html", exitCodes: "0 ok",
    adoption: "CANDIDATE", reason: "补充潜在缺陷线索，仍需真实失败样本确认。",
    limits: "误报存在；不替代测试。"
  }),
  T({
    id: "gopls", lang: "go", role: "LSP 重构（rename/extract/organize）",
    source: "https://github.com/golang/tools", license: "BSD-3-Clause",
    network: "NO", readOnly: "YES (analysis)", dryRun: "editor preview",
    modifiesSource: "YES (when applied)", output: "LSP", exitCodes: "n/a",
    adoption: "CANDIDATE", reason: "优先复用现有编辑器/语言服务。",
    limits: "跨模块移动需人工确认。"
  }),
  T({
    id: "staticcheck", lang: "go", role: "lint 与缺陷检查",
    source: "https://github.com/dominikh/go-tools", license: "MIT",
    network: "NO", readOnly: "YES", dryRun: "n/a",
    modifiesSource: "NO (`-fix` exists, avoid by default)", output: "text", exitCodes: "0 clean, 1 findings",
    adoption: "ADOPT", reason: "Go 项目复用已有 Staticcheck；不新增长期双 linter。",
    limits: "部分检查需要编译信息；动态行为仍需测试。"
  }),
  T({
    id: "go-vet", lang: "go", role: "标准静态检查",
    source: "https://pkg.go.dev/cmd/vet", license: "BSD-3-Clause",
    network: "NO", readOnly: "YES", dryRun: "n/a",
    modifiesSource: "NO", output: "text", exitCodes: "0 clean, non-zero on findings",
    adoption: "ADOPT", reason: "Go 自带，零安装成本。",
    limits: "覆盖面有限；不替代测试与架构规则。"
  }),
  T({
    id: "roslyn-analyzers", lang: "csharp", role: "分析器与 `dotnet format` 修正",
    source: "https://github.com/dotnet/roslyn-analyzers", license: "MIT",
    network: "NO", readOnly: "YES (build/analysis)", dryRun: "`dotnet format --verify-no-changes`",
    modifiesSource: "ONLY with `dotnet format`", output: "sarif/build log", exitCodes: "0 ok, non-zero on violations",
    adoption: "CANDIDATE", reason: "复用现有 .NET 分析器配置。",
    limits: "规则集因项目而异；修正前先预览。"
  }),
  T({
    id: "clippy", lang: "rust", role: "lint 与惯用法修正",
    source: "https://github.com/rust-lang/rust-clippy", license: "MIT OR Apache-2.0",
    network: "NO", readOnly: "YES (`cargo clippy`)", dryRun: "`--fix --dry-run`",
    modifiesSource: "ONLY with `--fix`", output: "text/json", exitCodes: "0 clean, non-zero on warnings (configurable)",
    adoption: "ADOPT", reason: "Rust 自带组件，零额外依赖。",
    limits: "`--fix` 可能改变行为；需回归。"
  }),
  T({
    id: "cargo-machete", lang: "rust", role: "未使用依赖线索",
    source: "https://github.com/bnjbvr/cargo-machete", license: "MIT",
    network: "NO", readOnly: "YES", dryRun: "n/a",
    modifiesSource: "NO", output: "text", exitCodes: "0 clean, 1 findings",
    adoption: "CANDIDATE", reason: "清理 Cargo 依赖前缩小范围。",
    limits: "条件编译/feature 会误报；删除前核实。"
  })
]);

export const TOOL_IDS = Object.freeze(TOOLING.map(t => t.id));

export const LANGUAGES = Object.freeze([
  { id: "common", name: "通用", aliases: [] },
  { id: "python", name: "Python", aliases: ["python", "py"] },
  { id: "javascript", name: "JavaScript / TypeScript", aliases: ["javascript", "typescript", "node", "js", "ts"] },
  { id: "java", name: "Java / Kotlin", aliases: ["java", "kotlin"] },
  { id: "go", name: "Go", aliases: ["go", "golang"] },
  { id: "csharp", name: "C# / .NET", aliases: ["csharp", "c#", "dotnet", ".net"] },
  { id: "rust", name: "Rust", aliases: ["rust"] }
]);

export function normalizeLanguage(language) {
  if (!language) return null;
  const key = String(language).trim().toLowerCase();
  const entry = LANGUAGES.find(l => l.id === key || l.aliases.includes(key));
  return entry ? entry.id : null;
}

// Common tools plus the requested language. Unknown/absent language returns only
// the language-neutral set, never a guess.
export function toolingFor(language) {
  const lang = normalizeLanguage(language);
  return TOOLING.filter(t => t.lang === "common" || (lang && t.lang === lang));
}

export const TOOL_REJECTIONS = Object.freeze([
  {
    pattern: "托管式全仓自动重写服务（需上传源码或凭据）",
    reason: "把私有代码上传到第三方与只读/离线边界冲突；改用本地、可离线、可预览的工具。"
  },
  {
    pattern: "仅按 GitHub Stars 排序选型",
    reason: "Stars 不是适配度证据；必须核对许可、维护状态、只读/预览能力和真实收益。"
  },
  {
    pattern: "为“目录整齐”引入 Clean Architecture / DDD 框架",
    reason: "不在所有项目强制某种架构；只保护项目真实存在且已接受的约束。"
  },
  {
    pattern: "新增跨语言架构规则引擎",
    reason: "复用各语言成熟工具（import-linter / dependency-cruiser / ArchUnit），不自研第二套引擎。"
  }
]);

// ---------------------------------------------------------------------------
// Architecture fitness functions: only real, accepted invariants.

export const FITNESS_FUNCTIONS = Object.freeze([
  {
    lang: "python", tool: "import-linter",
    rule: "领域层不得依赖基础设施实现；禁止新增循环依赖。",
    proof: "`lint-imports` 契约测试进入 CI。",
    baseline: "历史违规写入 import-linter 基线并逐步收敛；新增违规失败。"
  },
  {
    lang: "javascript", tool: "dependency-cruiser",
    rule: "禁止 UI/领域模块直接 import 基础设施适配器；禁止 new 环。",
    proof: "`depcruise --validate` 进入 CI。",
    baseline: "已知违规用路径白名单登记，新增违规失败。"
  },
  {
    lang: "java", tool: "archunit",
    rule: "分层依赖规则；禁止 API 跳过授权直接执行高风险操作。",
    proof: "ArchUnit 测试进入 CI。",
    baseline: "@ArchTest 中显式登记历史例外，新增例外需评审。"
  },
  {
    lang: "go", tool: "go test / go vet",
    rule: "禁止 internal/legacy 重新进入生产调用路径；禁止新增 import 环。",
    proof: "`go test` 中的 import 图断言 + `go vet`。",
    baseline: "显式基线文件；新增违规失败。"
  },
  {
    lang: "common", tool: "project test suite",
    rule: "禁止已退役接口重新进入生产调用路径；禁止配置权威来源再次分裂。",
    proof: "项目自有测试框架中的回归/契约测试。",
    baseline: "按需为已确认的安全/状态不变量增加测试，不追求覆盖率数字。"
  }
]);

export function fitnessFor(language) {
  const lang = normalizeLanguage(language);
  return FITNESS_FUNCTIONS.filter(f => f.lang === "common" || (lang && f.lang === lang));
}

// ---------------------------------------------------------------------------
// Standard operating procedure, mapped onto the canonical 11 stages. This is a
// task playbook, not a second state machine.

export const BROWNFIELD_SOP = Object.freeze([
  {
    id: "B1", title: "目标与范围确认", mapsTo: ["intake", "discovery"],
    question: "业务目标、治理动机、目标模块、非目标、风险、预算与验收标准是什么？",
    minimal: "写清业务目标与当前痛点；列出目标/非目标模块；记录风险、预算与验收标准。需求不明确时才质询，已有证据不重复质询。",
    exitEvidence: ["业务目标与痛点", "目标与非目标模块", "风险/预算/验收标准", "是否需要质询的结论"]
  },
  {
    id: "B2", title: "现状还原", mapsTo: ["discovery"],
    question: "系统真实的入口、流程、模块、依赖、数据流与现有证据是什么？",
    minimal: "读 README/AGENTS/ADR/CI；标注技术栈与运行入口；还原模块职责、调用链、数据流与副作用边界；记录 Git 状态、开放 PR 与并行 Agent 任务；优先复用已有测试与真实部署证据。",
    exitEvidence: ["入口与关键业务流程", "模块职责与依赖/调用链", "数据/状态/外部接口", "Git 与并行任务状态", "现有测试与真实证据"]
  },
  {
    id: "B3", title: "架构与技术债诊断", mapsTo: ["discovery", "architecture"],
    question: "哪些问题是真实、可证明且值得治理的？",
    minimal: "按真实痛点选择维度（循环依赖、依赖方向、职责集中、重复语义、契约漂移、状态来源分裂、死代码、数据兼容、生命周期、测试可维护性、文档偏差、过度设计、安全/可靠性缺口）；用 Git 热点、调用链、真实场景与测试难度排序。",
    exitEvidence: ["带 file:line/基准 SHA 的证据", "影响模块与业务场景", "真实维护成本", "明确排除的“无需处理”项"]
  },
  {
    id: "B4", title: "候选方案与治理决策", mapsTo: ["architecture", "planning"],
    question: "保留、清理、重构、修复、迁移还是延期？最小有效变更是什么？",
    minimal: "每项给出唯一标识、证据、风险、维护成本、可选方案、最小变更、实施成本、回归风险、收益、验证方式与决策；默认最多三个最值得的问题；无足够收益时输出 NO_CHANGE_RECOMMENDED。",
    exitEvidence: ["决策表（含保留/延期）", "最多三个优先任务", "NO_CHANGE 的合法性已记录", "依赖关系"]
  },
  {
    id: "B5", title: "行为基线保护", mapsTo: ["specification", "planning", "implementation"],
    question: "改动前的可观察行为与已知失败是什么？",
    minimal: "记录 base SHA、工作树/环境、公共接口、可观察行为、核心不变量、已知失败、现有测试基线与依赖版本；无测试的旧代码先补 characterization / contract 测试；不改原测试掩盖回归。",
    exitEvidence: ["base SHA 与环境", "接口与不变量清单", "已知失败基线", "行为保护测试"]
  },
  {
    id: "B6", title: "渐进式实施", mapsTo: ["implementation"],
    question: "能否用一个可独立验证、可回滚的小步解决一类问题？",
    minimal: "一任务解决一类问题；优先复用已有实现；在可测试接口后改善内部结构；TDD 或先建行为保护；机械变更优先成熟 codemod/LSP，先预览再授权；大迁移才用兼容层/双跑/Feature Flag/Strangler Fig；禁止把目录搬迁当架构改善。",
    exitEvidence: ["小步 commit", "行为保护/新测试", "codemod 预览差异", "回滚点"]
  },
  {
    id: "B7", title: "按影响范围验证", mapsTo: ["verification", "review"],
    question: "这次变更实际影响了哪些行为，应该验证到什么程度？",
    minimal: "按影响选择：文档→链接/一致性；局部纯逻辑→单测+调用者回归；公共 API/跨模块→契约+集成；数据库/状态/并发/持久化→真实依赖+故障场景；权限/安全/支付/副作用→独立负例+安全门禁；模型行为变更→相关 Eval。复用项目验证规则，不降低必需门禁。",
    exitEvidence: ["命令/环境/结果", "负例与故障验证", "未运行项标 NOT_RUN", "不把结构指标当业务收益"]
  },
  {
    id: "B8", title: "交付与停止", mapsTo: ["review", "release", "operation", "postmortem"],
    question: "哪些已完成、哪些有意变化、哪些仍未验证，何时停止？",
    minimal: "输出变更前后对比、已解决问题、保留的架构决策、受影响/有意行为变化、测试命令与 SHA、PR/CI 状态、回滚方案、未验证事项、剩余技术债与停止原因；完成批准范围后停止，不自动开启下一轮全仓审计。",
    exitEvidence: ["对比与剩余债务", "准确 SHA 与 CI/PR 状态", "回滚方案", "未验证项清单", "停止原因"]
  }
]);

// Was this capability attached to a task that the modules treat as brownfield?
export const BROWNFIELD_TASKS = Object.freeze([
  "refactor", "architecture", "investigation", "migration", "bug", "documentation", "dependency-update"
]);

// The one authoritative route for one task. It is task/capability aware, so the
// Web panel and the CLI print the same decision instead of a generic feature
// route plus a brownfield route side by side.
export function nativeEntryFor({ workflow, task, capability } = {}) {
  if (workflow === "direct") return "不安装任何 Skill；用项目已有测试与工具，先补 characterization / contract 测试，再取最小 diff。复用项目已有工具，不重复安装。";
  if (workflow === "specialist") return "使用项目已有的专项工具；本工作台不安装、不执行。";
  if (workflow === "spec-kit") {
    return "在目标项目走 /speckit-specify → /speckit-plan → /speckit-tasks → /speckit-implement → /speckit-converge；不要并行启动 AI Hero 的 /to-spec、/to-tickets、/implement 需求与任务体系。迁移需兼容、回滚与验证。复用已安装的 Skills，不重复安装。";
  }
  if (workflow !== "ai-hero") return "先由 recommend 选出唯一主工作流；不要并行启动第二套需求/任务工作流。";
  if (task === "architecture" || capability === "architecture-review" || capability === "reverse-engineering") {
    return "先 /improve-codebase-architecture 做只读审计；用户选定问题后再 /codebase-design（模块设计）或 /to-spec → /to-tickets → /implement。需求未确认时才 /grill-with-docs；审计阶段不自动进入实施。复用已安装的 Skills，不重复安装。";
  }
  if (task === "refactor" || capability === "tech-debt" || capability === "refactoring" || capability === "legacy-modernization") {
    return "复用 /codebase-design 设计 seam、/tdd 建立行为保护、/code-review 审查；范围明确时不重复 /grill-with-docs。若升级为跨模块或需可追溯，改由 spec-kit，不在同一任务并行 AI Hero 需求体系。复用已安装的 Skills，不重复安装。";
  }
  if (task === "investigation" || capability === "onboarding") {
    return "先 /improve-codebase-architecture 只读还原现状；需求未确认时才 /grill-with-docs；只读阶段不进入实施。复用已安装的 Skills，不重复安装。";
  }
  if (task === "bug" || capability === "characterization-testing") {
    return "优先 /diagnosing-bugs 先复现与定位根因，再用 /tdd 补回归、/code-review 审查；无法复现时转 investigation。复用已安装的 Skills，不重复安装。";
  }
  if (task === "migration") {
    return "复用 /improve-codebase-architecture 判断是否真的需要迁移；需要时 /to-spec → /to-tickets → /implement-spec，含兼容、回滚与验证。复用已安装的 Skills，不重复安装。";
  }
  return "需求未确认时才 /grill-with-docs；确认后 /to-spec → /to-tickets → /implement（内含 /tdd、/code-review）。复用已安装的 Skills，不重复安装。";
}

const READ_ONLY_CAPABILITIES = new Set(["onboarding", "reverse-engineering", "architecture-review"]);

export const READ_ONLY_BOUNDARY =
  "只读审计可先执行；/improve-codebase-architecture 的后续质询与领域建模可能修改 ADR、glossary 或领域文档，届时不再是严格只读，需按写入范围确认。";

// Return the full navigation bundle for one task selection. Returns null when the
// task is not a brownfield capability task.
export function brownfieldGuidance(input = {}) {
  const capability = capabilityById(capabilityFor(input));
  if (!capability) return null;
  const workflow = input.workflow ?? null;
  const risk = input.risk ?? null;
  const scope = input.scope ?? null;
  const language = normalizeLanguage(input.language);
  const riskNote = risk === "high" && scope === "small"
    ? "风险与范围不等同：小范围但高风险（权限/事务/持久化/安全门禁）不得因改动少而降级验证。"
    : risk === "high"
      ? "高风险变更必须保留独立负例与安全门禁，不因主工作流而简化。"
      : null;
  return {
    status: BROWNFIELD_STATUS,
    capability: {
      id: capability.id,
      name: capability.name,
      nameZh: capability.nameZh,
      when: capability.when,
      upstreamSkills: [...capability.upstreamSkills]
    },
    workflow,
    nativeEntry: nativeEntryFor({ workflow, task: input.task ?? null, capability: capability.id }),
    readOnlyBoundary: READ_ONLY_CAPABILITIES.has(capability.id) ? READ_ONLY_BOUNDARY : null,
    installationNote: "复用项目与 Agent 中已安装的 Skills 和工具；本导航不安装、不重复安装。",
    helperTools: toolingFor(language),
    fitnessFunctions: fitnessFor(language),
    evidence: [...capability.evidence],
    stopConditions: [...capability.stopConditions],
    changeClasses: CHANGE_CLASSES.map(c => ({ id: c.id, name: c.name, cannotPretend: c.cannotPretend })),
    baselineRequirements: [
      "记录 base SHA、工作树与环境状态",
      "登记公共接口、核心不变量与已知失败",
      "无测试的旧代码先补 characterization / contract 测试"
    ],
    riskNote,
    doNotInstall: [
      "不在未授权时安装 codemod/lint/架构工具",
      "不并行启动第二套需求/任务工作流",
      "不把目录搬迁或代码变短当作架构改善"
    ]
  };
}

export function validateBrownfield() {
  const errors = [];
  if (CAPABILITIES.length !== 10) errors.push("expected 10 brownfield capabilities");
  if (new Set(CAPABILITY_IDS).size !== CAPABILITIES.length) errors.push("duplicate capability ids");
  for (const c of CAPABILITIES) {
    for (const key of ["id", "name", "nameZh", "when"])
      if (typeof c[key] !== "string" || !c[key].trim()) errors.push((c.id ?? "?") + " missing " + key);
    if (!Array.isArray(c.tasks) || !c.tasks.length) errors.push(c.id + " has no tasks");
    else for (const t of c.tasks) if (!TASK_IDS.includes(t)) errors.push(c.id + " references unknown task " + t);
    if (!Array.isArray(c.upstreamSkills) || !c.upstreamSkills.length) errors.push(c.id + " has no upstream skills");
    if (!Array.isArray(c.evidence) || !c.evidence.length) errors.push(c.id + " has no evidence");
    if (!Array.isArray(c.stopConditions) || !c.stopConditions.length) errors.push(c.id + " has no stop conditions");
  }
  if (CHANGE_CLASSES.length !== 6) errors.push("expected 6 change classes");
  for (const c of CHANGE_CLASSES)
    for (const key of ["id", "name", "contract", "cannotPretend"])
      if (typeof c[key] !== "string" || !c[key].trim()) errors.push("change class " + (c.id ?? "?") + " missing " + key);
  if (!TOOLING.length) errors.push("no tools catalogued");
  if (new Set(TOOL_IDS).size !== TOOLING.length) errors.push("duplicate tool ids");
  for (const t of TOOLING) {
    for (const key of ["id", "lang", "role", "source", "license", "network", "readOnly", "modifiesSource", "output", "adoption", "reason", "limits"])
      if (typeof t[key] !== "string" || !t[key].trim()) errors.push("tool " + (t.id ?? "?") + " missing " + key);
    if (!["ADOPT", "CANDIDATE", "REJECT"].includes(t.adoption)) errors.push("tool " + t.id + " has invalid adoption");
    if (/@latest\b/i.test(JSON.stringify(t))) errors.push("tool " + t.id + " references latest");
    if (!LANGUAGES.some(l => l.id === t.lang)) errors.push("tool " + t.id + " has unknown language " + t.lang);
  }
  for (const l of ["python", "javascript", "java", "go"])
    if (!FITNESS_FUNCTIONS.some(f => f.lang === l)) errors.push("no fitness function for " + l);
  for (const step of BROWNFIELD_SOP) {
    for (const key of ["id", "title", "question", "minimal"])
      if (typeof step[key] !== "string" || !step[key].trim()) errors.push("sop " + (step.id ?? "?") + " missing " + key);
    if (!Array.isArray(step.mapsTo) || !step.mapsTo.length) errors.push("sop " + step.id + " has no stage mapping");
    for (const s of step.mapsTo) if (!STAGE_IDS.includes(s)) errors.push("sop " + step.id + " maps to unknown stage " + s);
    if (!Array.isArray(step.exitEvidence) || !step.exitEvidence.length) errors.push("sop " + step.id + " has no exit evidence");
  }
  return errors;
}
