# 0416: TradingView 切片 B —— 专业画线工具集、浮动样式工具条、强弱磁吸与多副图窗格操控

## 背景

切片 A 已将 `chartx2` 的坐标轴缩放、多图型切换、跨窗格十字光标、实时倒计时、交易日分隔线与右键菜单提升到接近 TradingView Supercharts 的日常看盘基线。但在专业技术分析场景中，画线和副图管理仍停留在基础阶段：
- 仅支持水平线与基础趋势线，缺少斐波那契回撤、平行通道、矩形支撑/阻力区、多空盈亏比测算、射线/延伸线、垂直时间线与文字标注；
- 水平线选中后无法直接上下拖拽，画线编辑后无法双向同步回宿主对象树与持久化存储；
- 缺少选中画线即弹出的浮动样式工具条（颜色、线宽、线型、锁定、隐藏、克隆、删除与实时改字）与三态强/弱磁吸；
- 副图区不支持折叠、最大化/还原、上下调整顺序或一键关闭。

## 主要目标

1. 在 `chartx2` 底层渲染、命中检测与拖拽状态机中支持全部 11 种专业画线图形，并保持对已有 171 组单测 100% 兼容。
2. 打通画线双向编辑同步（`subscribeDrawingMutation`、受控/事件驱动选中态 `selectedDrawingId` / `onDrawingSelect`）及 `locked` 锁定保护。
3. 在 `PhaseOneMarketChartSurface.svelte` 中实现选中画线即显示的浮动样式工具条与三态磁吸（`off` / `weak` / `strong`，支持拖拽期间按住 `Ctrl`/`Cmd` 临时切换）。
4. 在 `PhaseOneMarketChartSurface.svelte` 中新增主图与副图右上角窗格操作条（上移/下移、折叠/展开恢复条、最大化/还原、移除）并保留当前视口范围与缩放设置。

## 改动概览

- **画线领域模型、校验与渲染引擎**
  - `packages/chartx2/src/lib/internal/views/chart-api-types.ts`、`chart-runtime-types.ts`、`chart-view-state.ts`：新增 `PhaseOneDrawingShape`、`PhaseOneDrawingLineStyle`、`PhaseOneMagnetMode`、`PhaseOneDrawingExtras`、`PhaseOneDrawingMutationEvent`，并将拖拽手柄扩展为 `"start" | "end" | "aux" | "move"`。
  - `packages/chartx2/src/lib/internal/model/drawing-validation.ts`、`chart-drawing-state.ts`、`chart-drawing-options.ts`：透传 `shape` 给校验器，放行单点图形（`vertical-line`、`text-annotation`）与从右向左绘制的扩展图形（`fib-retracement`、`rectangle` 等），同时保留传统 `trend-line` 校验契约。
  - `packages/chartx2/src/lib/internal/views/chart-pane-drawing-render.ts`、`chart-pane-decoration-render.ts`、`chart-render-coordinator.ts`：实现全部 11 种图形的 Canvas 2D 渲染（含斐波黄金比例高亮与色带、平行通道中轨与第 3 宽幅手柄、多空盈亏比收益/风险区域与 `R:R` 标签、文字气泡标签以及实线/虚线/点线样式）。
  - `packages/chartx2/src/lib/internal/views/chart-drawing-hit-test.ts`、`chart-drawing-drag.ts`、`chart-drawing-runtime.ts`、`chart-drawing-interaction-owner.ts`、`chart-drawing-owner.ts`、`chart-drawing-session.ts`：实现全图形命中测试、水平线垂直拖拽、`aux` 第 3 手柄拖拽、`locked` 禁止拖拽/删除保护、强/弱磁吸及 `Ctrl`/`Cmd` 临时反相磁吸，并在拖拽结束和删除时通过 `subscribeDrawingMutation` 推送 `externalId` 与最新快照。
