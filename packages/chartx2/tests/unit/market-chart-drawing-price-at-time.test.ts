import { describe, expect, it } from "vitest";
import { resolveAxisLogicalIndexForTime } from "../../src/lib/internal/views/chart-drawing-geometry";
import {
  evaluateMarketChartDrawingPriceAtTime,
  resolveDrawingLogicalIndexForTime,
  type PhaseOneMarketChartDrawing,
} from "../../src/lib/index";

describe("evaluateMarketChartDrawingPriceAtTime (logical-index Canvas parity)", () => {
  it("evaluates rays across overnight session gaps in logical bar-index space without wall-clock distortion", () => {
    // 5-minute bars: 0..4 before market close, then an 18-hour overnight gap (+64,800s) before bar 5!
    const day1Start = 1_700_000_000;
    const axisTimesSec = [
      day1Start,
      day1Start + 300,
      day1Start + 600,
      day1Start + 900,
      day1Start + 1200,
      day1Start + 1200 + 64_800, // bar 5 after overnight gap
      day1Start + 1200 + 65_100, // bar 6
    ];

    // Ray rising +1 price unit per logical bar: (bar 0, 3500) -> (bar 4, 3504)
    const ray: PhaseOneMarketChartDrawing = {
      id: "ray-gap",
      kind: "ray",
      startTime: axisTimesSec[0]!,
      startPrice: 3500,
      endTime: axisTimesSec[4]!,
      endPrice: 3504,
    };

    // Visually on bar 6 (index 6), the ray is at 3506.0 (NOT ~3720 from wall-clock seconds!).
    const priceAtBar6 = evaluateMarketChartDrawingPriceAtTime(ray, axisTimesSec, axisTimesSec[6]!);
    expect(priceAtBar6).not.toBeNull();
    expect(priceAtBar6!).toBeCloseTo(3506, 6);

    // Behind start anchor of ray returns null
    expect(evaluateMarketChartDrawingPriceAtTime(ray, axisTimesSec, axisTimesSec[0]! - 600)).toBeNull();
  });

  it("enforces strict segment bounds for trend-line while allowing both directions for extended-line", () => {
    const axisTimesSec = [1000, 1300, 1600, 1900, 2200, 2500];
    const segment: PhaseOneMarketChartDrawing = {
      id: "seg-1",
      kind: "trend-line",
      startTime: 1300,
      startPrice: 3500,
      endTime: 1900,
      endPrice: 3520,
    };
    const extended: PhaseOneMarketChartDrawing = {
      ...segment,
      id: "ext-1",
      kind: "extended-line",
    };

    // Midpoint (index 2, t=1600) -> 3510
    expect(evaluateMarketChartDrawingPriceAtTime(segment, axisTimesSec, 1600)).toBeCloseTo(3510, 6);
    // Past end anchor (t=2500) -> null for bounded trend-line, 3540 for extended-line
    expect(evaluateMarketChartDrawingPriceAtTime(segment, axisTimesSec, 2500)).toBeNull();
    expect(evaluateMarketChartDrawingPriceAtTime(extended, axisTimesSec, 2500)).toBeCloseTo(3540, 6);
    // Before start anchor (t=1000) -> null for bounded trend-line, 3490 for extended-line
    expect(evaluateMarketChartDrawingPriceAtTime(segment, axisTimesSec, 1000)).toBeNull();
    expect(evaluateMarketChartDrawingPriceAtTime(extended, axisTimesSec, 1000)).toBeCloseTo(3490, 6);
  });

  it("handles horizontal lines and compressed synthetic Renko axes via explicit logical index", () => {
    const hline: PhaseOneMarketChartDrawing = {
      id: "h-1",
      kind: "horizontal-line",
      price: 3525,
    };
    expect(evaluateMarketChartDrawingPriceAtTime(hline, [100, 200], 200)).toBe(3525);

    const syntheticAxis = [1000, 1001, 1002, 1900, 1901];
    expect(resolveDrawingLogicalIndexForTime(1900, syntheticAxis)).toBe(3);
    const ray: PhaseOneMarketChartDrawing = {
      id: "ray-renko",
      kind: "ray",
      startTime: 1000,
      startPrice: 100,
      endTime: 1002,
      endPrice: 120,
    };
    expect(evaluateMarketChartDrawingPriceAtTime(ray, syntheticAxis, 1901, 4)).toBeCloseTo(140, 6);
  });

  it("N-19: Canvas and public logical-index resolvers agree identically across gaps and future anchors", () => {
    const times = [1000, 1300, 1600, 1900, 2200, 67_000, 67_300, 67_600];
    const axisBars = times.map((time, index) => ({ time, index }));
    for (const probe of [700, 1000, 1450, 2200, 67_000, 67_600, 68_500, 70_000]) {
      expect(resolveDrawingLogicalIndexForTime(probe, times)).toBe(
        resolveAxisLogicalIndexForTime(probe, axisBars),
      );
    }
  });
});
