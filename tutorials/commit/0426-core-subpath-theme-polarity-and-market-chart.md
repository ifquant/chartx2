# 0426：导出纯 TS `@chartx2/library/core`、修复盘口极性反色与 `StrategyTesterPanel` 缺陷，推出增量 Diff `<MarketChart>`

## 背景

在审查 `alpha2` 集成 `@chartx2/library` 的真实痛点时，发现四类高频接口与运行期问题：

1. **缺少纯 TS 子路径导出**：`@chartx2/library` 入口传递引用 `.svelte` 组件，Node 单测环境（`tsx --test`）无法直接导入 `evaluateMarketChartDrawingPriceAtTime`，迫使宿主复制 67 行画线几何计算代码并通过依赖注入绕行。
2. **盘口极性反色与 `StrategyTesterPanel` Svelte 4 缺陷**：`OrderBookLadderSurface.svelte` 硬编码欧美红卖绿买色值，忽略 `--chartx-market-bid/ask`，导致中国期货工作区红买绿卖反色；`StrategyTesterPanel.svelte` 使用 `Math.max(...points)` 存在大数组栈溢出风险，且 `{#key parameterRenderKey}` 导致参数输入框每输入一个字符就重建 DOM 失焦。
3. **增量更新退化为全引擎重建**：`PhaseOneMarketChartSurface.svelte` 每次增删改叠加线或切换样式都会触发 `rebuildChart()` 销毁重建整个引擎；价格线不支持 `lineStyle` 且全量拆建；实时 tick 期间反复哈希未变化的 Footprint/VolumeProfile/Drawings。
4. **巨型 35 字段 `model` 与过度复杂的聚焦回执仪式**：宿主每次只为了调用 `focusTime` 就必须维护 `MountLifecycleReceipt` + `DataIdentity` + `TimeFocusCommand`，且要自行维护毫秒转秒与尾补缓存。

## 主要目标

- 新增零 `.svelte` 依赖的 `@chartx2/library/core` 纯 TS 子路径，并提供无 `PhaseOne*` 前缀的清晰公开类型别名（同时完整保留所有既有 `PhaseOne*` 导出兼容）。
- 修复 `OrderBookLadderSurface.svelte` 主题变量极性，并将 `ChartFrameShell.svelte` 与 `StrategyTesterPanel.svelte` 迁移至 Svelte 5 runes，修复 `pointStyle` / `buildStrategyTesterCurveGeometry` 的 $O(N^2)$ 与栈溢出、参数输入框失焦问题。
- 在 `PhaseOneMarketChartSurface.svelte` 内实现叠加线与价格线的增量 diff、装饰层引用相等短路、窗格能力标记（`removable` / `configurable` / `reorderable`）、画线 `layer` / `readOnly` 与命令式 `MarketChartHandle`（`focusTime` / `resetViewport` / `getVisibleLogicalRange` / `setVisibleLogicalRange`）。
- 推出细粒度 props 的 `<MarketChart>` 组件，原生支持 `timeUnit: "ms"` 与 `showVolume` 自动从 `bars[].volume` 派生量能柱（内置增量尾补缓存）。

## 改动概览

- [packages/chartx2/src/lib/core.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/core.ts) 与 [packages/chartx2/package.json](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/package.json)：新增 `"./core"` 子路径导出。
- [packages/chartx2/src/lib/public/market-chart-surface.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/public/market-chart-surface.ts) 与 [packages/chartx2/src/lib/internal/views/market-chart-drawing-sync.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/market-chart-drawing-sync.ts)：补齐 `lineStyle`、`removable`/`configurable`/`reorderable`、`layer`/`readOnly`、`MarketChartHandle` 及无 `PhaseOne*` 前缀类型别名。
- [packages/chartx2/src/lib/ui/OrderBookLadderSurface.svelte](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/ui/OrderBookLadderSurface.svelte)：全面接入 `--chartx-market-bid` / `--chartx-market-ask` / `--chartx-border` / `--chartx-text-*`。
- [packages/chartx2/src/lib/ui/ChartFrameShell.svelte](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/ui/ChartFrameShell.svelte) 与 [packages/chartx2/src/lib/ui/StrategyTesterPanel.svelte](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/ui/StrategyTesterPanel.svelte)：迁移至 Svelte 5 runes；修复 `pointStyle` $O(N^2)$ 与 `{#key activeRunOptionId}` 输入保焦；[packages/chartx2/src/lib/public/strategy-tester.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/public/strategy-tester.ts) 改为单遍循环极值计算并收紧 `StrategyTesterTabId` 字面量提示。
- [packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)、[packages/chartx2/src/lib/ui/MarketChart.svelte](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/ui/MarketChart.svelte) 与 [packages/chartx2/src/lib/public/host-shell-components.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/public/host-shell-components.ts)：叠加线与价格线增量 diff、装饰层引用短路、导出 `MarketChartHandle` 与全新 `<MarketChart>` 组件。
- [packages/chartx2/tests/unit/core-and-surface-contracts.test.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/tests/unit/core-and-surface-contracts.test.ts)：新增 5 项契约与回归单测。

## 关键知识

- **纯 TS 子路径的价值**：当组件库既包含 `.svelte` 组件又包含纯算法/几何函数时，应把纯 TypeScript 模块暴露在独立子路径（如 `@chartx2/library/core`）。这样 Node 单测、Worker 或非 Svelte 宿主可以直接消费，无需复制代码。
- **叠加线增量 Diff vs 全引擎重建**：底层 `PhaseOneChartApi` 本就支持 `addOverlaySeries()` / `removeSeries()` / `createPriceLine()` / `applyOptions()`。把 `overlaySeriesById` 按 `id` 做增量比对后，宿主勾选/关闭任意均线或布林带不再销毁画布，也不会丢失缩放位置和十字光标状态。

## 补充知识

1. **Svelte 5 中的 `$state` 命名遮蔽陷阱**：在 Svelte 5 组件中如果声明了名为 `state` 的局部变量（例如 `const state = $derived(model.state)`），编译器会把组件内所有的 `$state(...)` 误判为对 store `state` 的自动订阅而报 14 个编译错误；将变量命名为 `panelState` 即可彻底避免。
2. **`Math.max(...arr)` 的调用栈上限**：V8/JavaScriptCore 对展开运算符参数数量有栈帧限制（约 65,000–125,000），在长回测权益曲线上直接 `Math.max(...values)` 会抛出 `RangeError: Maximum call stack size exceeded`；性能路径应始终使用显式 `for` 循环单遍扫描极值。

## 验证

- `pnpm check`：`packages/chartx2` 与 `examples/tauri-svelte` 均 0 errors / 0 warnings。
- `pnpm test:unit`：`@chartx2/library` 177/177 文件（653/653 用例）+ `@chartx2/example-tauri-svelte` 4/4 文件（16/16 用例）全部通过。
- `pnpm release:local:check`：本地打包与消费者校验通过。

## 未覆盖项

- 其余强绑定图表的复用控件（`<ChartReplayBar>`、`<ChartTypePicker>`、`<ChartObjectTree>`）与数值驱动 `StrategyTester` 构建器将在下一个切片（C3–C4）合入。
- 未在本提交中重新跑 Playwright 视觉基线（待 C3–C4 完成后一并验证 `alpha2` 全量 Playwright 冒烟）。
