# 0413 — 为 StrategyTesterPanel、DOM 盘口与 K 线读数补齐多语言公共契约

## 背景

`alpha2` 等宿主终端消费 `@chartx2/library` 渲染策略回测面板（`StrategyTesterPanel`）、五档深度盘口（`OrderBookLadderSurface`）和主图 K 线读数条（`PhaseOneMarketChartSurface`）。此前这三处组件存在语言硬编码与混排问题：

- `StrategyTesterPanel` 的全部表头、卡片标题、权益脚标与多空徽章（`Summary`、`Equity Curve`、`First`、`Max DD`、`Latest`、`Trades`、`Side`、`Entry`、`Exit`、`P&L`、`long/short`）均写死为英文，中文宿主工作台出现中英混杂；
- `OrderBookLadderSurface` 顶栏写死 `last`，但列头写死 `卖量 / 价格 / 买量`，无法切换到纯英文或多语言模式；
- `PhaseOneMarketChartSurface` 的 OHLC / 分时读数标签写死为中文（`开 / 高 / 低 / 收 / 量`），缺少随语言环境切换的公共契约。

同时，`StrategyTesterPanel` 样式里仍有部分硬编码 `#94a3b8` / `#e2e8f0` 色值，未优先继承 `--chartx-*` 主题变量。

## 主要目标

1. 在 `@chartx2/library` 公共导出层建立轻量、类型安全、零外部依赖的 `ChartxLocale`（`"zh-CN" | "en-US"`）与可覆写 `messages` 多语言契约。
2. 为 `StrategyTesterPanel`、`OrderBookLadderSurface` 与 `PhaseOneMarketChartSurface` 增加 `locale` 与 `messages` 可选 props，保持向后兼容（不传 `locale` 时不破坏现有 `chartx2` 示例与单测默认行为）。
3. 清理 `StrategyTesterPanel` 中残留的硬编码文字/边框色，改为优先读取 `--chartx-*` 主题变量。

## 改动概览

- `packages/chartx2/src/lib/visual-theme.ts`：新增 `ChartxLocale`、`CHARTX_MESSAGES_BY_LOCALE`、`resolveChartxMessages(locale?, overrides?)`，并在 `ChartxMessages` 扩展 OHLC 与分时读数字段（`time`、`open`、`high`、`low`、`close`、`volume`、`volumeShort`、`price`、`averagePrice`、`priceShort`、`averagePriceShort`）。
- `packages/chartx2/src/lib/public/strategy-tester.ts`：新增 `StrategyTesterMessages`、`STRATEGY_TESTER_MESSAGES_BY_LOCALE`、`DEFAULT_STRATEGY_TESTER_MESSAGES` 与 `resolveStrategyTesterMessages(locale?, overrides?)`。
- `packages/chartx2/src/lib/public/order-book-ladder-surface.ts`：新增 `OrderBookLadderMessages`、`ORDER_BOOK_LADDER_MESSAGES_BY_LOCALE`、`resolveOrderBookLadderMessages`，`resolveOrderBookLadderModel(model, locale?)` 支持按语言生成 `1档/5档/多档` 或 `L1/L5/Full`。
- `packages/chartx2/src/lib/ui/StrategyTesterPanel.svelte`：新增 `locale` / `messages` props，全量替换硬编码英文 UI 文案，并将文字、边框与卡片底色统一接入 `var(--chartx-*)`。
- `packages/chartx2/src/lib/ui/OrderBookLadderSurface.svelte`：新增 `locale` / `messages` props，消除 `last` 与中文列头混排。
- `packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte`：新增 `locale` prop，读数条和悬浮 tooltip 改读 `visualMessages`。
- 单测更新：`strategy-tester-panel.test.ts`、`order-book-ladder-surface.test.ts`、`visual-theme.test.ts`。

## 关键知识

- **库层不拥有全局语言状态**：`chartx2` 作为被嵌入的图表/工作台 UI 库，只暴露无状态的 `locale` + `Partial<Messages>` 契约；语言持久化与切换按钮属于宿主应用（如 `alpha2`）。这样既支持 `zh-CN` / `en-US` 一键切换，也允许任何宿主通过 `messages` 注入第三种语言（如 `zh-TW` / `ja-JP`）而无需改库源码。
- **保持向后兼容的默认值**：`StrategyTesterPanel` 默认 `locale = "en-US"`，`OrderBookLadderSurface` 默认 `locale = "zh-CN"`，`PhaseOneMarketChartSurface` 未传 `locale` 时保留原默认文案，确保现有 `chartx2` 示例与视觉回归用例零破坏。

## 补充知识

1. **为什么 `packages/chartx2` 改动后必须跑 `pnpm build`**：宿主仓（如 `alpha2`）通过 `"@chartx2/library": "link:../chartx2/packages/chartx2"` 引用本包，其 `package.json` 的 `exports` 指向 `./dist/index.js` 与 `./dist/index.d.ts`。仅修改 `src/lib/` 而不执行 `svelte-package`（`pnpm test:unit` 会自动先跑 `pnpm build`），宿主仓看到的类型与运行时产物仍是旧版本。
2. **契约词表卫生检查**：`visual-theme.test.ts` 显式校验 `createChartxVisualProvider()` 序列化结果不得泄露 `host / adapter / fixture / shell` 等内部实现词，因此在设计公开多语言文案时也要避免在面向用户的默认文案中混入工程术语。

## 验证

- `pnpm test:unit`：
  - `@chartx2/library`：`svelte-package` 构建 + 169 个测试文件、**611/611** 用例全部通过；
  - `@chartx2/example-tauri-svelte`：4 个测试文件、**16/16** 用例全部通过。
- `pnpm -r check`：`packages/chartx2` 与 `examples/tauri-svelte` 均 **0 errors, 0 warnings**。
- `git diff --check`：无空白/格式问题。

## 未覆盖项

- 本次未对 `chartx2` 内其他尚未被 `alpha2` 嵌入的实验性面板（如 `ReplayPanel`、`ShareDialogShell`）做全量多语言改造。
- 本次未重新打包 `/Users/dev/workspace2/hc_apps/build/chartx2/*.tgz` 本地发版快照，按当前联调约定先由 `alpha2` 通过 `link:../chartx2/packages/chartx2` 集成验证。
