# 0417: TradingView 切片 C —— 跨图十字线时间同步与副图齿轮参数入口

## 背景

在完成切片 A（坐标轴缩放、多图类型与右键菜单）与切片 B（11 类专业画线、浮动样式工具条、强弱磁吸与副图头控制）后，宿主应用 `alpha2` 进入 **TradingView 切片 C**：同步多图联屏（`1×1 / 2×1 / 1×2 / 2×2`）与在线指标参数编辑。

在传统做法中，多图联动如果靠频繁调用 `setData()` 或全量重绘实现，鼠标在主图快速滑动时会把副图 K 线底图反复重画，产生明显掉帧；同时，副图指标参数编辑如果只能从顶栏下拉找，交互上仍落后于 TradingView 在每个副图标题栏直接点击 `⚙` 的直觉路径。

## 主要目标

1. 为 `@chartx2/library` 增加跨图十字线时间同步公开契约（`syncedCrosshairTime` + `onCrosshairMove`），支持在无本地鼠标悬停的联屏图表上投影同步竖线与时间轴高亮标签。
2. 将 `syncedCrosshairTime` 接入 offscreen 底图缓存的 **overlay-only 快速通道**，避免联屏鼠标移动触发 K 线底图重绘。
3. 在每个副图标题栏的 `.pane-header-controls` 中新增双语 `⚙` 指标参数设置按钮（`onIndicatorPaneSettings`），使宿主能直接就地弹出参数编辑面板。

## 改动概览

- **显示配置与渲染快速通道**：
  - `packages/chartx2/src/lib/internal/views/chart-api-types.ts`、`chart-default-options.ts`：在 `PhaseOneChartOptions["display"]` 与 `RequiredDisplayOptions` 新增 `syncedCrosshairTime?: number | null`。
  - `packages/chartx2/src/lib/internal/views/chart-shell-commands.ts`、`chart-shell-owner.ts`、`chart-harness.ts`：扩展 `applyOptions` 对 `syncedCrosshairTime` 的合并更新，并与 `countdownText` 共同走 overlay-only 轻量重绘路径（`renderOverlay()`），跳过主底图重画。
- **跨图十字线投影渲染**：
  - `packages/chartx2/src/lib/internal/views/chart-render-input-owner.ts`、`chart-render-coordinator.ts`：当本地 `crosshair === null` 且 `displayOptions.syncedCrosshairTime !== null` 时，通过 `resolveDrawingTimeCoordinate` 将同步时间戳映射为画布横坐标，在所有窗格绘制虚线竖线并在时间轴底部绘制同步时间标签（兼容 offscreen 叠加层与非 offscreen 渲染回退路径）。
- **公开接口、多语言与 UI 表面**：
  - `packages/chartx2/src/lib/visual-theme.ts`：在 `zh-CN` / `en-US` 文案表补充 `paneSettings`（`"指标参数设置"` / `"Indicator settings"`）。
  - `packages/chartx2/src/lib/public/market-chart-surface.ts`：导出 `PhaseOneMarketChartCrosshairEvent`，并在 `PhaseOneMarketChartSurfaceModel` 暴露 `syncedCrosshairTime?: number | null`。
  - `packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte`：新增 `onCrosshairMove`（带去重，避免无变化重复回调）与 `onIndicatorPaneSettings` prop，增量同步 `syncedCrosshairTime` 至底层引擎，并在各指标副图控制条挂载 `data-pane-action="settings"` 齿轮按钮。
- **单元测试**：
  - `packages/chartx2/tests/unit/tradingview-slice-c.test.ts`：验证 `syncedCrosshairTime` 走 overlay-only 渲染而不触发全量底图重绘，以及中英双语 `paneSettings` 覆盖完整。

## 关键知识

- **底图/叠加层分离（Offscreen Base + Overlay Pass）**：K 线、成交量、均线和指标曲线在视野未变化时稳定不变，缓存在 offscreen canvas 上；鼠标十字线、倒计时文字与本次新增的 `syncedCrosshairTime` 都只属于叠加层。把跨图十字线放进 overlay-only 通道后，4 图联屏同步移动十字线只需 1 次位图拷贝 + 1 条虚线绘制，单帧开销保持在亚毫秒级。
- **公共边界纪律**：跨图状态协调（哪些图同步、同步哪些维度）由宿主 `alpha2` 决定，而 `chartx2` 只暴露无状态的单图输入/输出契约（`syncedCrosshairTime` / `onCrosshairMove` / `onIndicatorPaneSettings`），不把多图网格业务状态耦合进图表引擎内部。

## 补充知识

1. **为什么跨图同步使用“时间戳（秒）”而非像素或 bar index？** 多图联屏中最常见的场景是同合约多周期（如 `5m`、`15m`、`1h`、`1d`），各图的 bar 数量和每根柱宽完全不同；直接传时间轴秒数，让各图自己的 `timeScale` 负责反算横坐标，天然支持跨周期对齐而无需宿主做像素换算。
2. **Svelte 5 回调去重习惯**：`onCrosshairMove` 在 `pointermove` 上高频触发，在组件边界缓存上一次发射的 `time`，只有时间切换或离开画布为 `null` 时才回调宿主，可显著减少多图之间的响应式抖动。

## 验证

- `pnpm check`：0 errors，0 warnings（覆盖 `packages/chartx2` 与 `examples/tauri-svelte`）。
- `pnpm test:unit`：重编 `dist/` 并运行全部 173 个库单测文件（635 个用例）与 4 个示例单测文件（16 个用例），全部通过。
- `git diff --check`：通过，无空白和补丁格式问题。

## 未覆盖项

- 跨图纵轴价格同步（不同合约价格量级不同，当前仅同步时间轴竖线，不强行投影价格水平线）。
- 多图独立滚动视口的时间区间同步（当前聚焦跨图十字线、主合约与周期联动）。
