# 0415 TradingView 对齐切片 A：多模式价格轴、坐标轴拖拽缩放、跨窗格十字线、多图型与右键菜单

## 背景

在完成 Phase 1 渲染性能优化后，我们对照 TradingView 官方产品矩阵（免费开源 `lightweight-charts` 与商业旗舰 `Advanced Charts / Trading Platform (Supercharts)`）对 `chartx2` 做了逐项能力审计，发现引擎内部虽然已经实现 19 种主图图型，但在高频看盘的核心交互与视觉能力上存在明显缺口：

1. `PriceScale` 仅支持线性映射，缺少对数（`logarithmic`）、百分比（`percentage`）、基准100（`indexed-to-100`）与坐标轴反转（`invertScale`）。
2. 指针命中只认主图区，拖拽价格轴/时间轴无法直接缩放 Y/X 轴，双击坐标轴无法重置，滚轮缩放锚定在右边缘而非光标位置。
3. 十字线只绘制在当前活动窗格，副图缺少垂直对齐线；缺少最新价水平虚线、K 线收盘倒计时标签与交易日会话分隔线。
4. `PhaseOneMarketChartSurface.svelte` 将主序列写死为 `addCandlestickSeries()`，未对外暴露 `chartType`，也缺少 TradingView 标志性的右下角 `A / L / %` 切换、价格轴 `+` 快捷操作按钮、画布右键菜单以及 `rebuildChart()` 时保留视口/副图高度的能力。

## 主要目标

作为 TradingView 对齐的**切片 A（看盘基础体验与核心坐标交互）**，将通用图表能力完整沉淀到 `@chartx2/library` 公共边界内：

1. 升级 `PriceScale` 与 `PhaseOnePriceScaleApi`，支持 `normal / logarithmic / percentage / indexed-to-100`、`invertScale`、`autoScale`、`getOptions()` 以及状态变更订阅 `subscribeChange`。
2. 补齐 TradingView 级坐标轴交互：价格轴垂直拖拽缩放、时间轴水平拖拽缩放、非自动缩放时的主图自由纵向平移、双击价格轴恢复 Auto、双击时间轴重置全视图、光标锚定滚轮缩放以及 `Alt+R / Alt+L / Alt+P / Alt+I` 快捷键。
3. 补齐跨窗格垂直十字线、最新价水平虚线及彩色价格标签、K 线收盘倒计时副标签以及适配中国期货夜盘规则（21:00 开启次一交易日、00:00 不误切）的会话分隔线。
4. 在 `PhaseOneMarketChartSurface.svelte` 暴露 `chartType`（支持原地切换与线形/OHLC 互转数据保真）、右下角 `A / L / %` 按钮、价格轴悬浮 `+` 菜单、完整中英文右键菜单，并在指标变动重建时保留当前视口、缩放模式与副图高度。

## 改动概览

- **模型与价格轴缩放**：
  - `packages/chartx2/src/lib/internal/model/price-scale.ts`：新增 `PriceScaleMode` 与 `PriceScaleOptions`，实现安全对数变换、坐标反转以及基于可见首根 K 线的百分比/基准100 格式化。
  - `packages/chartx2/src/lib/internal/views/chart-pane-scale.ts`：计算当前可见区间首根 K 线的 `baseValue` 并同步 `autoScale` 状态。
  - `packages/chartx2/src/lib/internal/views/chart-scale-commands.ts`、`chart-scale-owner.ts`、`chart-handler-registry.ts`：在 `PhaseOnePriceScaleApi` 暴露 `mode / invertScale / autoScale / getOptions / subscribeChange`，在 `PhaseOneTimeScaleApi` 暴露 `resetView`。
- **坐标轴命中、拖拽缩放与光标锚定滚轮**：
  - `packages/chartx2/src/lib/internal/views/chart-layout-geometry.ts`、`chart-view-state.ts`、`chart-pointer-runtime.ts`、`chart-input-runtime.ts`：新增 `resolveChartPointerHit`（区分 `plot / price-axis / time-axis / outside`）、价格轴/时间轴拖拽缩放、右键忽略拖拽保护、双击重置、光标锚定滚轮缩放公式与快捷键。
  - `packages/chartx2/src/lib/internal/views/chart-canvas-runtime.ts`、`chart-canvas-lifecycle.ts`、`chart-canvas-lifecycle-owner.ts`、`chart-interaction-*.ts`、`chart-harness.ts`：将真实 `layoutGeometry()` 与 `dblclick` 生命周期接入画布交互管道。
