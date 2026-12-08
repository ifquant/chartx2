# 0428：规避 esrap 2.2.10 在 Svelte 5 编译中丢弃 `&& (a || b)` 括号的缺陷

## 背景

在将 `alpha2` 接入 `@chartx2/library` C1–C4 并运行全量 Playwright Chromium 冒烟测试时，所有页面在初始化挂载空 `bars = []` 时抛出：

```text
TypeError: Cannot use 'in' operator to search for 'timestamp_ms' in undefined
```

逐层排查最终定位到 Svelte 5.56.1 ESM 编译器依赖的 `esrap@2.2.10` 的 `needs_parens()` 缺陷：当 `LogicalExpression`（`||`）嵌套在另一个 `LogicalExpression`（`&&`）内时，`esrap@2.2.10` 会直接丢弃括号，把 `a && (b || c)` 打印为语义完全错误的 `a && b || c`。

## 主要目标

- 消除 `MarketChart.svelte`、`OrderBookLadderSurface.svelte` 与 `StrategyTesterPanel.svelte` 中所有混合 `&&` 与 `||` 的复合逻辑表达式，改写为独立布尔常量或嵌套 `if`。
- 在单元测试中新增静态契约回归测试，防止后续在 `chartx2` UI 组件中重新引入同类 `&& (... || ...)` 触发点。

## 改动概览

- [MarketChart.svelte](../../packages/chartx2/src/lib/ui/MarketChart.svelte)：将 `unit === "s" && !deriveVol && (next.length === 0 || !("timestamp_ms" in next[0]!))` 改为嵌套 `if`，并将 `isValidTailLen = isSameLen || isAppendOne` 抽出为独立局部变量。
- [OrderBookLadderSurface.svelte](../../packages/chartx2/src/lib/ui/OrderBookLadderSurface.svelte)：`onkeydown` 先早退 `if (!onSelectPrice) return;`，再判断 `Enter` / 空格键。
- [StrategyTesterPanel.svelte](../../packages/chartx2/src/lib/ui/StrategyTesterPanel.svelte)：将 `showAnalytics` 拆分为 `isAnalyticsTab`、`hasAnalyticsData` 两个 `$derived` 再合取。
- [core-and-surface-contracts.test.ts](../../packages/chartx2/tests/unit/core-and-surface-contracts.test.ts)：补充回归检查，禁止上述组件出现 `&& (... || ...)`。

## 关键知识

- **为什么仅依赖 Vitest 无法捕获此问题**：`chartx2` 的包内 Vitest 运行在 Node 环境，没有使用宿主 `alpha2` 的 `svelte@5.56.1` + `esrap@2.2.10` 生产打包链路；而宿主端 Playwright Chromium 冒烟直接执行生产打包产物，第一时间拦截了该 miscompilation。
- **防御性编码准则**：在对外发布的 Svelte 5 组件源码（`dist/ui/*.svelte`）中，避免把 `||` 与 `&&` 混写在同一表达式里，改为具名布尔变量或早退分支，既更易读，也免疫 `esrap` 括号打印缺陷。

## 补充知识

1. **排查生产构建异常的高效路径**：先从 Playwright `trace.zip` 提取 `pageError` 堆栈与精确行列偏移，再直接读取 `build/_app/immutable/chunks/` 对应偏移字符并回溯到未压缩 `.svelte-kit/output/server/chunks/`，通常可在 2 分钟内锁定根因，而不是靠猜测改代码。

## 验证

- 运行 `pnpm release:local:check`（全量 `svelte-check`、178 文件 / 660 单测、`release:local:failure-test` 与打包消费方验证全部通过）。
- 运行 `git diff --check` 无空白格式问题。

## 未覆盖项

- `esrap@2.2.10` 上游库本身不在本仓库修改范围内，待上游修复并升级宿主 `svelte`/`esrap` 依赖。
