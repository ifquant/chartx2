# Commit 0423: 补全 Footprint 档位成交量签名哈希与逻辑轴外推唯一实现（N-18 / N-19）

## 背景

在前序提交 `0422` 之后，外部复审报告指出两处可进一步收敛的边界问题：

1. **N-18（残余缓存命中风险）**：`PhaseOneMarketChartSurface.svelte` 的 Footprint 装饰签名 `fpSig` 仅哈希了 `bar.time`、`bar.delta`、失衡计数和 `imbalance/isPoc` 标志。若一根正在形成的实盘 K 线在中间价位买卖平衡增长（`delta === 0` 且失衡标记、POC 位置未变，但各档 `bidVolume` / `askVolume` 与 `totalVolume` 已翻倍），签名会误判未变化，导致 Canvas 保留旧档位数字。
2. **N-19（逻辑轴外推重复实现）**：Canvas 侧 `internal/views/chart-drawing-geometry.ts` 与公开辅助 `public/market-chart-surface.ts` 各保留了一份几乎相同的“取最近 16 个正时间差中位数外推逻辑索引”算法，长期演进时存在漂移隐患。

## 主要目标

- 抽取纯函数 `computeFootprintDecorationSignature`，把 `bar.totalVolume`、`bar.pocPrice` 以及每档 `price` / `bidVolume` / `askVolume` / `imbalance` / `isPoc` 全部纳入 FNV-1a 哈希，彻底封死形成中 K 线 Footprint 漏刷新。
- 将时间轴二分查找与前向/后向外推收敛到 `resolveLogicalIndexFromSortedAxis` 单一实现，Canvas 与公开查询函数共享同一逻辑。

## 改动概览

- [`packages/chartx2/src/lib/internal/views/chart-pane-decoration-render.ts`](../../packages/chartx2/src/lib/internal/views/chart-pane-decoration-render.ts)：新增并导出 `computeFootprintDecorationSignature`。
- [`packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte`](../../packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)：改用 `computeFootprintDecorationSignature(footprintBars)` 计算 `fpSig`。
- [`packages/chartx2/src/lib/internal/views/chart-drawing-geometry.ts`](../../packages/chartx2/src/lib/internal/views/chart-drawing-geometry.ts)：抽取 `resolveLogicalIndexFromSortedAxis` 供 `resolveAxisLogicalIndexForTime` 复用。
- [`packages/chartx2/src/lib/public/market-chart-surface.ts`](../../packages/chartx2/src/lib/public/market-chart-surface.ts)：`resolveDrawingLogicalIndexForTime` 直接委托 `resolveLogicalIndexFromSortedAxis`，删除重复实现。
- [`packages/chartx2/tests/unit/volume-profile-and-footprint.test.ts`](../../packages/chartx2/tests/unit/volume-profile-and-footprint.test.ts) 与 [`packages/chartx2/tests/unit/market-chart-drawing-price-at-time.test.ts`](../../packages/chartx2/tests/unit/market-chart-drawing-price-at-time.test.ts)：新增平衡翻倍档位成交量签名失效单测与 Canvas/Public 逻辑索引逐点一致性单测。

## 关键知识

1. **Canvas 装饰签名必须覆盖所有直接参与绘制的数字字段**：Footprint 网格在宽缩放下直接绘制 `bidVolume × askVolume` 数字与 POC 框，哪怕净 Delta 为 0 且失衡标记不变，只要档位手数或价位变化，签名就必须随之变化。
2. **用回调访问器消除结构体数组与纯数字数组间的重复算法**：`resolveAxisLogicalIndexForTime` 接收 `readonly { time, index }[]`，而 `resolveDrawingLogicalIndexForTime` 接收 `readonly number[]`。通过 `(length, getTimeAt, getIndexAt)` 零分配访问器共享同一套逻辑，既避免复制代码，又不在热路径产生临时包装数组。

## 补充知识

1. **把 Svelte 组件里的签名函数抽成纯 TypeScript 辅助的价值**：原本写在 `.svelte` 内部的哈希逻辑难以直接做边界单元测试；抽离到 `chart-pane-decoration-render.ts` 后，可以在毫秒级 Vitest 单元测试中精确构造“Delta=0、标志位不变、档位手数翻倍”的对抗用例。
2. **monorepo 中先 `build` 再跑 `check` / 宿主集成**：`alpha2` 通过本地路径依赖消费 `@chartx2/library` 的 `dist/` 产物，修改 `chartx2` 源码后务必运行 `pnpm --filter @chartx2/library build` 同步产出再在宿主侧验证。

## 验证

- `pnpm --filter @chartx2/library build`：构建成功，生成最新 `dist/` 与类型声明。
- `pnpm -r check`：0 errors, 0 warnings。
- `pnpm --filter @chartx2/library test:unit`：Vitest 全量单测通过（含新增 N-18 / N-19 用例）。
- `git diff --check`：无空白或补丁格式错误。

## 未覆盖项

- 本次仅收口 `chartx2` 内部的 Footprint 签名与逻辑轴辅助去重；宿主 `alpha2` 侧的异步调度、O(n) 回测性能、TB 一致性门禁与工作台重构在 `alpha2` 仓库独立提交。
