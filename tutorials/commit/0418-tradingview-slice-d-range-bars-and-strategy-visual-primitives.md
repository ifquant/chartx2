# 0418: TradingView 切片 D —— Range 等幅图型、图型参数契约与策略可视化原语

## 背景

在切片 A/B/C 补齐基础坐标轴、专业画线、跨图十字线同步与副图齿轮入口之后，`chartx2` 面向“完整多图型 + 图表驱动自动化交易”仍有两块核心底座缺口：

1. **多图型不完整**：内核虽然已有 19 种主图型，但 `range`（等幅 K 线）构造器仍是空透传（`data => data`），且 `PhaseOneMarketChartSurface` 未暴露 `chartTypeOptions`（如 Renko 砖格、Range 等幅跨度、Kagi 反转幅度、Line Break 根数、P&F 反转格数）。
2. **策略可视化原语缺失**：未来无论是在看盘图上直接叠加 BOLL/KC/DC/一目均衡云带、PSAR 点阵，还是把策略回测与实盘信号画回任意图型，都需要 Canvas 底图级的 **双线云带填充（`bandFills`）**、**背景状态区间染色（`bgBands`）**、**条件柱染色（`barColors`）**、**开平仓配对连线（`tradeConnectors`）** 以及叠加线 `plotStyle: "dots" | "stepline"` / `lineStyle: "dashed" | "dotted"`。

## 主要目标

1. 补齐第 20 种主图型 **`range`（等幅 K 线）** 的真实价格区间合成构造器（自动 ATR/振幅推算与固定跨度）及全套 `rangeOptions` 状态管理，并在 `PhaseOneMarketChartSurface` 暴露 `chartTypeOptions` 在线参数透传。
2. 在 Canvas2D 底图通道落地 5 类策略与指标可视化原语（`plotStyle/lineStyle`、`bandFills`、`bgBands`、`barColors`、`tradeConnectors`），确保全部缓存进 Offscreen Base Canvas，悬停十字线时零重绘开销。

## 改动概览

- **Range 等幅图型与图型参数契约**：
  - `packages/chartx2/src/lib/internal/model/main-series-chart-types.ts`、`main-series-style-options.ts`、`main-series-style-schemas.ts`、`main-series-state.ts`、`trade-location.ts`：注册 `range` 图型与 `rangeStyle`（`rangeSize` / `rangeSizeMode`），并在 `main-series-builders.ts` 实现 `inferRangeBarSize` 与 `buildRangeBarData`。
  - `packages/chartx2/src/lib/internal/views/chart-main-source-runtime.ts`、`chart-main-series-source.ts`、`chart-series-data-transforms.ts`、`chart-series-builders.ts`、`chart-main-series-state.ts`、`chart-series-labels.ts`、`public/workbench-layout.ts`：将 `range` 纳入压缩非时间轴序列（与 Renko/Kagi/Line Break 一致）与状态快照。
- **策略与指标可视化渲染原语**：
  - `packages/chartx2/src/lib/internal/renderers/line-renderer.ts`、`main-series-renderer-registry.ts`：为叠加线新增 `plotStyle: "line" | "stepline" | "dots"` 与 `lineStyle: "solid" | "dashed" | "dotted"`（PSAR 点阵不再画连线）。
  - `packages/chartx2/src/lib/internal/renderers/candlesticks-renderer.ts`、`bar-renderer.ts`：新增 `overrideColor` 单根柱条件染色通道（`barcolor`）。
  - `packages/chartx2/src/lib/internal/views/chart-pane-decoration-render.ts`、`chart-render-coordinator.ts`：实现 `drawPrimaryBgBands`（`bgcolor` 区间底色与标签）、`drawPrimaryBandFills`（支持上下轨翻转异色云带填充）、`drawTradeConnectors`（批量开平仓虚线连线 + 入出场圆环 + 单笔盈亏气泡）。
  - `packages/chartx2/src/lib/public/market-chart-surface.ts`、`public/market.ts`、`ui/PhaseOneMarketChartSurface.svelte`：导出全部公开契约类型与 `buildRangeBarData`，通过签名去重增量同步 `chartTypeOptions` 与 4 类策略装饰图层，不触发 `rebuildChart()`。
- **单元测试**：
  - `packages/chartx2/tests/unit/tradingview-slice-d.test.ts`：验证 Range 等幅构造器、`rangeStyle` 参数应用、策略装饰走底图全量渲染通道、`dots` 点阵渲染与 `barcolor` 覆写色。

## 关键知识

- **底图缓存分层与零重建更新**：`bandFills / bgBands / barColors / tradeConnectors` 挂在 `display` 选项上，通过 `chart.applyOptions({ display: ... })` 触发一次底图渲染并写入 Offscreen Canvas；既不会像改结构那样销毁重建图表实例丢失缩放视野，也不会拖慢 60fps 十字线叠加层刷新。
- **向后兼容的类型扩展方式**：在内部 `BuilderOptionDefaults` 与 `MainSeriesStateSnapshot` 中将新增的 `rangeOptions / plotStyle / lineStyle` 保持为可选带默认值字段，使既有 173 个单元测试和所有外部快照消费方零破坏升级。

## 补充知识

1. **Range Bar（等幅 K 线）为什么需要“单根内多路点 + 上限保护”？** 在期货跳空或剧烈波动的 1 分钟 K 线上，单根时间 K 线的 `high - low` 可能是设定等幅跨度的数倍；构造器按 `open → low/high → close` 路径顺序拆出连续等幅柱，同时设置单柱最多 64 格的上限守卫，既忠实还原突破过程，又防止用户误输极小参数导致前端死循环。
2. **双线云带（`bandFills`）按极性分段闭合**：传统单一多边形填充无法正确表达一目均衡云带或 Supertrend 上下轨交叉变色；按 `upper >= lower` 的连续段分别闭合填充，即可一套原语同时服务 BOLL/KC/DC 同色带与 Ichimoku 红绿翻转云。

## 验证

- `pnpm check`：`packages/chartx2` 与 `examples/tauri-svelte` 均 0 errors、0 warnings。
- `pnpm test:unit`：重编 `dist/` 并运行全部库单测与示例单测（含新增 `tradingview-slice-d.test.ts`），全部通过。
- `git diff --check`：通过。

## 未覆盖项

- Canvas 订单流足迹图（Footprint Cells）与水平筹码分布图（VPVR / SVP / FRVP），已规划在后续切片 F 独立交付。
- 非时间图型在 Rust `alpha-market` 中的同源回测/实盘构造器（已规划在切片 E 落地，本切片聚焦 `chartx2` 渲染与参数底座）。
