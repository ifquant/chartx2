# 0433 — 亚秒级 `(timestampMs, eventSeq)` 复合事件身份、`SteppedStopSeries` 与 `DualRunDiffOverlay` 公共契约

## 背景

中国期货高频（500ms 快照）策略诊断场景中，同一整数秒甚至同一毫秒内经常出现多笔行情帧或多次成交/撤单事件。原有 `strategy-tester.ts` 将时间戳向下取整到秒（`Math.floor(timestampMs / 1_000)`），会导致亚秒级多事件碰撞覆盖、无法精准选中单笔成交，也缺乏标准化的动态阶梯止损轨线和双版本 / Live-vs-Sim 三点执行滑点叠图契约。

## 主要目标

1. 在 `@chartx2/library`（及纯 TS 子入口 `@chartx2/library/core`）冻结亚秒级复合事件身份 `SubSecondEventKey { timestampMs, eventSeq }` 与可逆严格递增轴映射器 `SubSecondTimelineMapper`，并支持主图与 500ms 微结构副图毫秒级十字光标同步（`resolveSubSecondCrosshairSnapshot`）。
2. 在 `TradeLocationIntent` 与 `StrategyTesterPanelModel` 中向后兼容地保留 `timestampMs`、`eventSeq`、`entryEventKey` 与 `exitEventKey`，彻底消除同秒/同毫秒成交键冲突。
3. 导出公共叠图契约 `SteppedStopSeries`（复用 `MarketChart` 原生 `"stepline"` 渲染器 + 收紧阶梯标记）与 `DualRunDiffOverlay`（`A-only / B-only / Slippage Δ` 与 `Decision -> Arrival -> Fill` 三点连线及统计摘要）。

## 改动概览

- `packages/chartx2/src/lib/public/subsecond-diagnostics.ts`（新增）：实现 `SubSecondEventKey`、`createSubSecondTimelineMapper`、`resolveSubSecondCrosshairSnapshot`、`SteppedStopSeries`、`buildSteppedStopOverlayArtifacts`、`DualRunDiffOverlay` 与 `buildDualRunDiffOverlayArtifacts`。
- `packages/chartx2/src/lib/internal/performance/model/types.ts`：在 `TradeLocationIntent` 增加可选 `entryEventKey` / `exitEventKey`。
- `packages/chartx2/src/lib/public/strategy-tester.ts`：在 `StrategyTesterEquityPoint` 与输入 DTO 中保留可选 `timestampMs`、`eventSeq`、`entryEventSeq`、`exitEventSeq`，使用复合键消除同毫秒成交映射覆盖。
- `packages/chartx2/src/lib/public/index.ts` & `packages/chartx2/src/lib/core.ts`：对外导出 `subsecond-diagnostics` 公共契约。
- `packages/chartx2/tests/unit/subsecond-diagnostics.test.ts`（新增）：覆盖同秒/同毫秒多事件无碰撞映射、毫秒十字光标同步、阶梯止损轨线与双版本三点执行 Diff 叠图单测。

## 关键知识

### 1. 如何不破坏 `MarketChart` 严格递增数值时间轴又能展示 500ms / 同毫秒多事件？

`MarketChart` 底层时间轴要求每个数据点拥有严格单调递增的数值 `time`。`createSubSecondTimelineMapper` 将任意排序后的复合键 `(timestampMs, eventSeq)` 双射到连续递增的 `axisSlot`，并通过 `formatAxisTime(axisSlot)` 与 `keyForAxisTime(axisSlot)` 在渲染标签和十字光标回调时无损还原为毫秒级时间与序号（例如 `10:00:00.500 #3`）。这样无需分叉图表引擎即可支持任意亚秒级高频事件。

## 补充知识

1. **双入口导出边界（`.` 与 `./core`）**：将纯 TypeScript 模型、映射器和叠图编译器同时从 `public/index.ts` 和 `core.ts` 导出，既能让 Svelte 前端组件通过 `@chartx2/library` 一站式消费，也能让无 Svelte bundler 的 Node 单元测试与工作器通过 `@chartx2/library/core` 直接测试和复用。

## 验证

- `pnpm release:local:check`（在 `/Users/dev/workspace2/hc_apps/chartx2` 执行）：运行 `pnpm check`、完整 Vitest 单测套件以及本地 `.tgz` 消费打包验证。
- `git diff --check`：无空白和补丁格式问题。

## 未覆盖项

- `alpha2` 宿主侧 `TickViewer` 高频诊断工作台（问题日目录、双版本 & Live-vs-Sim Diff 对比、Gate A–C 与实验墓碑检索）将在 `alpha2` 仓库的 Slice H4b 中集成。
