import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CHART_TYPE_OPTIONS,
  DEFAULT_CHART_TYPE_OPTIONS,
  buildStrategyTesterMonthlyReturnRows,
  buildStrategyTesterPanelModel,
  buildStrategyTesterSideBreakdown,
  formatChartDrawingKindLabel,
  getChartTypeOption,
  isPriceDrivenChartType,
  snapPriceToBarOhlc,
} from "../../dist/core.js";

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

describe("chart-type-catalog and OHLC magnet snapping via dist/core.js (C3)", () => {
  it("exposes all 19 grouped chart types and identifies price-driven types", () => {
    expect(CHART_TYPE_OPTIONS).toHaveLength(19);
    expect(CHART_TYPE_OPTIONS.filter((o) => o.group === "time")).toHaveLength(7);
    expect(CHART_TYPE_OPTIONS.filter((o) => o.group === "line")).toHaveLength(7);
    expect(CHART_TYPE_OPTIONS.filter((o) => o.group === "price-driven")).toHaveLength(5);
    expect(DEFAULT_CHART_TYPE_OPTIONS.lineBreakCount).toBe(3);

    expect(isPriceDrivenChartType("renko")).toBe(true);
    expect(isPriceDrivenChartType("range")).toBe(true);
    expect(isPriceDrivenChartType("kagi")).toBe(true);
    expect(isPriceDrivenChartType("line-break")).toBe(true);
    expect(isPriceDrivenChartType("point-figure")).toBe(true);
    expect(isPriceDrivenChartType("candlestick")).toBe(false);
    expect(isPriceDrivenChartType("heikin-ashi")).toBe(false);

    expect(getChartTypeOption("heikin-ashi").labelEn).toBe("Heikin Ashi");
    expect(formatChartDrawingKindLabel("fib-retracement", "zh-CN")).toBe("斐波");
    expect(formatChartDrawingKindLabel("fib-retracement", "en-US")).toBe("Fib");
  });

  it("snaps prices in weak/strong magnet modes for both time (s) and timestamp_ms bars", () => {
    const barsMs = [
      { timestamp_ms: 1_700_000_000_000, open: 3500, high: 3520, low: 3490, close: 3510 },
      { timestamp_ms: 1_700_000_060_000, open: 3510, high: 3540, low: 3505, close: 3535 },
    ];
    // Weak magnet within tolerance snaps to closest OHLC (high=3540)
    expect(snapPriceToBarOhlc(barsMs, 1_700_000_060, 3538, "weak", 1)).toBe(3540);
    // Weak magnet far away leaves raw price untouched
    expect(snapPriceToBarOhlc(barsMs, 1_700_000_060, 3600, "weak", 1)).toBe(3600);
    // Strong magnet always snaps to closest OHLC
    expect(snapPriceToBarOhlc(barsMs, 1_700_000_060, 3600, "strong", 1)).toBe(3540);
    // Invert toggle turns off -> weak and strong -> off
    expect(snapPriceToBarOhlc(barsMs, 1_700_000_060, 3538, "off", 1, true)).toBe(3540);
    expect(snapPriceToBarOhlc(barsMs, 1_700_000_060, 3538, "strong", 1, true)).toBe(3538);

    const barsSec = [{ time: 1_700_000_060, open: 100, high: 105, low: 98, close: 102 }];
    expect(snapPriceToBarOhlc(barsSec, 1_700_000_060, 98.5, "weak", 0.5)).toBe(98);
    expect(snapPriceToBarOhlc(barsSec, null, 98.5, "strong", 0.5)).toBe(98.5);
  });

  it("packages ChartReplayBar, ChartTypePicker, and ChartObjectTree in dist with theme vars and testid hooks", () => {
    const barrel = readFileSync(path.join(pkgRoot, "dist/public/host-shell-components.js"), "utf8");
    expect(barrel).toContain("ChartReplayBar");
    expect(barrel).toContain("ChartTypePicker");
    expect(barrel).toContain("ChartObjectTree");

    for (const rel of [
      "dist/ui/ChartReplayBar.svelte",
      "dist/ui/ChartTypePicker.svelte",
      "dist/ui/ChartObjectTree.svelte",
    ]) {
      expect(existsSync(path.join(pkgRoot, rel))).toBe(true);
    }

    const replaySrc = readFileSync(path.join(pkgRoot, "dist/ui/ChartReplayBar.svelte"), "utf8");
    expect(replaySrc).toContain("data-testid=\"{testIdPrefix}-bar\"");
    expect(replaySrc).toContain("var(--chartx-focus");

    const pickerSrc = readFileSync(path.join(pkgRoot, "dist/ui/ChartTypePicker.svelte"), "utf8");
    expect(pickerSrc).toContain("data-testid=\"{testIdPrefix}-menu\"");
    expect(pickerSrc).toContain("data-testid=\"{testIdPrefix}-settings-btn\"");

    const treeSrc = readFileSync(path.join(pkgRoot, "dist/ui/ChartObjectTree.svelte"), "utf8");
    expect(treeSrc).toContain("data-drawing-locked=");
    expect(treeSrc).toContain("@render extraSections()");
  });
});

