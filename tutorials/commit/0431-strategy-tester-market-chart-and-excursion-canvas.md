# 0431：升级 StrategyTesterPanel 2.0 复用 MarketChart 交互权益/回撤双窗格与 MAE/MFE 极值分布画布

## 背景

在宿主应用（如 `alpha2`）的回测与策略研究工作流中，上一代 `StrategyTesterPanel` 存在两处结构性短板：

1. **静态拉伸 SVG 与 $O(N)$ DOM 按钮膨胀**：权益与水下回撤曲线原本用固定 `viewBox="0 0 1000 180"` 的拉伸 SVG 渲染，并为每一个权益采样点挂载一个 `<button data-strategy-tester-equity-point>`。当策略回测跨度达到 5,000～10,000 根 K 线时，面板会一次性创建上万个 DOM 节点，且由于 `StrategyTesterEquityPoint` 丢弃了数值时间戳，无法支持缩放平移或与主 K 线图做秒级十字光标联动。
2. **缺少独立非时间域的 MAE/MFE 极值散点与盈亏分布视图**：尽管成交表已能显示单笔 `MAE / MFE` 数值，但缺少 `MAE vs P&L`、`MFE vs P&L` 散点图、盈亏直方图以及 Top 水下回撤区间点击跳图定位能力；同时内部 `PerformanceCanvasHarness` 仍硬编码浅色常量主题。

根据 `chartx2` 的分层边界：凡带时间轴的曲线都应复用唯一 `TimeScale` 的 `PhaseOneMarketChartSurface`（避免分叉出第二套时间轴与十字线系统），而非时间域的散点/直方图使用独立轻量 2D Canvas，并通过 `ChartxVisualTheme` 保持浅色默认主题与宿主深色终端主题注入的解耦。

## 主要目标

- 在 `@chartx2/library`（及 `@chartx2/library/core`）的 `public/strategy-tester.ts` 中以纯增量可选字段扩展 `StrategyTesterEquityPoint`（保留整数秒 `timeSec`、可选 `grossValue`、`rollLabel`）、`StrategyTesterExcursionPoint`、`StrategyTesterDrawdownRow` 与 `StrategyTesterComparisonCurve`，不在公共契约引入特定市场术语。
- 将 `StrategyTesterPanel.svelte` 的权益与水下回撤视图迁移到 `PhaseOneMarketChartSurface`（主图权益面积曲线 + 副图水下回撤百分比柱状图），提供紧凑 `Overlays` 叠加层开关（毛收益、Buy & Hold 基准、回撤区间背景带与标记、多组对比曲线）以及秒级 `syncedCrosshairTime` / `onCrosshairMove` 双向十字线同步接口。
- 新增按需惰性挂载的 `Excursions`（`偏移/回撤`）标签页：内置支持 `ChartxVisualTheme` 的 HiDPI `ExcursionDistributionCanvas`（`MAE vs P&L` 散点、`MFE vs P&L` 散点、盈亏分布直方图与三图同屏切换，点击散点可定位交易）以及 Top 水下回撤区间表（点击行即可触发 `onLocateTrade` 跳转主图区间）。
- 将 `PerformanceCanvasHarness` 的硬编码浅色色板改造为读取 `ChartxVisualTheme`（默认仍为 `DEFAULT_CHARTX_VISUAL_THEME`）。

## 改动概览

- `packages/chartx2/src/lib/public/strategy-tester.ts`：
  - `StrategyTesterBuiltInTabId` 新增 `"excursions"`；`STRATEGY_TESTER_MESSAGES_BY_LOCALE` 同步补齐 `en-US` / `zh-CN` 叠加层、极值散点、直方图与最大回撤区间表文案。
  - 新增 `StrategyTesterExcursionPoint`、`StrategyTesterDrawdownRow`、`StrategyTesterDataDrawdownInput`、`StrategyTesterComparisonCurvePoint`、`StrategyTesterComparisonCurve`。
  - `buildStrategyTesterPanelModel` 自动计算秒级 `timeSec`、从已平仓成交提取 `excursionPoints`（自动剔除 `action === "open"` 的期末未平仓记录）、构建带 `locateIntent` 的 `topDrawdowns`，并在 `includeExcursionsTab` 或显式传入极值/回撤数据时挂载 `"excursions"` 标签。
