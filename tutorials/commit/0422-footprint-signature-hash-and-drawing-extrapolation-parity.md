# Commit 0422: 修复 Footprint 装饰缓存签名漏判与未来锚点画线坐标语义对齐 (N-18 / N-19)

## 背景

外部复审在 `chartx2` 公共契约与 Canvas 渲染之间发现了两处微妙的语义漂移：
1. **N-18（装饰签名盲区）**：`PhaseOneMarketChartSurface.svelte` 中 `fpSig` 仅包含足迹柱数量、首尾时间和最后一柱的 `delta`/`levels.length`。当宿主调整对角失衡倍数（如 `3.0x → 4.0x`）时，仅各价位 `imbalance` 标记与失衡计数改变，导致 `fpSig` 不变、Canvas 失衡高亮滞留旧帧。
2. **N-19（未来锚点画线漂移）**：公开评估函数 `resolveDrawingLogicalIndexForTime` 对超出最后一根 K 线的未来锚点按近期中位步长线性外推，而 Canvas 坐标映射 `resolveDrawingTimeCoordinate` 将其直接截断到最后一根 K 线，导致射线/趋势线在右留白区的视觉绘制位置与宿主预警评估价位不一致。

## 主要目标

1. 在 `PhaseOneMarketChartSurface.svelte` 对 `footprintBars` 各柱失衡计数与逐档 `imbalance`/`isPoc` 标记以及 `volumeProfile` 分档体量计算轻量 FNV-1a 校验摘要，确保参数变更立即触发 Canvas 重绘。
2. 将 `resolveAxisLogicalIndexForTime` 抽为单一逻辑索引计算函数，使 Canvas `resolveDrawingTimeCoordinate` 与公开 `resolveDrawingLogicalIndexForTime` 在区间内插与未来/历史锚点外推上保持 100% 数值一致。

## 改动概览

- [`PhaseOneMarketChartSurface.svelte`](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)：扩展 `vpSig` 与 `fpSig` 为包含逐档标记与失衡计数的 FNV-1a 校验签名。
- [`chart-drawing-geometry.ts`](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/src/lib/internal/views/chart-drawing-geometry.ts)：新增 `resolveAxisLogicalIndexForTime`（与公开评估器完全一致的二分插值 + 近 16 根中位步长外推），`resolveDrawingTimeCoordinate` 直接映射到 `timeScale.logicalToCoordinate`。
- [`chart-drawing-geometry.test.ts`](file:///Users/dev/workspace2/hc_apps/chartx2/packages/chartx2/tests/unit/chart-drawing-geometry.test.ts)：补充未来锚点 Canvas 坐标与公开逻辑索引评估器逐像素对齐回归测试。

## 关键知识

- **缓存签名必须覆盖所有视觉决定因子**：`applyModelStrategyDecorations` 用字符串签名短路冗余 `applyOptions`，任何能改变视觉渲染（如 `imbalance` 高亮、`basisLabel`、`isPoc`）的字段都必须进入签名哈希。
- **Canvas 与宿主逻辑共享一套坐标几何**：右侧留白区（whitespace）支持将射线/趋势线锚定在未来时间；用近 16 根正增量中位数做逻辑步长外推，可同时躲避夜盘/周末跳空畸变并保证画线与预警判定零偏差。

## 补充知识

- **32 位 FNV-1a (`Math.imul`) 哈希**：在 JS 热路径用 `Math.imul(h ^ v, 16777619) >>> 0` 对上百个足迹档位做状态摘要，开销低于 0.05ms 且零对象分配，远优于 `JSON.stringify`。

## 验证

- `pnpm --filter @chartx2/library build`：打包与 `.d.ts` 同步成功。
- `pnpm -r check`：`packages/chartx2` 与 `examples/tauri-svelte` 均 0 errors / 0 warnings。
- `pnpm test:unit`：library 176 files / **644 tests** + example 4 files / **16 tests**（共 **660/660**）全部通过。
- `git diff --check`：洁净。

## 未覆盖项

- 本提交仅收口 `chartx2` 侧签名与画线坐标对齐；宿主订单流计算与策略侧修复在 `alpha2` 仓库同步提交。
