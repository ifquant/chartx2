# 0432：主题化 OptimizationCanvasHarness 并导出 OptimizationSurfacePanel 参数响应地形与邻域高原稳健度组件

## 背景

在 `@chartx2/library` 现有的绩效与参数寻优模块中，`OptimizationCanvasHarness` 与 `OptimizationDatasetRegistry`（含 `computeRobustnessField` 邻域高原稳健度场、拖拽旋转 3D 透视网格、底部等高线投影与阈值接收平面 `ThresholdPlane`）早已实现并拥有完整的单元测试，但由于存在两处接入缺口，宿主应用（如 `alpha2`）一直无法直接消费：

1. **硬编码浅色常量色板与偏大最小画布尺寸**：`OptimizationCanvasHarness` 内部写死了 `#fffdf7` 浅色背景与深灰描边，且 `syncSize()` 强制最小 `540×250` 像素，在紧凑深色终端抽屉（`1024×680`）中会产生色差与缩放到切边的问题。
2. **缺少公开 Svelte 包装组件与无状态视图构造器**：`@chartx2/library` 尚未在公共宿主组件桶（`public/host-shell-components.ts`）中导出开箱即用的 `OptimizationSurfacePanel.svelte`。

## 主要目标

- 为 `OptimizationCanvasHarness` 注入 `ChartxVisualTheme` 支持（保留 `DEFAULT_CHARTX_VISUAL_THEME` 作为库级默认主题，并提供 `setTheme(theme)` 动态切换），同时将最小同步尺寸放宽至 `280×170` 以适配紧凑抽屉布局。
- 在 `public/performance.ts`（同时导出至 `@chartx2/library/core`）新增 `buildOptimizationSurfaceView` 纯数据构造器。
- 新增并在 `@chartx2/library` 根出口导出 `OptimizationSurfacePanel.svelte`，内置 `3D 地形+阈值面 / 3D 曲面 / 线框 / 2D 等高矩阵` 渲染模式切换、`邻域高原稳健度 (Plateau Robustness) ⇄ 原始目标值` 着色切换、视角复位与点击选点回调。

## 改动概览

- `packages/chartx2/src/lib/internal/performance/views/optimization-canvas-harness.ts`：
  - 新增 `resolveOptPalette(theme: ChartxVisualTheme)` 与 `setTheme(theme)`，移除硬编码 `THEME` 浅色常量；最小画布尺寸下调至 `280×170`。
- `packages/chartx2/src/lib/public/performance.ts`：
  - 新增并导出 `BuildOptimizationSurfaceViewInput` 与 `buildOptimizationSurfaceView`。
- `packages/chartx2/src/lib/ui/OptimizationSurfacePanel.svelte` 与 `packages/chartx2/src/lib/public/host-shell-components.ts`：
  - 实现并公开导出 `OptimizationSurfacePanel` Svelte 5 组件（支持 `theme`、`locale`、`density`、`onSelectRun`）。
- `packages/chartx2/tests/unit/optimization-surface-panel.test.ts`：
  - 新增针对 `buildOptimizationSurfaceView` 高原稳健度评分、阈值平面及 `dist/` 打包产物的单元测试。

## 关键知识

- **参数高原（Parameter Plateau）优于孤立尖峰（Isolated Spike）**：传统 2D 热力图容易诱使研究者挑选孤立极值点（微小参数扰动即崩盘的过拟合尖峰）。`computeRobustnessField` 综合评估 $3\times 3$ 参数邻域均值、标准差、一阶斜率与曲率，将高原平坦区域高亮出来；在 3D 地形上切换 `Plateau Robustness` 着色能让交易员一眼区分稳健参数高原与脆弱尖峰。
- **库默认浅色、宿主注入深色的职责边界**：组件默认回退 `DEFAULT_CHARTX_VISUAL_THEME`（或继承父容器 CSS 变量），深色终端宿主显式传入 `DARK_TERMINAL_CHARTX_VISUAL_THEME`，保证图表库本身对明暗宿主均中立可用。

## 补充知识

- **Canvas 最小像素下限与 CSS 容器不匹配的模糊陷阱**：若 `syncSize()` 将 `canvas.width` 钳制在 `540px`，而外层容器在 `1024×680` 分屏下只有 `420px` 宽，浏览器会把 `540px` 位图横向压缩到 `420px` CSS 盒子里导致字体发虚与鼠标命中坐标偏移。将下限放宽到 `280×170` 后，`canvas.getBoundingClientRect()` 与逻辑绘图坐标系严格 1:1 对齐。

## 验证

- `pnpm release:local:check`（`pnpm check` 0 errors/warnings；180 个 Vitest 测试文件全绿；本地 `.tgz` 打包与消费者验证通过）
- `git diff --check`

## 未覆盖项

- 当前 3D 曲面针对双参数轴（2D 参数网格 + 1 个目标高度轴）设计；3 参数及以上高维网格切片过滤 UI 暂未内置到面板工具栏中（可通过 `sweep` 数据集预过滤传入）。
