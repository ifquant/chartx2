# 0425：扩展 StrategyTesterPanel 公共契约支持逐笔 MAE/MFE、多空分拆绩效与月度收益热力表

## 背景

在宿主应用（如 `alpha2`）的主观技术分析抽屉与策略研究工作台中，`StrategyTesterPanel` 已经能够展示净收益、夏普、最大回撤、权益/水下回撤双曲线与逐笔成交表。但对于期货程序化趋势策略而言，交易员还需要三类机构级回测诊断视图：

1. **逐笔最大不利/有利偏移（MAE / MFE）**：直观判断单笔交易入场后曾承受多少浮亏、曾触及多少浮盈，辅助止损与止盈参数优化。
2. **多空分拆绩效表（All / Long / Short）**：期货支持双向交易，需要一眼识别收益是否完全由单边行情贡献。
3. **月度收益热力矩阵（Year × 12M + Total）**：快速识别策略在不同年份、季节性月份的收益集中度与回撤周期。

依据宿主与图表库的分层边界，回测面板视图属于 `chartx2` 可复用公共契约，不应在 `alpha2` 里另起一套私有的第二面板。

## 主要目标

- 在 `@chartx2/library` 的 `public/strategy-tester.ts` 中以完全向后兼容的可选字段扩展 `StrategyTesterPanelModel`、`StrategyTesterRunOption`、`StrategyTesterTradeRow` 与 `StrategyTesterMessages`（中/英文）。
- 在 `StrategyTesterPanel.svelte` 中渲染多空分拆表、月度收益热力表（自动跟随 `--chartx-market-positive` / `--chartx-market-negative` 主题色，兼容国内红涨绿跌）以及逐笔交易行内的 MAE/MFE 副标。

## 改动概览

- `packages/chartx2/src/lib/public/strategy-tester.ts`：
  - 为 `StrategyTesterTradeRow` 新增可选 `maeLabel?: string`、`mfeLabel?: string`。
  - 新增公共契约类型 `StrategyTesterSideBreakdownRow`、`StrategyTesterMonthlyReturnCell`、`StrategyTesterMonthlyReturnRow`，并在 `StrategyTesterPanelModel` 与 `StrategyTesterRunOption` 中新增可选 `sideBreakdown` 与 `monthlyReturns`。
  - 在 `STRATEGY_TESTER_MESSAGES_BY_LOCALE`（`en-US` 与 `zh-CN`）中补全相应标题与列名文案。
- `packages/chartx2/src/lib/ui/StrategyTesterPanel.svelte`：
  - 在 `overview` / `ratios` / `analytics` 标签下，若模型提供了 `sideBreakdown` 或 `monthlyReturns`，自动展示「多空分拆绩效」表与「月度收益热力表」。
  - 在成交明细单元格中展示可选 `MAE / MFE` 偏移信息（`data-strategy-tester-trade-excursion`）。
  - 所有热力格子使用 CSS `color-mix` 复用主题语义变量，不硬编码固定红绿语义。

## 关键知识

- **纯可选扩展保证零破坏**：所有新增字段均设为可选，老宿主不传 `sideBreakdown` / `monthlyReturns` / `maeLabel` 时，面板 DOM 结构与渲染结果与此前完全一致；传了数据即自动启用对应诊断卡片。
- **单向消费契约**：宿主（如 `alpha2`）只通过 `@chartx2/library` 公开导出消费这些新类型与组件，不触碰 `packages/chartx2` 内部实现路径。

## 验证

- `pnpm --filter @chartx2/library build`（PASS）
- `pnpm check`（PASS）
- `pnpm test:unit`（PASS）
- `git diff --check`（PASS）

## 未覆盖项

- 尚未内置热力图点击联动筛选指定月份成交明细的交互；后续如有需要可通过新增可选回调扩展。
- 未在 `examples/tauri-svelte` 单独添加可视化截图基线（复用既有 `StrategyTesterPanel` 紧凑与默认密度样式）。
