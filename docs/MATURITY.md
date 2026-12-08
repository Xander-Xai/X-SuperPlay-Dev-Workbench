# 工程成熟度 L0–L6（Workbench 诊断能力）

L0–L6 不再只是旧仓的治理文档，也不再作为通用组织模型；它被保留为 **Workbench 的本地工程诊断能力**，输出缺口而不是分数。

~~~bash
xander maturity <path>
xander maturity <path> --json
~~~

诊断复用 `xander audit` 的实际检查结果（README、Profile、测试、CI、密钥扫描、回滚、CHANGELOG、AGENTS/CLAUDE、AI evals），它只检查静态代理指标与本次扫描结果；不能证明命令已真实运行、CI 已通过或恢复演练已执行。

## 等级

| Level | 名称 | 可审计含义 |
|---|---|---|
| L0 | Experiment | 代码存在，无复现保证 |
| L1 | Reproducible | README、Profile、env 配置可复现 |
| L2 | Structured | 测试入口、CI 配置、当前事实有新鲜度锚点（不证明 CI 已运行） |
| L3 | Verified | 测试入口 + CI 配置 + 密钥扫描 + `.gitignore` 的静态指标（不证明候选通过） |
| L4 | Production-ready | 回滚、CHANGELOG、env 配对可查（不证明生产就绪或恢复演练） |
| L5 | AI-native | AGENTS/CLAUDE 与 Profile 可查；AI Profiles 有 evals 目录（不证明 Agent 遵循或 Eval 通过） |
| L6 | Self-improving | **不由静态审计宣称**：需要长期运行记录证明 |

## 规则

- 等级是**缺口指标**，`missing_controls` 才是可执行输出。
- 只按连续达成计算；更高层已满足的单个控制列入 `out_of_band_controls`（等价于旧模型的 `[+]` 记录），不会提升等级。
- Tier 目标：A → L4，B → L2，C → L1，D → L0。
- L6 固定 `NOT_VERIFIABLE`，除非有真实运行记录另行证明。
- L4/L5 名称是目标层级，不是实际生产就绪或 Agent 运行能力声明。企业发布必须另取当前候选的真实测试、生产准备评审、部署/恢复及业务回执，见 [企业交付指南](learning/PRODUCT-GUIDES.md#企业-web--管理系统)。
- 审计通过不等于真实项目、设备或生产验收通过。
