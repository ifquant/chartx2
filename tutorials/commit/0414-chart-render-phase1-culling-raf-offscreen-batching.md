# 0414 - chartx2 渲染管线 Phase 1 性能优化（rAF 合并、可见区间裁剪、双层缓存、合批绘制与 O(1) 尾部更新）

## 背景

在 1k–200k 根 K 线的 Chromium 实测与 V8 CPU Profile 审查中，发现 `chartx2` 的主图与附图渲染耗时随总历史 bar 数量 `N` 线性增长：50,000 根时单次 Tick 耗时达 `353.8 ms`（~2.8 fps），200,000 根达 `1,623.8 ms`（0.6 fps），连纯鼠标移动十字线也触发全量重绘（200k 根单帧 `200–266 ms`）。主要原因包括：

1. `chart-render-invalidation.ts` 无 `requestAnimationFrame` 合并调度，`PhaseOneMarketChartSurface.svelte` 单次更新连续调用 15–20 次 `setData`/价格线/画线/范围同步，每次都同步重绘整张画布；
2. 渲染器与自动缩放均未按 `TimeScale.visibleStrictRange()` 做可见区间裁剪；
3. `chart-render-state.ts` 与 `chart-readout.ts` 每帧（含十字线移动）对所有研究序列重复调用 `store.setData` 与全量 `new Map` 重建时间轴投影；
4. 十字线与主图共用同一 Canvas，且 `prepareCanvasRenderSurface` 每帧无条件重写 `canvas.width/height` 清空显存背板；
5. `CandlesticksRenderer` / `HistogramRenderer` / `BarRenderer` 逐柱切换状态甚至每柱 `save/restore`；
6. `SeriesDataStore.update` 与 `updateCanonicalData` 实际退化为 O(N) 多遍重算，且 `PhaseOneMarketChartSurface` 从未走增量尾部更新。

## 主要目标

在不改变公共 API 契约、不引入 WASM 依赖的前提下，把 `chartx2` 渲染复杂度从 `O(N_total)` 收敛到 `O(log N + N_visible)`，把纯十字线交互隔离到离线底图 + 轻量前景覆盖层，同时为实盘 Tick 补齐真正的 `O(1)` 尾部增量更新通路。

## 改动概览

- **rAF 帧合并与分层脏标**：[chart-render-invalidation.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-render-invalidation.ts) 在浏览器环境使用 `requestAnimationFrame` 合并同一帧内的多次重绘请求，并区分 `"full"` 与 `"overlay"` 两层脏标（`full` 不被 `overlay` 降级，Node 测试环境无 `requestAnimationFrame` 时保持同步兼容）；[chart-harness.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-harness.ts) 与交互链路将纯十字线移动路由至 `overlay` 层并在 `detach()` 时取消挂起帧。
- **可见区间裁剪与缓存投影**：[chart-render-state.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-render-state.ts) 新增 O(log N) 二分切片 `sliceRowsByIndexRange`，并基于 `WeakMap` 缓存 `resolveCachedStudyRows`、`axisIndexMap` 与 `projectRowsToTimeAxis`（支持 O(1) 尾部替换/追加补丁）；[chart-pane-scale.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-pane-scale.ts) 与 [chart-axis-tags.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-axis-tags.ts) 接入可见区间裁剪。
- **离线底图缓存 + 前景覆盖层合成**：[chart-render-coordinator.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-render-coordinator.ts) 在真实 DOM Canvas 环境下将主/附图静态内容渲染到离屏 `baseCanvas`，纯十字线移动直接 1:1 `drawImage` 拷贝底图并仅重绘图例、十字线和活动坐标标签；[chart-render-surface.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-render-surface.ts) 仅在像素尺寸或 CSS 尺寸真正变化时写回 `canvas.width/height`。
- **Canvas2D 合批与数值边界修复**：[candlesticks-renderer.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/renderers/candlesticks-renderer.ts) 将全部上下影线合为单次 `stroke()` 并按涨跌分批画实体；[histogram-renderer.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/renderers/histogram-renderer.ts) 彻底移除每柱 `save/restore`；[bar-renderer.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/renderers/bar-renderer.ts) 按涨跌合并路径；[main-series-renderer-registry.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/renderers/main-series-renderer-registry.ts) 修复 `kagi` O(N²) 与 `volume-candles` 展开运算符栈溢出；[chart-axis-format.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-axis-format.ts) 复用模块级 `Intl` 格式化器；[chart-layout-geometry.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-layout-geometry.ts) 为自动布局增加按 Resize 失效的测量缓存。
- **O(1) 增量尾部更新通路**：[plot-list.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/model/plot-list.ts) 新增 `updateLast`/`append`（仅失效尾部分块 min-max 缓存）；[series-data.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/model/series-data.ts) 与 [chart-series-data-transforms.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-series-data-transforms.ts) 贯通尾部增量标记；[chart-study-context-owner.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-study-context-owner.ts) 延迟构建 `contextBars`；[PhaseOneMarketChartSurface.svelte](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte) 增加尾部更新识别（走 `.update()` 而非全量 `.setData()`）、二分查找成交量、`Map` 化标记定位与无变更跳过。
- **新增回归单测**：[chart-render-performance.test.ts](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/tests/unit/chart-render-performance.test.ts)。

## 关键知识

- **单 Canvas 外部契约下的无痛双层合成**：由于 `createChartxPhaseOneChart(canvas)` 接受单个 `<canvas>`，在 coordinator 内部维护同像素尺寸的离屏 `baseCanvas` 并使用 `setTransform(1,0,0,1,0,0); drawImage(baseCanvas, 0, 0)` 做 1:1 设备像素拷贝，既无需改动宿主 DOM 结构，又能让高 DPI 下十字线移动降至亚毫秒级。
- **Canvas2D 裁剪与状态切换原则**：Canvas `clip()` 只裁栅格化输出，不省 JS 循环和 API 跨边界开销；在 `MIN_BAR_SPACING = 4` 下屏幕内最多 300–500 根柱子，先用二分裁出 `[from - 2, to + 2]` 再按颜色合批是最大杠杆。

## 补充知识

1. **避免重设 `canvas.width/height` 清空背板**：在浏览器中即使把 `canvas.width` 赋为当前相同的值，规范也要求清空画布并重置上下文状态，从而反复触发背板分配与状态重建；必须先比较新旧像素宽高再赋值。
2. **用 `WeakMap` 贯通不可变数组到 O(1) 增量更新**：在保持对外数组不可变语义（`updateCanonicalData` 返回浅拷贝新数组）的同时，用 `WeakMap<nextArray, prevArray>` 标记尾部单元素演进关系，可让下游 `SeriesDataStore.setData` 在 O(1) 内安全识别并转为增量更新，避免全数组校验与重建。

## 验证

- `pnpm check`（`packages/chartx2` + `examples/tauri-svelte`）：0 errors / 0 warnings。
- `pnpm test:unit`（包含 `@chartx2/library` 重新构建 `dist/`）：`170` files / `617` passed + `examples/tauri-svelte` `4` files / `16` passed。
- `git diff --check`：clean。

## 未覆盖项

- 本次未引入 `Float64Array` SoA 列式数据存储或 WebGL2/WebGPU 后端（留待 Phase 2 / Phase 3 百万级数据与高频热力图需求）。
- 尚未重打包本地可选 tgz 快照（`alpha2` 当前通过本地 path dependency 直接消费 `@chartx2/library/dist`）。
