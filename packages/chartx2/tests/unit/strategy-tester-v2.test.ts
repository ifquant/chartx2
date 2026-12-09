import { describe, expect, it } from "vitest";
import { buildStrategyTesterPanelModel } from "../../src/lib/public/strategy-tester";
import { buildExcursionPnlDistribution } from "../../src/lib/internal/performance/views/excursion-distribution-canvas";

describe("StrategyTesterPanel 2.0 contract & excursion distribution (V1b)", () => {
  it("preserves integer timeSec, grossValue, benchmarkValue, rollLabel, excursions, and topDrawdowns", () => {
    const model = buildStrategyTesterPanelModel({
      title: "rb9999 · CTA Trend",
      symbol: "rb9999",
      sourceChartId: "cta-chart-rb9999",
      locale: "zh-CN",
      currencySymbol: "¥",
      includeExcursionsTab: true,
      summaryMetrics: [
        { id: "ret", label: "总收益", valueLabel: "+12.4%", tone: "positive" },
      ],
      equityPoints: [
        {
          timestampMs: 1_710_000_000_000,
          equity: 500_000,
          grossValue: 500_000,
          benchmarkValue: 500_000,
          drawdown: 0,
        },
        {
          timestampMs: 1_710_003_600_000,
          equity: 512_000,
          grossValue: 513_200,
          benchmarkValue: 505_000,
          rollLabel: "2505→2510",
          drawdown: 0,
        },
        {
          timestampMs: 1_710_007_200_000,
          equity: 504_000,
          grossValue: 505_800,
          benchmarkValue: 501_000,
          drawdown: 0.0156,
        },
      ],
      trades: [
        {
          id: "ep-1",
          side: "long",
          action: "roundtrip",
          entryTimeMs: 1_710_000_000_000,
          exitTimeMs: 1_710_003_600_000,
          entryPrice: 3500,
          exitPrice: 3560,
          quantity: 2,
          commission: 24,
          realizedPnl: 1176,
          maeAmount: -180,
          mfeAmount: 1420,
          maePct: -0.04,
          mfePct: 0.28,
        },
        {
          id: "ep-2",
          side: "short",
          action: "roundtrip",
          entryTimeMs: 1_710_003_600_000,
          exitTimeMs: 1_710_007_200_000,
          entryPrice: 3560,
          exitPrice: 3600,
          quantity: 2,
          commission: 24,
          realizedPnl: -824,
          maeAmount: -960,
          mfeAmount: 110,
        },
        {
          id: "ep-open",
          side: "long",
          action: "open",
          entryTimeMs: 1_710_007_200_000,
          entryPrice: 3600,
          quantity: 1,
          realizedPnl: 50,
          maeAmount: -40,
          mfeAmount: 90,
        },
      ],
      topDrawdowns: [
        {
          rank: 1,
          peakTimeMs: 1_710_003_600_000,
          troughTimeMs: 1_710_007_200_000,
          recoveryTimeMs: null,
          peakEquity: 512_000,
          troughEquity: 504_000,
          maxDrawdownPct: 1.56,
          peakToTroughBars: 1,
          recoveryBars: null,
        },
      ],
      comparisonCurves: [
        {
          id: "run-prev",
          label: "Run #1 (Fast 8)",
          points: [
            { timeSec: 1_710_000_000, value: 500_000 },
            { timeSec: 1_710_007_200, value: 508_000 },
          ],
        },
      ],
    });

    expect(model.tabs.map((t) => t.id)).toEqual(["overview", "trades", "excursions"]);
    expect(model.equityCurve[0]!.timeSec).toBe(1_710_000_000);
    expect(model.equityCurve[1]!.grossValue).toBe(513_200);
    expect(model.equityCurve[1]!.benchmarkValue).toBe(505_000);
    expect(model.equityCurve[1]!.rollLabel).toBe("2505→2510");

    // Open-at-end episode ("open") is excluded from closed-trade excursion scatter!
    expect(model.excursionPoints).toHaveLength(2);
    expect(model.excursionPoints![0]!.tradeId).toBe("ep-1");
    expect(model.excursionPoints![0]!.locateIntent?.entryTime).toBe(1_710_000_000);

    expect(model.topDrawdowns).toHaveLength(1);
    expect(model.topDrawdowns![0]!.depthLabel).toBe("-1.56%");
    expect(model.topDrawdowns![0]!.locateIntent?.entryTime).toBe(1_710_003_600);
    expect(model.topDrawdowns![0]!.locateIntent?.exitTime).toBe(1_710_007_200);

    expect(model.comparisonCurves).toHaveLength(1);
  });

  it("bins excursion P&L distribution conserving trade counts and mean/median", () => {
    const dist = buildExcursionPnlDistribution([
      { tradeId: "1", side: "long", pnl: -600, maeAmount: -700, mfeAmount: 50 },
      { tradeId: "2", side: "short", pnl: -200, maeAmount: -320, mfeAmount: 90 },
      { tradeId: "3", side: "long", pnl: 400, maeAmount: -120, mfeAmount: 520 },
      { tradeId: "4", side: "long", pnl: 1200, maeAmount: -80, mfeAmount: 1500 },
    ]);

    expect(dist.bins.reduce((sum, b) => sum + b.count, 0)).toBe(4);
    expect(dist.mean).toBeCloseTo(200, 6);
    expect(dist.median).toBeCloseTo(100, 6);
    expect(dist.min).toBe(-600);
    expect(dist.max).toBe(1200);
  });
});
