# 0420：预计算主序列全量刷新保护与逻辑索引空间画线求值公共接口

## 背景

在宿主应用 `alpha2` 落地 TradingView 切片 E.5 的统一预计算底座后，独立代码审计发现了两处需要由 `@chartx2/library` 在库边界提供正确契约的问题：

1. **P3-1（预计算主序列尾增量快捷更新丢弃内部变更）**：`PhaseOneMarketChartSurface.svelte` 的 `canTailUpdateSeries` 仅采样首/中/尾三个时间点判断能否走 `series.update(tail)` 快捷路径。当宿主传入 `precomputedMainSeries: true` 的外部预计算序列（如 Rust 规范化的 Renko/Range/Kagi/P&F 砖块或未来的 Footprint 修订），若中间砖块价格发生重锚或修正而首尾时间未变，快捷路径会跳过 `setData`，导致画布残留陈旧砖块。
2. **P2-7（画线突破预警与画布渲染坐标空间不一致）**：画布渲染趋势线、射线、延长线使用的是压缩后的逻辑 K 线索引坐标轴（`resolveDrawingTimeCoordinate`），而非自然墙钟秒数。宿主如果自行用 `(endPrice - startPrice) / (endTime - startTime)` 做墙钟线性外推，遇到隔夜/周末跳空或非时间压缩图（Renko/Kagi/P&F）时参考价会严重漂移，且普通趋势线段在终点外也会错误触发。

## 主要目标

1. 在 `PhaseOneMarketChartSurface.svelte` 中对 `model.precomputedMainSeries === true` 禁用乐观尾增量快捷更新，始终通过 `setData` 原子刷新预计算主序列与关联指标序列，消除内部修订残留。
2. 在 `@chartx2/library` 公共契约 `public/market-chart-surface.ts` 新增并导出 `resolveDrawingLogicalIndexForTime` 与 `evaluateMarketChartDrawingPriceAtTime`，让宿主侧的画线突破预警与 Canvas 渲染共享 100% 一致的逻辑索引几何与端点边界规则。

## 改动概览

- `packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte`：
  - 新增 `forceFullPrecomputed = Boolean(model.precomputedMainSeries)`，当为 `true` 时主序列、叠加线、成交量与副图指标跳过 `canTailUpdateSeries` 快捷路径，直接调用 `setData`。
- `packages/chartx2/src/lib/public/market-chart-surface.ts`：
  - 导出 `resolveDrawingLogicalIndexForTime(timeSec, axisTimesSec)`：采用二分查找 + 邻棒线性插值 + 尾部中位步长外推，与内部 `resolveDrawingTimeCoordinate` 保持一致；
  - 导出 `evaluateMarketChartDrawingPriceAtTime(drawing, axisTimesSec, targetTimeSec, targetLogicalIndex?)`：
    - `horizontal-line` 返回恒定价格；
    - `trend-line` 严格约束在 `[min(idxA, idxB), max(idxA, idxB)]` 线段区间内，区间外返回 `null`；
    - `ray` 从起点经方向点单向无限延伸，起点背后返回 `null`；
    - `extended-line` 双向无限延伸；
    - 全程在逻辑 K 线索引空间计算斜率，隔夜/周末跳空与非时间图完全无失真。
- `packages/chartx2/tests/unit/market-chart-drawing-price-at-time.test.ts`：
  - 新增 3 项单元测试，覆盖隔夜 18 小时跳空射线求值、趋势线段边界截断 vs 延长线、水平线与压缩 Renko 逻辑索引求值。

## 关键知识

- **压缩时间轴（Logical Bar Index Axis）与墙钟时间轴的本质区别**：期货日夜盘之间存在数小时休市间隙，周末存在两日休市，Renko/Kagi/P&F 更是按价差而非等时成棒。图表视觉上相邻两根 K 线永远间隔 `Δindex = 1`，因此在画布上呈直线的趋势线在“墙钟秒数”空间其实是折线。任何与视觉画线交互的业务（预警、标注、吸附、命中检测）都必须在同一逻辑索引空间求值。

## 补充知识

1. **宿主与图表库的边界原则**：当宿主发现需要复现图表内部几何（例如趋势线价格外推）时，不要在宿主里手写一套近似公式去猜图表的像素坐标，而应在 `@chartx2/library` 暴露明确的纯函数 public seam，既可被单测独立验证，又确保跨仓库零深层内部导入。
2. **乐观尾增量更新的适用前提**：`series.update(tail)` 仅在“历史前缀不可变且只更新最后一根”的原始时间 K 线实时追加场景下安全；对于宿主全量替换的预计算形态棒或含历史修订的序列，直接 `setData` 才能保证画面与数据绝对一致。

## 验证

- `pnpm --filter @chartx2/library build`：通过（`dist/` 与类型声明同步生成）。
- `pnpm -r check`：通过（`packages/chartx2` 与 `examples/tauri-svelte` 均 0 errors, 0 warnings）。
- `pnpm test:unit`：通过（175/175 库测试文件 641 项 + 4/4 示例测试文件 16 项，共 657/657 项通过，含新增 `market-chart-drawing-price-at-time.test.ts`）。
- `git diff --check`：通过。

## 未覆盖项

- 本次仅提供库侧的几何求值与预计算全量刷新保护，宿主侧画线突破预警接线、持久化与端到端回归测试将在 `alpha2` Slice E.7 提交中完成。
