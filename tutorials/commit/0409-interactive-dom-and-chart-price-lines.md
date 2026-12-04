# 0409：暴露可点价 DOM 盘口回调与主图水平交易价格线公共契约

## 背景

`alpha2` 正在推进统一交易终端（UI-2）重构，需要在共享图表与盘口表面实现两项高频交易基础能力：
1. 在 `OrderBookLadderSurface` 上标注本账户挂单数量（`挂N`）与持仓均价行（`持`），并支持单击/键盘选中价位将价格填入宿主下单板；
2. 在 `PhaseOneMarketChartSurface` 主图上叠加当前合约的水平交易价格线（持仓均价线、工作挂单线、涨跌停参考线），且随订单与持仓变化增量同步，避免整图重建。

按照 `chartx2` 与 `alpha2` 的公共边界约定，这些通用图表/盘口能力应沉淀为 `@chartx2/library` 的公共契约，再由宿主应用集成。

## 主要目标

1. 扩展 `OrderBookLadderModel` / `OrderBookLadderResolvedRow` 与 `OrderBookLadderSurface.svelte`，支持 `workingOrders`、`positionPrice` 行级高亮与可选 `onSelectPrice` 点击/键盘交互回调，并采用 `CHARTX_VISUAL_CSS_VARIABLES` 暗色终端变量。
2. 扩展 `PhaseOneMarketChartSurfaceModel` 新增 `priceLines?: readonly PhaseOneMarketChartPriceLine[]` 与 `resolvePhaseOneMarketChartPriceLines()`，在 `PhaseOneMarketChartSurface.svelte` 中通过主序列 `createPriceLine()` 增量同步水平交易价格线。
3. 补齐对应单元测试并通过 `@chartx2/library` 类型检查、打包与全量单测。

## 改动概览

- [`order-book-ladder-surface.ts`](../../packages/chartx2/src/lib/public/order-book-ladder-surface.ts) & [`OrderBookLadderSurface.svelte`](../../packages/chartx2/src/lib/ui/OrderBookLadderSurface.svelte)：
  - 新增 `OrderBookLadderWorkingOrder`、`workingOrders`、`positionPrice` 输入字段与 `workingOrderQty`、`isPositionPrice` 解析输出（按 `priceTick * 0.25` 容差匹配浮点价位）；
  - 新增 `onSelectPrice?: (price, side) => void` 交互回调与无障碍 `role="row"` / `Enter`/`Space` 支持，渲染 `挂N` / `持` 紧凑徽章；
  - 根样式接入 `--chartx-surface-canvas` / `--chartx-text-primary` 等主题变量。
- [`market-chart-surface.ts`](../../packages/chartx2/src/lib/public/market-chart-surface.ts) & [`PhaseOneMarketChartSurface.svelte`](../../packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)：
  - 导出 `PhaseOneMarketChartPriceLine`、`PhaseOneMarketChartPriceLineKind`（`position` / `order` / `limit` / `custom`）与 `resolvePhaseOneMarketChartPriceLines()`；
  - 在 `applyChartData()` 路径通过 `syncPriceLines()` 调用底层 `createPriceLine()` 刷新主图（K 线与分时图均支持），不触发 `rebuildChart()`，并在根节点暴露 `data-price-line-count`。
- [`order-book-ladder-surface.test.ts`](../../packages/chartx2/tests/unit/order-book-ladder-surface.test.ts) & [`phase-one-market-chart-surface.test.ts`](../../packages/chartx2/tests/unit/phase-one-market-chart-surface.test.ts)：新增挂单/持仓价位匹配与水平交易价格线过滤单测。

## 关键知识

1. **为什么 `priceLines` 放在 `applyChartData()` 同步，而不放入 `rebuildChart()` 触发条件？**
   - 交易过程中用户频繁下单、撤单、成交，持仓均价线与挂单线会毫秒级变化；如果把它算进 `rebuildChart()` 签名，每次报撤单都会销毁重建 Canvas 实例并重置用户当前缩放视角。在 `applyChartData()` 中复用底层 `PhaseOnePriceLineApi.remove()` / `createPriceLine()` 即可零闪烁增量更新。
2. **浮点价位容差匹配**：
   - 期货多笔成交计算的加权开仓均价可能是小数（如 `3519.1`），直接用 `===` 对比整数档位价 `3519` 会漏标。按 `Math.max(1e-6, priceTick * 0.25)` 容差归并，能稳健对齐盘口档位。

## 补充知识

1. **保持 `OrderBookLadderSurface` 的“只报事件、不直发订单”边界**：
   - 盘口组件作为纯 UI 库只向上抛出 `onSelectPrice(price, side)`，具体是“填价不直发”还是“极速下单”完全由宿主交易终端（如 `alpha2`）结合运行模式与风控确认决定，避免图表库掺杂交易权限逻辑。
2. **Svelte 5 无障碍与交互语义**：
   - 给可点击表格行补充 `role="row"`、`tabindex` 与 `Enter`/`Space` 键盘回调，既满足键盘无障碍操作，也让 `svelte-check` 保持 0 errors / 0 warnings。

## 验证

- `pnpm --filter @chartx2/library check`：**PASS**（0 errors / 0 warnings）
- `pnpm --filter @chartx2/library test:unit`（含 `pnpm build`）：**PASS**（168 test files / **603/603** tests）
- `git diff --cached --check`：**PASS**

## 未覆盖项

- 尚未执行 `pnpm release:local` 打包新的 `.tgz` 快照（当前处于 `alpha2` UI-2/3/4 连续联调阶段，计划在 4 个 UI 切片全部收口后统一打包发布快照）。
- 尚未支持直接在图表上拖拽价格线改单（排期后续迭代）；`ChartFrameShell` / `StrategyTesterPanel` 深色主题贯通将在 UI-3/4 推进。
