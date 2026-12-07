# 0419 · 主图预计算序列透传口（`precomputedMainSeries` / `precomputedData`）

## 背景

在宿主应用（如 `alpha2`）同时进行图表展示与量化策略回测/实盘执行时，非时间图型（Renko、Range、Heikin-Ashi、Kagi、Line Break、Point & Figure）如果在图表库内部用 TypeScript 算一套、在后端 Rust 策略引擎里又算一套，一旦自动 ATR 步长或边界舍入有细微差异，就会出现“图上看着出砖，策略没发信号”的视觉与执行错位。

另一方面，`chartx2` 作为独立通用的图表库，绝不能反向依赖 Rust 后端，在独立 demo 或无后端环境下依然要能通过内置 TS builder 直接把原始 K 线转换为非时间图。

## 主要目标

- 在 `@chartx2/library` 增加一个极薄且向后兼容的公共契约 `precomputedMainSeries?: boolean`（以及底层主序列选项 `precomputedData?: boolean`）。
- 当 `precomputedMainSeries` 为 `false` 或省略时，保持 100% 既有行为（继续使用 `chartx2` 内置 TS builder 转换）。
- 当宿主传入 `precomputedMainSeries: true` 时，`chartx2` 直接渲染宿主已算好的规范化 OHLC 序列，不再执行二次重算，同时保留 Kagi 线段所需的完整 OHLC 几何信息。

## 改动概览

- [`packages/chartx2/src/lib/internal/views/chart-api-types.ts`](../../packages/chartx2/src/lib/internal/views/chart-api-types.ts)：在 `PhaseOneCandlestickSeriesOptions` 与 `PhaseOneLineSeriesOptions` 增加可选字段 `precomputedData?: boolean`。
- [`packages/chartx2/src/lib/internal/views/chart-default-options.ts`](../../packages/chartx2/src/lib/internal/views/chart-default-options.ts)、[`chart-series-builders.ts`](../../packages/chartx2/src/lib/internal/views/chart-series-builders.ts) 与 [`chart-main-series-source.ts`](../../packages/chartx2/src/lib/internal/views/chart-main-series-source.ts)：为默认选项与主序列状态补齐 `precomputedData: false`。
- [`packages/chartx2/src/lib/internal/views/chart-series-data-transforms.ts`](../../packages/chartx2/src/lib/internal/views/chart-series-data-transforms.ts)：在 `applyMainSeriesBuilderData` 中当 `source.precomputedData` 为真时直接返回原始传入序列；同时让 `normalizeLineBar` 在接收到完整 OHLC 点时无损保留四价字段。
- [`packages/chartx2/src/lib/internal/views/chart-primary-series-api.ts`](../../packages/chartx2/src/lib/internal/views/chart-primary-series-api.ts)：在 `applyOptions` 中检测 `precomputedData` 变化并触发主序列重建与重绘。
- [`packages/chartx2/src/lib/public/market-chart-surface.ts`](../../packages/chartx2/src/lib/public/market-chart-surface.ts) 与 [`packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte`](../../packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)：暴露公共属性 `precomputedMainSeries?: boolean`，同步到 `candleSeries.applyOptions`，并对 `kagi` 预计算模式保留完整 OHLC 传入。
- [`packages/chartx2/tests/unit/chart-series-data-transforms.test.ts`](../../packages/chartx2/tests/unit/chart-series-data-transforms.test.ts)：补充 `precomputedData: true` 透传与 `normalizeLineBar` 保留 OHLC 的单元测试。

## 关键知识

- **“算”与“画”解耦的最小公共切面**：图表库保持独立性最好的方式不是引入外部计算依赖，而是允许外部以标准 `PhaseOneCandlestickData` 注入预计算序列，通过单一布尔开关跳过内置变换器。未来切片 F 的 Footprint 与 Volume Profile 也将沿用这一模式——后端算，图表库专注高性能渲染。

## 补充知识

1. **避免破坏既有默认选项类型契约**：在 `chartx2` 中，`chart-harness.ts` 对默认序列选项使用 `Required<PhaseOneCandlestickSeriesOptions>`。新增可选配置项时，同时在 `createDefaultCandlestickOptions` / `createDefaultLineOptions` 给出显式默认值（`precomputedData: false`），并在 `chart-series-builders.ts` 保持对齐，可确保 174 个已有测试文件零回归。
2. **Kagi 的特殊路径**：在 `PhaseOneMarketChartSurface` 中，`kagi` 底层复用 line-series API。如果外部已预计算好 Kagi 折线段的 `open/high/low/close`，必须跳过单值 `{ time, value: close }` 压平，否则肩/腰价位信息会丢失。

## 验证

- `pnpm check`（`packages/chartx2` + `examples/tauri-svelte`）：0 errors, 0 warnings。
- `pnpm test:unit`：重编 `dist/`，174/174 库测试文件（638 tests）+ 4/4 示例测试文件（16 tests）全部通过。
- `git diff --check`：通过。

## 未覆盖项

- 切片 F 规划的 Footprint 订单流单元格与 Volume Profile 横向成交量分布 Canvas 渲染器（将在后续切片中以同样的“预计算数据透传”契约接入）。