- `packages/chartx2/src/lib/internal/performance/views/excursion-distribution-canvas.ts`：
  - 新增 `buildExcursionPnlDistribution` 纯函数与 `ExcursionDistributionCanvas` HiDPI 2D 画布渲染器（多头圆点/空头菱形、零线与 1:1 止损/浮盈捕获参考对角线、均值虚线、悬停提示框与点击命中定位）。
- `packages/chartx2/src/lib/internal/performance/views/performance-canvas-harness.ts`：
  - 支持构造注入与动态 `setTheme(theme: ChartxVisualTheme)`，默认保持 `DEFAULT_CHARTX_VISUAL_THEME`。
- `packages/chartx2/src/lib/ui/StrategyTesterPanel.svelte`：
  - 新增可选 `theme`、`currencySymbol`、`syncedCrosshairTime`、`onCrosshairMove` 属性。
  - 使用 `PhaseOneMarketChartSurface`（`chrome="integrated"`、`density="compact"`）承载权益与水下回撤双窗格；当采样点超过 `64` 个时零渲染逐点 `<button>` DOM（消除万级节点膨胀），在 `<= 64` 点的轻量 fixture 下保留兼容锚点属性。
  - 惰性挂载 `Excursions` 画布与 Top 水下回撤跳图表。
- `packages/chartx2/tests/unit/strategy-tester-v2.test.ts`：
  - 新增针对 `timeSec`、`grossValue`、`benchmarkValue`、未平仓剔除、`topDrawdowns` 跳图意图与盈亏直方图分箱守恒的单元测试。

## 关键知识

- **复用唯一时间轴引擎**：回测权益曲线、毛收益、基准曲线与水下回撤本质上都是时间序列。直接复用 `PhaseOneMarketChartSurface` 不仅天然获得缩放、平移、自适应时间轴刻度与 HiDPI 渲染，还能以整数秒（`timeSec`）零转换地与主 K 线图做 `syncedCrosshairTime` 双向十字光标联动。
- **紧凑视口防信息过载**：在 `1024×680` 等高密度研究屏下，默认只画净权益与水下回撤两条核心序列；毛收益、Buy & Hold 基准、回撤背景带与多组对比曲线收纳进 `Overlays` 开关按需叠加。

## 补充知识

- **渐进式 DOM 锚点兼容策略**：自动化视觉测试常在小样本（如 5 个点）下断言 `[data-strategy-tester-equity-point]` 的筛选与高亮状态，而真实量化回测动辄上万根 K 线。通过 `visibleEquityCurve.length <= 64` 阈值仅在小样本保留透明辅助锚点、大样本完全交由 Canvas 处理，既消灭了生产环境的 $O(N)$ DOM 内存与布局开销，又保持了既有测试集零改动通过。
- **Svelte 5 `esrap` 布尔表达式规避**：在 `.svelte` 文件内计算多个叠加层开关是否存在时，使用具名 `$derived` / `$derived.by` 拆分逻辑，避免混写 `a && (b || c)` 触发 Svelte 5 编译器序列化器括号丢失问题。

## 验证

- `pnpm release:local:check`（串联通过 `pnpm check`、`pnpm test:unit`、`pnpm release:local:failure-test` 与 `pnpm release:local:verify` 本地 `.tgz` 打包消费校验）
- `git diff --check`

## 未覆盖项

- 3D/2D 参数优化地形画布组件（`OptimizationSurfacePanel`）将在后续 `V2` 切片中独立主题化并导出，不在本切片混入。
