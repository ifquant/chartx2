# 0412：修复 `PhaseOneMarketChartSurface` 异步加载数据后缩放/拖拽不重绘（`ResizeObserver` 响应式绑定）

## 背景

在 `alpha2` 进行多视口与浏览器缩放（100% / 125% / 150% 及动态拖拽窗口尺寸）验收时，复现出一个隐蔽且严重影响实操可用性的缺陷：

- 当宿主页面首次挂载、历史 K 线仍在异步加载（`bars = []`）时，`PhaseOneMarketChartSurface` 先渲染 `.empty-state`，此时 `canvasHost` 为 `undefined`。
- 旧代码仅在 `onMount()` 中判断一次 `if (canvasHost !== undefined)` 并挂载 `ResizeObserver`。由于挂载瞬间 `canvasHost` 尚不存在，`ResizeObserver` 永远没有被注册！
- 几毫秒后数据到达，画布按初始窗口尺寸渲染一次（例如 `694x768`）；此后只要用户缩放页面、缩小桌面窗口、折叠侧边栏或拖拽分隔条，`<canvas>` 就会卡死在初始尺寸不再缩放，导致右侧价格轴和底部时间轴被裁切出视口。

## 主要目标

1. 将 `ResizeObserver` 绑定从一次性 `onMount()` 迁移到响应式 `$effect` 中，监听 `canvasHost` 的实际挂载与销毁生命周期。
2. 在同一 `$effect` 中对称注册 `window` 的 `resize` 事件，确保浏览器缩放（`devicePixelRatio` 变化）或跨高分/低分屏迁移时也能触发 `resizeChart()` 清晰重绘。
3. 验证 `@chartx2/library` 检查、构建与全量单测，并重新打包本地 `.tgz` 快照。

## 改动概览

- [`PhaseOneMarketChartSurface.svelte`](../../packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)：
  - 移除一次性 `resizeObserver` 字段与 `onMount()` 中的 `if (canvasHost !== undefined)` 分支；
  - 新增响应式 `$effect`：每当 `canvasHost` 变为已挂载元素时立即创建并绑定 `ResizeObserver` 与 `window.addEventListener("resize", handleWindowResize)`，并调用一次 `resizeChart()`；元素卸载或组件销毁时由清理函数自动 `disconnect()` 与 `removeEventListener()`。

## 关键知识

1. **为什么 `{#if}` 条件渲染的 `bind:this` 绝不能只在 `onMount()` 里绑定观察器？**
   - `onMount()` 只在组件首次进入 DOM 时执行一次。只要目标节点位于 `{#if activeDataLength === 0} ... {:else} <div bind:this={canvasHost}>` 分支内，任何异步加载（`bars = [] -> bars = [...]`）或“空数据 ↔ 有数据”切换都会导致 `onMount()` 时绑定目标为 `undefined`。用 `$effect` 追踪 `$state` DOM 引用，才能覆盖所有条件挂载与重挂路径。
2. **同时监听 `ResizeObserver` 与 `window.resize` 的互补价值**：
   - `ResizeObserver` 覆盖容器被相邻面板拖拽、折叠、展开时的尺寸变化（不触发 `window.resize`）；
   - `window.resize` 补充覆盖浏览器缩放引起 `devicePixelRatio` 改变但 CSS 尺寸刚好不变的边界情况，二者配合让画布在桌面端任何缩放场景下始终像素对齐。

## 补充知识

1. **用自动化动态缩窗测试兜底布局与画布尺寸一致性**：
   - 仅在固定初始视口跑 E2E 往往测不出“首帧空数据 → 后续缩窗卡死”的缺陷；通过先以大窗加载、再调用 `page.setViewportSize()` 缩窗并断言 `Math.abs(hostRect.width - canvasRect.width) <= 4`，可以在 CI 里永久拦住这类回归。
2. **清理闭包对称释放**：
   - Svelte 5 `$effect` 返回的清理函数会在依赖变更前和组件销毁时自动执行，避免了手动维护外部可变 `resizeObserver` 变量带来的遗漏与重复绑定风险。

## 验证

- `pnpm --filter @chartx2/library check`：**PASS**（0 errors / 0 warnings）
- `pnpm --filter @chartx2/library test:unit`（含 `pnpm build`）：**PASS**（169 files / **608/608** tests）
- `git diff --cached --check`：**PASS**
- 重新执行 `pnpm release:local` 更新 `/Users/dev/workspace2/hc_apps/build/chartx2/chartx2-library-0.2.0.tgz`。

## 未覆盖项

- 跨屏移动且 CSS 尺寸完全不变但 DPR 变化的纯 `matchMedia("(resolution: ...)")` 监听在当前版本依赖 `window.resize` 与 `ResizeObserver` 组合，macOS WebKit/Chromium 下窗口缩放与跨屏拖移均可触发重绘。
