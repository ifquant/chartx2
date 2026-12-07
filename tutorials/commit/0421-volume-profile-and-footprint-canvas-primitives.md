# 0421：TradingView 切片 F — 筹码分布（Volume Profile）与订单流足迹图（Footprint）Canvas 渲染与公共契约

## 背景

在完成 `precomputedMainSeries` 全量刷新与逻辑索引空间画线求值后，`alpha2` 进入 TradingView 高级机构图表切片 F（Volume Profile 筹码分布 + Orderflow Footprint 订单流足迹图）。按照 `alpha2` 与 `chartx2` 的清晰职责边界，筹码分布与足迹图的统计核算归宿主 Rust 引擎（`alpha-market`），而主图价格坐标轴上的 Canvas 绘制、缩放自适应渲染与公共数据契约必须沉淀在 `@chartx2/library` 内，避免宿主侧手写第二套图表渲染层。

## 主要目标

1. 在 `@chartx2/library` 公共契约中新增一等可视化原语 `PhaseOneMarketChartVolumeProfile`（含 `PhaseOneMarketChartVolumeProfileBin`）与 `PhaseOneMarketChartFootprintBar`（含 `PhaseOneMarketChartFootprintLevel`），并在 `PhaseOneMarketChartSurfaceModel` 与 `PhaseOneChartOptions.display` 中完整接入。
2. 在主图 Canvas 装饰管线中实现：
   - **Volume Profile（`drawPrimaryVolumeProfile`）**：贴右侧/左侧停靠的买/卖堆叠水平成交量柱、70% 价值区（Value Area）半透明阴影与 VAH/VAL 虚线参考线、高对比 POC 实线与价位标签，以及数据口径来源标签（`逐笔精确` / `K线近似`）。
   - **Orderflow Footprint（`drawPrimaryFootprintBars`）**：随缩放宽度自适应的三级视觉表达——宽缩放显示清晰等宽 `Bid×Ask` 表格数字、中等缩放显示 Delta 热力格与斜向失衡侧边高亮（买失衡红/卖失衡绿）及柱内 POC 方框、极窄缩放自动退化为无重叠 POC/失衡微标记，并在主图底部呈现每根 K 线净 Delta 摘要条。

## 改动概览

- `packages/chartx2/src/lib/internal/views/chart-api-types.ts`、`chart-default-options.ts`、`chart-shell-commands.ts`：
  - 新增 `PhaseOneVolumeProfileBin`、`PhaseOneVolumeProfile`、`PhaseOneFootprintLevel`、`PhaseOneFootprintBar` 类型与 `display.volumeProfile` / `display.footprintBars` 选项。
- `packages/chartx2/src/lib/internal/views/chart-pane-decoration-render.ts`：
  - 实现 `drawPrimaryVolumeProfile` 与 `drawPrimaryFootprintBars`，复用主图 `PriceScale` 与 `resolveDrawingTimeCoordinate`，确保缩放、拖拽、对数/反转坐标与非时间图完全同步。
- `packages/chartx2/src/lib/internal/views/chart-render-coordinator.ts`：
  - 将 `drawPrimaryVolumeProfile` 分层绘制在主序列底层（保持 K 线清晰不遮挡），将 `drawPrimaryFootprintBars` 绘制在主序列与交易连线层之上并复用视觉主题色（`visualTheme.colors.positive / negative / selection / mutedText / text`）。
- `packages/chartx2/src/lib/public/market.ts`、`public/market-chart-surface.ts`、`ui/PhaseOneMarketChartSurface.svelte`：
  - 导出全部公共类型，接入变化签名比较与 `data-vp-bin-count` / `data-footprint-bar-count` 诊断属性。
- `packages/chartx2/tests/unit/volume-profile-and-footprint.test.ts`：
  - 新增 2 项单元测试覆盖 Volume Profile 绘制（POC / VAH / VAL / 来源标签）及 Footprint 宽/窄缩放自适应降级。

## 关键知识

- **多层 Canvas 叠加顺序（Z-Order）**：Volume Profile 覆盖整幅价格区间，必须绘制在主 K 线之前作为底层背景直方图；Footprint 单元格与价格阶梯对齐，绘制在 K 线之上并在宽缩放（`cellW >= 30px`）才启用数字标注，窄缩放（`cellW < 6px`）降级为微标记，从根本上避免文字挤叠。

## 补充知识

1. **宿主与图表库的颜色与语义解耦**：`drawPrimaryVolumeProfile` 与 `drawPrimaryFootprintBars` 不写死涨跌红绿方向，而是消费 `visualTheme.colors.positive / negative` 或宿主传入的 `buyColor / sellColor`，从而自然兼容中国期货“红涨绿跌”与海外“绿涨红跌”双套视觉主题。
2. **签名防抖与渲染性能**：在 `PhaseOneMarketChartSurface.svelte` 中对 `volumeProfile`（核心 POC/VAH/VAL/totalVolume/bins.length）和 `footprintBars`（首尾时间戳与尾部 delta）生成轻签名，避免无关状态刷新触发重复 `chart.applyOptions` 重绘。

## 验证

- `pnpm --filter @chartx2/library build`：通过（`dist/` 与类型声明同步生成）。
- `pnpm -r check`：通过（`packages/chartx2` 与 `examples/tauri-svelte` 均 0 errors, 0 warnings）。
- `pnpm test:unit`：通过（176/176 库测试文件 643 项 + 4/4 示例测试文件 16 项，共 659/659 项通过，含新增 `volume-profile-and-footprint.test.ts`）。
- `git diff --check`：通过。

## 未覆盖项

- 筹码分布与订单流足迹图的 Rust 计算引擎、缓存、策略模板与主观技术分析交互入口在 `alpha2` Slice F 提交中实现。
