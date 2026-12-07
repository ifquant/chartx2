# Commit 0424: 升级 Footprint 与 Volume Profile 装饰签名为 IEEE-754 浮点位哈希（N-18 彻底收口）

## 背景

独立对抗复审在 `0423` 之后又发现两处剩余的 Canvas 装饰缓存碰撞（`G2-P2-A` / `G2-P2-B`）：

1. **Footprint 子分位价格与零交叉 Delta 碰撞（G2-P2-A）**：`computeFootprintDecorationSignature` 此前对 `price` / `pocPrice` 使用 `Math.round(price * 100)`、对 `delta` / `bidVolume` / `askVolume` 使用 `Math.round(v * 10)`。中金所国债期货最小变动价位低至 `0.005`（T/TF）与 `0.002`（TS），乘以 `100` 后再四舍五入会发生档位碰撞；此外当 `delta` 在 `-0.01` 与 `+0.01` 间跨零变号（触发文字/色条颜色红绿反转）时，`Math.round(delta * 10)` 均落为 `0`，导致 Canvas 漏刷新。
2. **Volume Profile 签名缺失分箱边界与颜色配置（G2-P2-B）**：`PhaseOneMarketChartSurface.svelte` 中内联的 `vpSig` 仅哈希了 `buyVolume`/`sellVolume`/`isPoc`/`inValueArea`，遗漏了分箱价格上下边界（`priceLow`/`priceHigh`/`priceMid`）、`totalVolume`、`maxWidthRatio` 以及 `buyColor`/`sellColor`/`pocColor`/`valueAreaColor`/`label`，导致价格刻度微调或主题配色切换时无法触发 Canvas 重绘。

## 主要目标

- 使用零分配复用 `ArrayBuffer(8)`（`Float64Array` + `Uint32Array` 双视图）的 `fnvMixF64` 对全部浮点字段执行精确 IEEE-754 位级 FNV-1a 哈希，覆盖子分位价格与正负号变化。
- 抽取并导出纯函数 `computeVolumeProfileDecorationSignature`，把 Volume Profile 的全部视觉元数据、配色字段与逐箱边界/成交量/标志位纳入签名，并由 `PhaseOneMarketChartSurface.svelte` 统一调用。
- 补齐国债 `0.005`/`0.002` 价格变动、`-0.01 -> +0.01` 零交叉以及 VP 分箱边界/宽度/颜色变更的 Vitest 单元测试。

## 改动概览

- [`packages/chartx2/src/lib/internal/views/chart-pane-decoration-render.ts`](../../packages/chartx2/src/lib/internal/views/chart-pane-decoration-render.ts)：新增模块级零分配 `fnvMixF64`、导出 `computeVolumeProfileDecorationSignature`，并升级 `computeFootprintDecorationSignature` 使用 IEEE-754 位哈希覆盖 `time`/`totalVolume`/`delta`/`cumDelta`/`pocPrice` 及每档 `price`/`bidVolume`/`askVolume`/`delta`/`imbalance`/`isPoc`。
- [`packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte`](../../packages/chartx2/src/lib/ui/PhaseOneMarketChartSurface.svelte)：删除内联 `vpChecksum` 拼接，改为调用 `computeVolumeProfileDecorationSignature(volumeProfile)`。
- [`packages/chartx2/tests/unit/volume-profile-and-footprint.test.ts`](../../packages/chartx2/tests/unit/volume-profile-and-footprint.test.ts)：新增 `G2-P2-A`（国债 `0.005`/`0.002` 与 delta 跨零）与 `G2-P2-B`（VP 分箱边界、宽度比与配色变更）两条回归单测。

## 关键知识

1. **用 `Float64Array` + `Uint32Array` 双视图做无量化损耗的 JS 数值哈希**：JavaScript 没有内置 `f64::to_bits()`，但将单个模块级 `ArrayBuffer(8)` 同时映射到 `Float64Array` 与 `Uint32Array` 后，写入数字并读取两个 32 位整数字即可实现零堆分配、全 64 位精度（含符号位）的 FNV-1a 混洗，同时将 `-0` 归一化为 `+0` 防止负零抖动。
2. **所有影响 Canvas 绘制的字段都必须进入缓存失效签名**：只要字段会决定矩形位置（`priceLow`/`priceHigh`/`maxWidthRatio`）、文本/颜色（`delta` 正负号、`pocColor`/`buyColor`/`sellColor`/`valueAreaColor`）或数值标签，缺失任何一项都会在相同结构下出现“脏帧残留”。

## 补充知识

1. **中国金融期货交易所（CFFEX）国债期货最小跳动价位**：二年期国债（TS）为 `0.002` 元、五年/十年期（TF/T）为 `0.005` 元、三十年期（TL）为 `0.01` 元。凡是涉及价格量化、哈希或字符串截断（如 `.toFixed(2)`）的通用期货图表逻辑，都必须考虑小于 `0.01` 的跳动精度。
2. **宿主联调与产物同步**：修改 `@chartx2/library` 后需执行 `pnpm --filter @chartx2/library build` 刷新 `dist/` 与类型声明，确保 `alpha2` 通过本地路径依赖立刻消费到最新修复。

## 验证

- `pnpm --filter @chartx2/library build`：构建成功，刷新 `dist/` 与类型声明。
- `pnpm -r check`：`packages/chartx2` 与 `examples/tauri-svelte` 均 0 errors, 0 warnings。
- `pnpm --filter @chartx2/library test:unit`：全量单测通过（含新增 2 条 `N-18` G2-P2-A/B 单测）。
- `git diff --check`：无空白或补丁格式错误。

## 未覆盖项

- 本次仅收口 `chartx2` 侧 Canvas 装饰签名精确度；宿主 `alpha2` 的 Rust 聚合/风控/审计收据与前端状态机修复将在 `alpha2` 仓库分切片提交。