describe("data-driven StrategyTester builder via dist/core.js (C4)", () => {
  it("compounds monthly returns per year and preserves missing months as null", () => {
    const monthly = buildStrategyTesterMonthlyReturnRows([
      { year: 2026, month: 1, returnPct: 10 },
      { year: 2026, month: 2, returnPct: -5 },
    ]);
    expect(monthly).toHaveLength(1);
    expect(monthly[0]!.year).toBe(2026);
    expect(monthly[0]!.months).toHaveLength(12);
    expect(monthly[0]!.months[2]!.returnPct).toBeNull();
    expect(monthly[0]!.months[2]!.label).toBe("--");
    // (1.10 * 0.95 - 1) * 100 = 4.5%
    expect(monthly[0]!.yearReturnPct).toBeCloseTo(4.5, 2);
    expect(monthly[0]!.yearLabel).toBe("+4.5%");
  });

  it("formats Long/Short side breakdown in both en-US and zh-CN locales", () => {
    const breakdownEn = buildStrategyTesterSideBreakdown(
      {
        all: { tradeCount: 4, winRate: 0.5, netPnl: 1200, profitFactor: 1.5, avgMae: -300, avgMfe: 650 },
        long: { tradeCount: 2, winRate: 0.5, netPnl: 800, profitFactor: 1.8, avgMae: -250, avgMfe: 700 },
        short: { tradeCount: 2, winRate: 0.5, netPnl: 400, profitFactor: 1.2, avgMae: -350, avgMfe: 600 },
      },
      { locale: "en-US", currencySymbol: "¥" },
    );
    expect(breakdownEn).toHaveLength(5);
    expect(breakdownEn[0]!.label).toBe("Net PnL");
    expect(breakdownEn[0]!.allValue).toBe("+¥1,200");

    const breakdownZh = buildStrategyTesterSideBreakdown(
      {
        all: { tradeCount: 4, winRate: 0.5, netPnl: -500, profitFactor: 0.8 },
        long: { tradeCount: 2, winRate: 0.5, netPnl: -200, profitFactor: 0.9 },
        short: { tradeCount: 2, winRate: 0.5, netPnl: -300, profitFactor: 0.7 },
      },
      { locale: "zh-CN", currencySymbol: "¥" },
    );
    expect(breakdownZh).toHaveLength(4);
    expect(breakdownZh[0]!.label).toBe("净盈亏");
    expect(breakdownZh[0]!.allValue).toBe("-¥500");
  });

  it("builds complete localized StrategyTesterPanelModel from numeric arrays", () => {
    const model = buildStrategyTesterPanelModel({
      title: "rb2505 · Dual EMA",
      symbol: "rb2505",
      sourceChartId: "ta-chart-rb2505",
      locale: "zh-CN",
      currencySymbol: "¥",
      summaryMetrics: [
        { id: "ret", label: "总收益", valueLabel: "+4.5%", tone: "positive" },
      ],
      equityPoints: [
        { timestampMs: 1_700_000_000_000, equity: 500_000, drawdown: 0 },
        { timestampMs: 1_700_000_600_000, equity: 502_500, drawdown: 0.012 },
      ],
      trades: [
        {
          id: "tr-1",
          side: "long",
          action: "open",
          entryTimeMs: 1_700_000_000_000,
          entryPrice: 3500,
          quantity: 2,
          commission: 10,
          realizedPnl: null,
        },
        {
          id: "tr-2",
          side: "short",
          action: "close",
          entryTimeMs: 1_700_000_600_000,
          entryPrice: 3525,
          quantity: 2,
          commission: 10,
          realizedPnl: 480,
          maeAmount: -120,
          mfeAmount: 620,
          maePct: -0.34,
          mfePct: 1.77,
        },
      ],
      sideStats: {
        all: { tradeCount: 1, winRate: 1, netPnl: 480, profitFactor: 99.99, avgMae: -120, avgMfe: 620 },
        long: { tradeCount: 1, winRate: 1, netPnl: 480, profitFactor: 99.99, avgMae: -120, avgMfe: 620 },
        short: { tradeCount: 0, winRate: 0, netPnl: 0, profitFactor: 0, avgMae: 0, avgMfe: 0 },
      },
      monthlyReturns: [{ year: 2026, month: 1, returnPct: 4.5 }],
    });

    expect(model.tabs.map((t) => t.id)).toEqual(["overview", "trades", "ratios"]);
    expect(model.trades[0]!.pnlLabel).toBe("--");
    expect(model.trades[1]!.pnlLabel).toBe("+480");
    expect(model.trades[1]!.maeLabel).toBe("-120");
    expect(model.trades[1]!.mfeLabel).toBe("+620");
    expect(model.tradeDetails?.[1]?.locateIntent?.entryTime).toBe(1_700_000_600);
    expect(model.tradeDetails?.[1]?.locateIntent?.sourceChartId).toBe("ta-chart-rb2505");
    expect(model.tradeDetails?.[1]?.fields.some((f) => f.id === "mae")).toBe(true);
    expect(model.equityCurve[1]!.tradeId).toBe("tr-2");
    expect(model.monthlyReturns?.[0]?.yearLabel).toBe("+4.5%");
  });
});
