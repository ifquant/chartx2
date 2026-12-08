# 0427：收口 chart-adjacent 通用组件与数据驱动 StrategyTester 构建器（C3-C4）

## 背景

在宿主应用（如 `alpha2`）的主观技术分析与策略回测工作台演进过程中，有两类完全依赖 active chart context 的能力此前分散在宿主仓库中重复维护：

1. **图表附属交互组件与纯 TS 元数据**：19 种主图型分组目录（时间 K 线 / 折线面积 / 价格驱动非时间图）、OHLC 磁铁吸附算法、K 线回放控制条（`ChartReplayBar`）、主图型下拉选择器（`ChartTypePicker`）以及主图/指标/画线对象树（`ChartObjectTree`）。按“脱离图表是否依然成立”的分层准则，这些都应归属 `@chartx2/library`。
2. **StrategyTesterPanel 展示模型装配胶水**：宿主每新增一个策略回测入口（图表策略、CTA 策略等），都要手写 150+ 行把数值回测结果拼成 `StrategyTesterPanelModel`（包含权益/回撤标签、成交表行、详情卡片字段、MAE/MFE 格式化、`locateIntent`、多空拆解行与月度复利热力表）。

## 主要目标

- **C3（chart-adjacent 原语与组件收口）**：
  - 在 `@chartx2/library/core` 和 `@chartx2/library` 导出 19 种主图型目录（`CHART_TYPE_OPTIONS`、`DEFAULT_CHART_TYPE_OPTIONS`、`isPriceDrivenChartType`、`getChartTypeOption`）、画线类型双语标签（`formatChartDrawingKindLabel`）以及 O(log n) 的 `snapPriceToBarOhlc` OHLC 磁铁吸附算法。
  - 提供基于 Svelte 5 runes 与 `--chartx-*` 主题令牌的 `ChartReplayBar`、`ChartTypePicker` 和 `ChartObjectTree` 通用组件，并支持 `testIdPrefix` 与 `extraSections` Snippet 扩展点。
- **C4（数据驱动的 StrategyTester 构建器）**：
  - 在 `strategy-tester.ts` 新增 `buildStrategyTesterPanelModel`、`buildStrategyTesterSideBreakdown` 和 `buildStrategyTesterMonthlyReturnRows`，让宿主直接传入数值型权益点、成交记录、多空统计与月度收益即可生成完整双语 `StrategyTesterPanelModel`。

## 改动概览

- 新增 [chart-type-catalog.ts](../../packages/chartx2/src/lib/public/chart-type-catalog.ts)：定义 19 种主图型元数据、默认非时间图配置、画线徽章格式化、OHLC 磁铁吸附函数 `snapPriceToBarOhlc` 及对象树条目契约。
- 新增 [ChartReplayBar.svelte](../../packages/chartx2/src/lib/ui/ChartReplayBar.svelte)、[ChartTypePicker.svelte](../../packages/chartx2/src/lib/ui/ChartTypePicker.svelte)、[ChartObjectTree.svelte](../../packages/chartx2/src/lib/ui/ChartObjectTree.svelte) 并在 [host-shell-components.ts](../../packages/chartx2/src/lib/public/host-shell-components.ts) 导出。
- 扩展 [strategy-tester.ts](../../packages/chartx2/src/lib/public/strategy-tester.ts)：新增数据驱动输入类型与 `buildStrategyTesterPanelModel` 等纯 TS 构建函数。
- 更新 [core.ts](../../packages/chartx2/src/lib/core.ts) 与 [public/index.ts](../../packages/chartx2/src/lib/public/index.ts)，确保纯 TS 导出同步进入 `@chartx2/library/core` 与主入口。
- 新增单元测试 [chart-widgets-and-tester-builder.test.ts](../../packages/chartx2/tests/unit/chart-widgets-and-tester-builder.test.ts)。

## 关键知识

- **`ChartObjectTree` 的宿主扩展点**：通用部分（主图序列、技术指标、画线对象、只读参考线）由 `chartx2` 统一渲染并处理 `locked`/`readOnly` 约束；宿主特有的领域对象（例如 `alpha2` 的锚定 VWAP、价格条件预警）通过 Svelte 5 `extraSections?: Snippet` 插入，不污染通用图表库的领域边界。
- **磁铁吸附同时兼容秒/毫秒 Bar**：`snapPriceToBarOhlc` 接受 `time`（Unix 秒）或 `timestamp_ms`（Unix 毫秒），优先用二分查找定位目标 K 线（O(log n)），仅在输入未排序时回退线性扫描。
- **数据驱动构建器的可定制格式化**：中国期货使用 `¥` 货币符号和北京时间（UTC+8），通过 `currencySymbol`、`formatTime`、`formatQuantity`、`formatFee` 可选参数保留宿主本地化习惯，同时把重复的表格/详情/热力表复利计算收口到一处。

## 补充知识

1. **纯组件库如何兼顾宿主 E2E 稳定性**：将 `testIdPrefix`（默认 `"chartx-*"`）和 `rootTestId` 作为可选 prop 暴露给宿主，组件库自身保持语义清晰且无宿主硬编码，宿主接入时无需改动上百条既有的 Playwright `data-testid` 断言。
2. **Svelte 5 `Snippet` 替代 legacy `<slot>` 的优势**：`extraSections?: Snippet` 拥有完整 TypeScript 类型检查，与 `$props()` 完全契合，也避免了 Svelte 5 打包时混合旧 slot 语法带来的编译告警。

## 验证

- 运行 `pnpm release:local:check`：覆盖 `packages/chartx2` 与 `examples/tauri-svelte` 的 `svelte-check`（0 错误 0 警告）、全部 Vitest 单测（含新增 C3-C4 契约与组件挂载测试）、`release:local:failure-test` 以及打包 tarball 并在独立消费方构建的 `release:local:verify`。
- 运行 `git diff --check` 确认无格式/空白问题。

## 未覆盖项

- `alpha2` 对 C1-C4 新组件与构建器的接入迁移与端到端 Playwright 冒烟验收将在 `alpha2` 仓库的独立提交中完成。