- **跨窗格十字线、最新价线、倒计时与会话分隔线**：
  - `packages/chartx2/src/lib/internal/views/chart-pane-chrome.ts`：新增 `drawPaneVerticalCrosshair`，在所有非活动副图同步绘制垂直参考线。
  - `packages/chartx2/src/lib/internal/views/chart-axis-tags.ts`、`chart-render-coordinator.ts`、`chart-default-options.ts`、`chart-shell-commands.ts`、`chart-shell-owner.ts`：通过 `coordinateToPrice` 驱动对数/反转刻度标签，新增 `drawLastPriceLine`、`drawLastPriceAxisTag`、`formatBarCountdown`、`resolveSessionBreakIndices` 与 `drawSessionBreaks`。
- **公共组件契约与图面 UI**：
  - `packages/chartx2/src/lib/visual-theme.ts`、`public/market.ts`、`public/market-chart-surface.ts`、`ui/PhaseOneMarketChartSurface.svelte`：新增中英文菜单文案、图型暴露（支持 `baseline` 自动锚定基准价）、`A / L / %` 快捷栏、价格轴 `+` 按钮、右键上下文菜单、`rebuildChart()` 视口/刻度/窗格高度保留，并修正虚拟区间模式下的滚轮缩放行为。
- **新增测试**：
  - `packages/chartx2/tests/unit/tradingview-slice-a.test.ts`：覆盖对数/反转/百分比数学精度、区域命中、轴拖拽缩放、光标锚定滚轮、双击重置、快捷键、中国期货夜盘会话分隔与 Harness 端到端契约。

## 关键知识

1. **光标锚定滚轮缩放公式**：在 `TimeScale` 的坐标定义 `x = width - (lastIndex - logical + rightOffset) * barSpacing` 中，当 `barSpacing` 从 `s0` 变为 `s1` 且要求光标处 `x` 对应的 `logical` 不漂移时，只需精确更新：
   `nextRightOffset = currentRightOffset + (paneWidth - x) * (1 / s1 - 1 / s0)`。
   当 `x = paneWidth` 时退化为右边缘锚定；当 `x` 位于图面任意位置时，光标正下方的 K 线纹丝不动。
2. **中国期货夜盘交易日归桶技巧**：中国期货夜盘通常 21:00 开盘并延续至次日 01:00 / 02:30，属于**次一交易日**，不应在 00:00 处误画交易日分隔线。在 UTC+8 基础上再平移 +3 小时（即 `Math.floor((epochSec + 11 * 3600) / 86400)`），可使 21:00 恰好跨桶、23:55→00:05 保持同桶，一行整数运算即可精准贴合上期所/大商所/郑商所/能源中心/中金所交易日边界。

## 补充知识

1. **用 `coordinateToPrice` 反向生成刻度标签**：最初 `drawPriceAxis` 通过线性插值 `max - length * ratio` 计算刻度，导致对数与反转模式刻度错位。改为直接用 `priceScale.coordinateToPrice(paneHeight * ratio)` 后，无论 `normal`、`logarithmic`、`percentage` 还是 `invertScale`，刻度线与 K 线坐标天生严格一致，避免在渲染器里重复写多套数学分支。
2. **向后兼容的内部依赖扩展习惯**：`chartx2` 拥有 170+ 细粒度单测直接构造内部 owner 的 mock 依赖。在为 `chart-scale-commands`、`chart-canvas-runtime`、`chart-interaction-handlers` 和 `PhaseOneChartOptions` 扩展能力时，坚持把新增字段/回调设为可选或放在独立 `display` 命名空间下，既能零破坏地保留全部既有单测，又能让新能力通过 Harness 完整串通。

## 验证

- `pnpm --dir /Users/dev/workspace2/hc_apps/chartx2 check`：`packages/chartx2` 与 `examples/tauri-svelte` 均通过（0 errors, 0 warnings）。
- `pnpm --dir /Users/dev/workspace2/hc_apps/chartx2 test:unit`：重新构建 `@chartx2/library` `dist/`，library 171 个测试文件 625/625 用例通过（含新增 `tradingview-slice-a.test.ts`），example 4 个测试文件 16/16 用例通过。
- `git -C /Users/dev/workspace2/hc_apps/chartx2 diff --check`：无空白或补丁格式问题。

## 未覆盖项

- 切片 B 能力（双向画线同步、强/弱磁吸切换、斐波那契回撤/通道/矩形/文字标注、浮动工具条、子图最大化/折叠/上下移动按钮）尚未在本提交实现，将在下一切片继续推进。
- 切片 C 能力（图表设置弹窗、多图网格 1/2/4 分屏与十字线/品种/周期同步、K 线回放栏、自定义指标参数弹窗）尚未实现。
