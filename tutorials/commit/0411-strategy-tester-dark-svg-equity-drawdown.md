# 0411：`StrategyTesterPanel` 深色紧凑布局与 SVG 资金/水下回撤双曲线

## 背景

`alpha2` 正在推进最后一块界面重构切片 **UI-4**（CTA 回测报告抽屉与高频三联微结构工作台）。既有的 `@chartx2/library` `StrategyTesterPanel` 虽然已有概览、交易列表和 `onLocateTrade` 跳转契约，但存在三处短板：
1. 资金曲线区只用零散 DOM 圆点示意，没有连贯的资金折线与面积填充，也缺少量化研究员最关心的**水下回撤曲线（Underwater Drawdown）**；
2. 样式仍偏宽松卡片风，且未完整接入 `CHARTX_VISUAL_CSS_VARIABLES` 与紧凑 `compact` 密度，嵌入 100vh 底部抽屉时行距偏大；
3. 交易表单击仅选中详情，尚不支持宿主按需开启“点击交易行直跳主图 K 线（`locateOnRowClick`）”。

## 主要目标

1. 在 `public/strategy-tester.ts` 扩展 `StrategyTesterEquityPoint.drawdown` 与纯几何函数 `buildStrategyTesterCurveGeometry()`，输出归一化 SVG 资金折线/填充路径与水下回撤面积路径。
2. 升级 `StrategyTesterPanel.svelte`：
   - 渲染上层资金曲线 + 下层水下回撤 SVG 双图，保留全部交互点位按钮；
   - 新增 `density?: "default" | "compact"` 与 `locateOnRowClick?: boolean` 可选属性；
   - 样式全面读取 `--chartx-*` 主题变量，无缝融入深色交易终端。
3. 补齐 `strategy-tester-panel.test.ts` 单测，并在提交后执行 `pnpm release:local` 产出涵盖 UI-2/3/4 全部新契约的可复现本地 `.tgz` 快照包。

## 改动概览

- [`strategy-tester.ts`](../../packages/chartx2/src/lib/public/strategy-tester.ts)：
  - `StrategyTesterEquityPoint` 新增可选 `drawdown?: number`；
  - 新增并导出 `StrategyTesterCurveGeometry` 与 `buildStrategyTesterCurveGeometry()`（若点位未提供显式 `drawdown`，自动按历史峰值计算运行水下回撤）。
- [`StrategyTesterPanel.svelte`](../../packages/chartx2/src/lib/ui/StrategyTesterPanel.svelte)：
  - 在 `.equity-viewport` 内渲染双层 `<svg viewBox="0 0 1000 180">`（`data-strategy-tester-equity-svg` / `data-strategy-tester-drawdown-svg`），并在页脚补充 `Max DD` 读数；
  - 新增 `density: "default" | "compact"` 紧凑模式与 `locateOnRowClick` 单击行直接触发 `onLocateTrade` 开关；
  - 根背景、边框、文字与曲线颜色全部接入 `CHARTX_VISUAL_CSS_VARIABLES`。
- [`strategy-tester-panel.test.ts`](../../packages/chartx2/tests/unit/strategy-tester-panel.test.ts)：新增 3 个单测覆盖自动峰值回撤计算、显式回撤字段优先与空数组防御。

## 关键知识

1. **为什么使用 `vector-effect="non-scaling-stroke"` 的响应式 SVG，而不是把曲线绑死在固定像素 Canvas 上？**
   - 底部回测抽屉高度会随用户拖拽分隔条（`160px..440px`）动态变化。使用归一化 `viewBox="0 0 1000 180"` + `preserveAspectRatio="none"` + `vector-effect="non-scaling-stroke"`，既能在任意宽高比下零重绘自适应，又保持折线描边粗细始终清晰不发虚。
2. **保留原有交互圆点 DOM 保证向后兼容**：
   - 曲线层设为 `pointer-events: none` 垫底，原有 `data-strategy-tester-equity-point` 按钮按同一归一化坐标叠加其上，因此既有点击高亮、无障碍标签与测试契约零破坏。

## 补充知识

1. **纯几何函数与 Svelte 视图解耦**：
   - 将 SVG `M ... L ... Z` 路径生成抽成纯函数 `buildStrategyTesterCurveGeometry()`，让 Node/Vitest 单测无需启动浏览器即可精准断言最大回撤数值与边界条件（空序列、单点序列、平直线）。
2. **`locateOnRowClick` 默认关闭以保护既有测试与宿主行为**：
   - 新增交互行为采用 opt-in 布尔开关（默认 `false`），既让 `alpha2` CTA 回测台享受“点交易行立刻定位 K 线”的流畅体验，也不影响已有依赖两步点选的页面。

## 验证

- `pnpm --filter @chartx2/library check`：**PASS**（0 errors / 0 warnings）
- `pnpm --filter @chartx2/library test:unit`（含 `pnpm build`）：**PASS**（169 test files / **608/608** tests）
- `git diff --cached --check`：**PASS**
- 提交后在根仓运行 `pnpm release:local` 生成最新可复现本地 `.tgz` 快照。

## 未覆盖项

- 基准曲线（`benchmarkValue`）叠加线与跨策略多曲线同屏对比可作为后续研究增强项，在当前版本聚焦单次回测资金/水下回撤双图。