- **Public 契约与表面组件**
  - `packages/chartx2/src/lib/public/market.ts`、`public/market-chart-surface.ts`、`visual-theme.ts`：导出全部新类型与中英双语消息文案，扩展 `PhaseOneMarketChartDrawing` 联合类型与 `resolvePhaseOneMarketChartDrawings` 校验。
  - `packages/chartx2/src/lib/internal/views/market-chart-drawing-sync.ts`：抽离纯函数工具处理表面画线到引擎选项的映射、增量签名对比、快照回写合并与克隆偏移。
  - `packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte`、`ui/ChartFrameShell.svelte`：实现增量原地更新画线句柄（编辑样式时不丢选中态）、浮动样式工具条、副图右上角操控条与折叠窗格恢复条、点击修饰键透传（`shiftKey`/`ctrlOrMetaKey`）以及左侧工具轨小屏可滚动支持。
- **测试覆盖**
  - 新增 `packages/chartx2/tests/unit/tradingview-slice-b.test.ts`（8 项单测）覆盖 11 种画线校验/渲染/命中/拖拽/锁定保护、强弱磁吸与 `Ctrl`/`Cmd` 临时反相、快照往返同步与克隆、单点/逆向图形校验以及中英双语消息。

## 关键知识

1. **增量句柄更新与防回声循环**：宿主通过 `model.drawings` 下发画线，画布拖拽/浮动条编辑后又通过 `onDrawingChange` 回写宿主。通过在 `PhaseOneMarketChartSurface.svelte` 中按 `drawing.id` 维护 `activeDrawingHandlesById` 并对同 `id` 同 `engineKind` 的画线原地调用 `handle.applyOptions(...)`，既避免重建句柄导致选中态闪烁，又不会触发二次 `notifyDrawingMutation`。
2. **Svelte 5 `$effect` 受控同步的依赖隔离**：当组件同时支持内部画布选中（`selectedDrawingExternalId`）与外部宿主选中（`selectedDrawingId` prop，例如对象树点击）时，切忌在监听外部 prop 的 `$effect` 中直接响应式读取内部 `$state`。必须记录非响应式的 `lastAppliedSelectedDrawingProp` 并配合 `untrack(() => selectedDrawingExternalId)`，否则画布选中后会立刻触发 `$effect` 把自身清空。
3. **不破坏最小窗格高度的折叠与最大化**：底层 `pane-frame-policy.ts` 约束副图最小高度为 `72px`、主图最小高度为 `160px`。表面层通过过滤已折叠或非最大化窗格、并在底部提供紧凑恢复芯片条，既让折叠/最大化真正释放完整主图高度，又完全不破坏现有窗格布局契约和所有既有单测。

## 补充知识

1. **为什么单点画线与逆向画线要在共享校验层按 `shape` 分流**：很多图表库初期把所有两点画线统称为 `trend-line` 并写死 `startTime < endTime`。但一旦扩展到文字标注（单点）、垂直时间线（单点）或用户从高点往低点画斐波回撤（右向左），硬校验就会在 `$effect` 中抛错并中断整批画线同步。通过将 `shape` 显式传入 `assertDrawingTargetValid`，可以在保持传统 `trend-line` 严格校验不变的前提下安全扩展图形家族。
2. **`ChartxVisualProvider` 文案边界守护**：`visual-theme.test.ts` 会扫描全部序列化文案确保不包含 `host`/`adapter`/`fixture`/`shell` 等内部架构术语，保持图表库对任意宿主的语义中立性。新增多语言提示文案时应使用纯交易/图表领域词汇。

## 验证

- `pnpm --dir /Users/dev/workspace2/hc_apps/chartx2 check`：`packages/chartx2` 与 `examples/tauri-svelte` 均通过，`0 errors, 0 warnings`。
- `pnpm --dir /Users/dev/workspace2/hc_apps/chartx2 test:unit`：构建 `dist/` 后 `@chartx2/library` 全部 172 个测试文件（633 项测试）与 `@chartx2/example-tauri-svelte` 全部 4 个测试文件（16 项测试）全绿通过。
- `git diff --check`：无空白或补丁格式问题。

## 未覆盖项

- 尚不包含更复杂的复合波浪/谐波形态（如艾略特波浪、AB=CD）、自定义画线模板保存/套用，以及画线撤销/重做栈（规划在切片 C/D 评估）。
- 未覆盖触摸屏双指拖拽画线与多画线框选批量操作。
