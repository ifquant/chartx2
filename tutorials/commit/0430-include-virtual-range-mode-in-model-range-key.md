# 0430：在 `resolveModelRangeKey` 中纳入 `virtualRange.enabled` 状态以避免回放退出时误触懒加载

## 背景

当宿主在“实时/懒加载模式”（`virtualRange.enabled = true`）与“K 线回放/非时间图模式”（`virtualRange.enabled = false`）之间切换时，主图的合约、周期与显示模式均未变化。此前 `resolveModelRangeKey()` 仅包含 `displayMode|symbol|timeframeLabel`：

1. 退出 K 线回放时，`bars` 从回放前缀（例如 57 根）恢复到全量（96 根），底层 `candleSeries.setData()` 将可视逻辑范围重置为 `[-0.5, 95.5]`（`from = -0.5`）。
2. 由于 `resolveModelRangeKey()` 未变且 `preserveVisibleRangeOnDataUpdate === true`，`shouldAutoFitData()` 返回 `false`，未能重新对齐到尾部 84 根窗口。
3. 随后 `scheduleVirtualRangeReport()` 上报 `nearStart: true`，导致宿主在退出回放瞬间误触历史 K 线扩容（96 → 240）。

## 主要目标

- 将 `virtualRange?.enabled` 纳入 `resolveModelRangeKey()`，使得从回放或非时间图模式切回正常懒加载模式时自动重新对齐尾部窗口，防止退出回放后误报 `nearStart: true`。

## 改动概览

- [PhaseOneMarketChartSurface.svelte](../../packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)：`resolveModelRangeKey()` 增加 `model.virtualRange?.enabled === true ? "vr:1" : "vr:0"` 分量。

## 关键知识

- **视口键必须反映模式切换**：`virtualRange.enabled` 在同一合约与周期内保持不变时，所有常规缩放、平移、实时 Tick 与懒加载都不会触发自动重置；只有进入/退出回放或价格驱动非时间图这类语义模式切换时才会触发干净的尾部窗口重排。

## 补充知识

1. **修复一个 bug 往往会让之前被掩盖的第二个 bug 显性化**：在 `0429` 消除叠加线触发的提前扩容后，`phase39` 回放退出前的初始 K 线数如实维持在 96 根，从而准确暴露了退出回放后未重对齐尾部视口的既有缺陷。

## 验证

- 运行 `chartx2` `pnpm release:local:check`（`svelte-check`、178 文件 / 660 单测与打包消费方验证全部通过）。
- 在 `alpha2` 验证 `phase39`、`phase42` 及全量 51 项 Playwright Chromium 冒烟测试全部通过。

## 未覆盖项

- 仅覆盖 `PhaseOneMarketChartSurface` 视口键策略，不改变底层 `TimeScale` 缩放公式。
