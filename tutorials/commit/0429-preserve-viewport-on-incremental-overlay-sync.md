# 0429：增量更新 overlay/副图数据时保持当前可视时间范围不被重置

## 背景

在将 `overlayLines` 同步从整图 `rebuildChart()` 迁移为增量 `syncOverlaySeries()` 后，宿主端 `phase42` 端到端测试暴露了一个真实的视口回归：

1. 初始加载 96 根 K 线，可视范围锁定在尾部 84 根（`from = 11.5 > edgeThreshold = 10`），不触发历史懒加载。
2. 当用户挂载均线或策略叠加线时，`syncOverlaySeries()` 调用 `addOverlaySeries()` + `series.setData(...)`。
3. 底层 `setSecondaryData()` -> `replaceStudySeriesData()` 内部调用了 `resetViewport()`，把时间轴可视范围重置回全量起点（`from = -0.5`）。
4. 随后 `scheduleVirtualRangeReport()` 检测到 `from <= edgeThreshold` 并上报 `nearStart: true`，导致宿主在未左拖图表的情况下误触发历史 K 线扩容（96 → 240），同时也破坏了用户当前的缩放位置。

## 主要目标

- 保证在不替换主图 K 线序列的前提下，增量新增、更新或删除 overlay / 成交量 / 副图指标数据绝对不会重置用户的 `visibleLogicalRange`，也不会误报 `nearStart: true`。

## 改动概览

- [PhaseOneMarketChartSurface.svelte](../../packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)：
  - 让 `syncOverlaySeries()` 返回布尔值标记是否发生了可能触发引擎 `resetViewport()` 的变更（新增/删除/全量 `setData`）。
  - 在 `applyChartData()` 中，当 `mainBarsReplaced === false` 时，在调用 overlay/volume/indicator `setData` 前快照 `rangeBeforeSecondary = chart.timeScale().getVisibleLogicalRange()`；若次级序列发生了 `setData` 且当前不走 `shouldAutoFitData()`，则在 `scheduleVirtualRangeReport()` 之前立即恢复 `rangeBeforeSecondary`。

## 关键知识

- **次级序列不应越权改写主图时间轴**：在多序列图表引擎中，叠加指标或副图序列刷新只应影响价格轴（且仅当参与价格缩放时），而不应覆盖主图已建立的水平缩放/平移窗口。此前因为 overlay 改动每次都会走 `rebuildChart()`，恰好借用了 `rebuildChart()` 的 `preservedLogicalRange` 逻辑掩盖了底层 `setSecondaryData -> resetViewport` 的副作用。

## 补充知识

1. **端到端测试的价值在于捕获隐式时序耦合**：`phase42` 测试的是因果 K 线回放策略一致性，却意外抓出了增量 overlay 刷新破坏 `visibleLogicalRange` 进而误触懒加载的真实交互 bug。

## 验证

- 运行 `chartx2` `pnpm release:local:check`（全量 `svelte-check`、178 文件 / 660 单测与打包消费方构建验证全部通过）。
- 运行 `alpha2` 全量 51 项 Playwright Chromium 冒烟测试（含 `phase42-audit-hardening-e6.spec.ts`）。

## 未覆盖项

- 底层 `replaceStudySeriesData` 在仅更新已有副图时的 `resetViewport()` 行为仍保留给直接调用底层 engine API 的旧测试使用，本修复在 `PhaseOneMarketChartSurface` 编排层无损守护视口。
