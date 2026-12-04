# 0410：深色终端主题预设、`ChartFrameShell` 暗色画线工具轨与主图声明式画线/点击公共契约

## 背景

`alpha2` 正在推进看盘工作台升级（UI-3），需要在共享图表与框架壳中复用三项通用图表能力，而不是在宿主仓库里重复手写画线工具条或硬编码浅色面板：
1. 提供开箱即用的高密度深色交易终端视觉预设（`DARK_TERMINAL_CHARTX_VISUAL_THEME`），并让 `ChartFrameShell` 与 `MarketPanelShell` 完整消费 `CHARTX_VISUAL_CSS_VARIABLES`，彻底告别浅色 `#fbfdfd` 硬编码背景；
2. 支持 `ChartFrameShell` 在已有融合顶条的宿主（如 `alpha2` 28px 看盘工具条）中以无冗余头部的 `showHeader={false}` + `dense={true}` 方式嵌入 34px 左侧画线工具轨；
3. 在 `PhaseOneMarketChartSurface` 上暴露声明式画线（`drawings`：水平线/趋势线）与主图点击事件（`onChartClick`），使宿主工具轨与对象树可以直接驱动底层原生 Canvas 画线 API，同时补齐分时图（`intraday-timeshare`）读数栏的真实均价展示。

## 主要目标

1. 在 `visual-theme.ts` 导出 `DARK_TERMINAL_CHARTX_VISUAL_THEME` 深色终端主题预设。
2. 将 `ChartFrameShell.svelte` 与 `MarketPanelShell.svelte` 全部颜色切换为 `var(--chartx-*)` 变量（保留原浅色回退，不破坏既有消费者），并为 `ChartFrameShell` 增加可选 `showHeader` 与 `dense` 布局属性。
3. 在 `market-chart-surface.ts` 与 `PhaseOneMarketChartSurface.svelte` 中新增 `PhaseOneMarketChartDrawing`、`PhaseOneMarketChartClickEvent`、`resolvePhaseOneMarketChartDrawings()`、`syncDrawings()` 及 `onChartClick` 订阅，并在根节点输出 `data-drawing-count` 与 `data-display-mode`。

## 改动概览

- [`visual-theme.ts`](../../packages/chartx2/src/lib/visual-theme.ts)：新增并导出 `DARK_TERMINAL_CHARTX_VISUAL_THEME`（`#0b0e14` 画布、`#131722` 面板、`#222631` 边框、红涨 `#f23645` / 绿跌 `#089981`、`24px` 紧凑行高）。
- [`ChartFrameShell.svelte`](../../packages/chartx2/src/lib/ui/ChartFrameShell.svelte)：
  - 全部背景、边框、文字、选中态接入 `--chartx-surface-canvas`、`--chartx-surface-pane`、`--chartx-border`、`--chartx-focus`、`--chartx-selection` 变量；
  - 新增 `showHeader = true` 与 `dense = false` 属性，并给工具轨按钮补齐 `title` 悬停提示与左侧激活指示条。
- [`MarketPanelShell.svelte`](../../packages/chartx2/src/lib/ui/MarketPanelShell.svelte)：将标签栏、盘口与属性表配色接入 `CHARTX_VISUAL_CSS_VARIABLES`。
- [`market-chart-surface.ts`](../../packages/chartx2/src/lib/public/market-chart-surface.ts) & [`PhaseOneMarketChartSurface.svelte`](../../packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)：
  - 导出 `PhaseOneMarketChartDrawing`（`horizontal-line` / `trend-line`）、`PhaseOneMarketChartClickEvent` 与 `resolvePhaseOneMarketChartDrawings()`；
  - 新增增量 `syncDrawings()` 调用底层 `chart.addHorizontalLineDrawing()` / `chart.addTrendLineDrawing()` 并在更新时回收旧句柄，避免触发 `rebuildChart()`；
  - 订阅 `chart.subscribeClick()` 转发至可选 `onChartClick` 回调，并在 `teardownCrosshair` 中对称解绑；
  - 补齐 `intraday-timeshare` 十字光标读数中的 `averagePrice` 实时查找与格式化；
  - 根节点新增 `data-drawing-count` 与 `data-display-mode`。
- [`visual-theme.test.ts`](../../packages/chartx2/tests/unit/visual-theme.test.ts) & [`phase-one-market-chart-surface.test.ts`](../../packages/chartx2/tests/unit/phase-one-market-chart-surface.test.ts)：补充深色主题预设与可见/非法画线过滤单测。

## 关键知识

1. **CSS 变量加默认值回退的平滑升级模式**：
   - `ChartFrameShell` 在库内已被历史示例与测试使用，直接把背景硬改成 `#0b0e14` 会破坏依赖浅色默认外观的调用方。使用 `var(--chartx-surface-canvas, #fbfdfd)` 后，未配置变量的旧宿主保持原样，而注入暗色主题变量的终端宿主立即无缝切换深色。
2. **声明式 `drawings` + `onChartClick` 的受控画线架构**：
   - `PhaseOneMarketChartSurface` 不把画线业务状态（例如“点击两次画趋势线”“对象树显隐开关”“按合约持久化”）写死在图表面内部，而是向上发出 `onChartClick({ time, price, close, paneIndex })`，向下接收受控 `model.drawings` 增量同步到 Canvas，既保持组件纯度，又让宿主的画线轨和对象树共享单一真相源。

## 补充知识

1. **把事件订阅与清理收敛到同一 teardown 闭包**：
   - `PhaseOneMarketChartSurface` 重建图实例时会调用 `destroyChart()` -> `teardownCrosshair()`。将 `subscribeClick` 与 `unsubscribeClick` 放进同一个生命周期清理闭包，可以确保在 K 线与分时图反复切换时不会残留重复的点击监听器。
2. **用 `data-display-mode` 与 `data-drawing-count` 暴露可验证渲染契约**：
   - Canvas 内容本身不易在自动化测试中逐像素断言；在表面根节点输出与内部渲染同源的语义属性，能让宿主 E2E 稳定断言“已切换至分时模式”“已新增 2 条画线”。

## 验证

- `pnpm --filter @chartx2/library check`：**PASS**（0 errors / 0 warnings）
- `pnpm --filter @chartx2/library test:unit`（含 `pnpm build`）：**PASS**（168 test files / **605/605** tests）
- `git diff --cached --check`：**PASS**

## 未覆盖项

- `StrategyTesterPanel` 深色化与 SVG 资金/回撤双曲线升级计划在 UI-4 实施，之后统一运行 `pnpm release:local` 打包新版本 `.tgz` 快照。
- 当前声明式画线先覆盖高频刚需的水平线与趋势线；矩形区间、文本标注与直接拖拽锚点编辑将在后续迭代补充。
