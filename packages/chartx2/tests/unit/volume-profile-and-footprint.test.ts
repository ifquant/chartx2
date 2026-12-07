import { describe, expect, it, vi } from "vitest";
import { PriceRangeImpl, PriceScale } from "../../src/lib/internal/model";
import {
  computeFootprintDecorationSignature,
  computeVolumeProfileDecorationSignature,
  drawPrimaryFootprintBars,
  drawPrimaryVolumeProfile,
} from "../../src/lib/internal/views/chart-pane-decoration-render";
import type {
  PhaseOneMarketChartFootprintBar,
  PhaseOneMarketChartVolumeProfile,
} from "../../src/lib/index";

function createMockCanvasContext() {
  const calls: Array<{ op: string; args: unknown[] }> = [];
  const ctx = {
    save: vi.fn(() => calls.push({ op: "save", args: [] })),
    restore: vi.fn(() => calls.push({ op: "restore", args: [] })),
    beginPath: vi.fn(() => calls.push({ op: "beginPath", args: [] })),
    moveTo: vi.fn((x: number, y: number) => calls.push({ op: "moveTo", args: [x, y] })),
    lineTo: vi.fn((x: number, y: number) => calls.push({ op: "lineTo", args: [x, y] })),
    stroke: vi.fn(() => calls.push({ op: "stroke", args: [] })),
    setLineDash: vi.fn((d: number[]) => calls.push({ op: "setLineDash", args: [d] })),
    fillRect: vi.fn((x: number, y: number, w: number, h: number) =>
      calls.push({ op: "fillRect", args: [x, y, w, h] }),
    ),
    strokeRect: vi.fn((x: number, y: number, w: number, h: number) =>
      calls.push({ op: "strokeRect", args: [x, y, w, h] }),
    ),
    fillText: vi.fn((text: string, x: number, y: number) =>
      calls.push({ op: "fillText", args: [text, x, y] }),
    ),
    measureText: vi.fn((text: string) => ({ width: text.length * 6 })),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

describe("Slice F Volume Profile & Footprint Canvas Renderers", () => {
  it("renders Volume Profile bins, Value Area guides, POC line and provenance label cleanly", () => {
    const scale = new PriceScale();
    scale.setHeight(300);
    scale.setPriceRange(new PriceRangeImpl(3480, 3560));

    const profile: PhaseOneMarketChartVolumeProfile = {
      id: "vp-rb2510",
      side: "right",
      pocPrice: 3520,
      vahPrice: 3540,
      valPrice: 3500,
      totalVolume: 12_000,
      basisLabel: "K线近似",
      bins: [
        { priceLow: 3490, priceHigh: 3510, priceMid: 3500, buyVolume: 1800, sellVolume: 1200, totalVolume: 3000, inValueArea: true },
        { priceLow: 3510, priceHigh: 3530, priceMid: 3520, buyVolume: 3400, sellVolume: 2600, totalVolume: 6000, isPoc: true, inValueArea: true },
        { priceLow: 3530, priceHigh: 3550, priceMid: 3540, buyVolume: 1400, sellVolume: 1600, totalVolume: 3000, inValueArea: true },
      ],
    };

    const { ctx, calls } = createMockCanvasContext();
    drawPrimaryVolumeProfile(ctx, profile, 600, 300, scale, {
      positiveColor: "#ef5350",
      negativeColor: "#26a69a",
      accentColor: "#f59e0b",
      backgroundColor: "#0e1218",
      textColor: "#d1d5db",
    });

    const texts = calls.filter((c) => c.op === "fillText").map((c) => String(c.args[0]));
    expect(texts.some((t) => t.includes("POC"))).toBe(true);
    expect(texts.some((t) => t.includes("K线近似"))).toBe(true);
    expect(calls.filter((c) => c.op === "fillRect").length).toBeGreaterThanOrEqual(6);
    expect(calls.filter((c) => c.op === "stroke").length).toBeGreaterThanOrEqual(2);
  });

  it("renders Footprint clusters with adaptive zoom (Bid×Ask labels at wide zoom, compact micro-ticks zoomed out)", () => {
    const scale = new PriceScale();
    scale.setHeight(300);
    scale.setPriceRange(new PriceRangeImpl(3490, 3550));

    const bars: PhaseOneMarketChartFootprintBar[] = [
      {
        time: 1_700_000_000,
        totalVolume: 850,
        delta: 210,
        cumDelta: 210,
        pocPrice: 3520,
        buyImbalanceCount: 1,
        sellImbalanceCount: 0,
        levels: [
          { price: 3510, bidVolume: 120, askVolume: 80, delta: -40 },
          { price: 3520, bidVolume: 140, askVolume: 320, delta: 180, isPoc: true, imbalance: "buy" },
          { price: 3530, bidVolume: 60, askVolume: 130, delta: 70 },
        ],
      },
    ];

    // Wide zoom (barWidth = 44) draws numeric Bid×Ask labels + bottom Delta strip
    const wide = createMockCanvasContext();
    drawPrimaryFootprintBars(wide.ctx, bars, 600, 300, 44, scale, () => 240, {
      positiveColor: "#ef5350",
      negativeColor: "#26a69a",
      accentColor: "#f59e0b",
      backgroundColor: "#0e1218",
      textColor: "#e5e7eb",
    });
    const wideTexts = wide.calls.filter((c) => c.op === "fillText").map((c) => String(c.args[0]));
    expect(wideTexts.some((t) => t.includes("140×320"))).toBe(true);
    expect(wideTexts.some((t) => t.includes("+210"))).toBe(true);

    // Narrow zoom (barWidth = 4) skips crowded text labels and renders clean micro-indicators
    const narrow = createMockCanvasContext();
    drawPrimaryFootprintBars(narrow.ctx, bars, 600, 300, 4, scale, () => 240, {
      positiveColor: "#ef5350",
      negativeColor: "#26a69a",
      accentColor: "#f59e0b",
      backgroundColor: "#0e1218",
      textColor: "#e5e7eb",
    });
    expect(narrow.calls.filter((c) => c.op === "fillText").length).toBe(0);
    expect(narrow.calls.filter((c) => c.op === "fillRect").length).toBeGreaterThanOrEqual(1);
  });

  it("N-18: invalidates Footprint signature when forming-bar mid-range volumes grow with delta=0 and identical flags", () => {
    const initial: PhaseOneMarketChartFootprintBar[] = [
      {
        time: 1_700_000_300,
        totalVolume: 200,
        delta: 0,
        cumDelta: 0,
        pocPrice: 3520,
        buyImbalanceCount: 0,
        sellImbalanceCount: 0,
        levels: [
          { price: 3510, bidVolume: 25, askVolume: 25, delta: 0 },
          { price: 3520, bidVolume: 50, askVolume: 50, delta: 0, isPoc: true },
          { price: 3530, bidVolume: 25, askVolume: 25, delta: 0 },
        ],
      },
    ];
    const doubledBalanced: PhaseOneMarketChartFootprintBar[] = [
      {
        ...initial[0]!,
        totalVolume: 400,
        levels: [
          { price: 3510, bidVolume: 50, askVolume: 50, delta: 0 },
          { price: 3520, bidVolume: 100, askVolume: 100, delta: 0, isPoc: true },
          { price: 3530, bidVolume: 50, askVolume: 50, delta: 0 },
        ],
      },
    ];
    const sig1 = computeFootprintDecorationSignature(initial);
    const sig2 = computeFootprintDecorationSignature(doubledBalanced);
    expect(sig1).not.toBe("");
    expect(sig2).not.toBe(sig1);
  });

  it("N-18 (G2-P2-A): distinguishes sub-0.01 CFFEX Treasury price ticks and delta zero-crossings in Footprint signature", () => {
    const base: PhaseOneMarketChartFootprintBar[] = [
      {
        time: 1_700_000_360,
        totalVolume: 100,
        delta: -0.01,
        cumDelta: -0.01,
        pocPrice: 101.200,
        buyImbalanceCount: 0,
        sellImbalanceCount: 0,
        levels: [
          { price: 101.200, bidVolume: 50.005, askVolume: 49.995, delta: -0.01, isPoc: true },
        ],
      },
    ];
    const shiftedHalfCent: PhaseOneMarketChartFootprintBar[] = [
      {
        ...base[0]!,
        pocPrice: 101.205,
        levels: [
          { price: 101.205, bidVolume: 50.005, askVolume: 49.995, delta: -0.01, isPoc: true },
        ],
      },
    ];
    const shiftedTwoMills: PhaseOneMarketChartFootprintBar[] = [
      {
        ...base[0]!,
        pocPrice: 101.202,
        levels: [
          { price: 101.202, bidVolume: 50.005, askVolume: 49.995, delta: -0.01, isPoc: true },
        ],
      },
    ];
    const flippedDeltaSign: PhaseOneMarketChartFootprintBar[] = [
      {
        ...base[0]!,
        delta: 0.01,
        cumDelta: 0.01,
        levels: [
          { price: 101.200, bidVolume: 49.995, askVolume: 50.005, delta: 0.01, isPoc: true },
        ],
      },
    ];

    const sigBase = computeFootprintDecorationSignature(base);
    expect(computeFootprintDecorationSignature(shiftedHalfCent)).not.toBe(sigBase);
    expect(computeFootprintDecorationSignature(shiftedTwoMills)).not.toBe(sigBase);
    expect(computeFootprintDecorationSignature(flippedDeltaSign)).not.toBe(sigBase);
  });

  it("N-18 (G2-P2-B): invalidates Volume Profile signature on bin price bounds, maxWidthRatio, and color changes", () => {
    const base: PhaseOneMarketChartVolumeProfile = {
      id: "vp-1",
      side: "right",
      maxWidthRatio: 0.22,
      pocPrice: 3520,
      vahPrice: 3540,
      valPrice: 3500,
      totalVolume: 1000,
      buyColor: "#22c55e",
      sellColor: "#ef4444",
      pocColor: "#f59e0b",
      valueAreaColor: "#3b82f6",
      basisLabel: "K线近似",
      bins: [
        { priceLow: 3500, priceHigh: 3520, priceMid: 3510, buyVolume: 300, sellVolume: 200, totalVolume: 500, inValueArea: true },
        { priceLow: 3520, priceHigh: 3540, priceMid: 3530, buyVolume: 250, sellVolume: 250, totalVolume: 500, isPoc: true, inValueArea: true },
      ],
    };
    const shiftedBinBounds: PhaseOneMarketChartVolumeProfile = {
      ...base,
      bins: [
        { ...base.bins[0]!, priceLow: 3500, priceHigh: 3515, priceMid: 3507.5 },
        { ...base.bins[1]!, priceLow: 3515, priceHigh: 3540, priceMid: 3527.5 },
      ],
    };
    const changedColors: PhaseOneMarketChartVolumeProfile = {
      ...base,
      pocColor: "#eab308",
    };
    const changedWidth: PhaseOneMarketChartVolumeProfile = {
      ...base,
      maxWidthRatio: 0.35,
    };

    const sigBase = computeVolumeProfileDecorationSignature(base);
    expect(sigBase).not.toBe("");
    expect(computeVolumeProfileDecorationSignature(null)).toBe("");
    expect(computeVolumeProfileDecorationSignature(shiftedBinBounds)).not.toBe(sigBase);
    expect(computeVolumeProfileDecorationSignature(changedColors)).not.toBe(sigBase);
    expect(computeVolumeProfileDecorationSignature(changedWidth)).not.toBe(sigBase);
  });
});
