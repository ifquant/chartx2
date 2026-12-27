import { describe, expect, it, vi } from "vitest";
import { CandlesticksRenderer } from "../../src/lib/internal/renderers/candlesticks-renderer";
import { drawSecondaryReferenceBands } from "../../src/lib/internal/views/chart-pane-decoration-render";
import { applySecondaryPaneScale } from "../../src/lib/internal/views/chart-pane-scale";
import { PriceRangeImpl, PriceScale, type Coordinate } from "../../src/lib/internal/model";

describe("TradingView-grade chartx2 visual polish upgrades", () => {
  it("renders candlestick wicks in each candle's matching up/down/override body color", () => {
    const strokes: string[] = [];
    const ctx = {
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 1,
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(() => {
        strokes.push(ctx.strokeStyle);
      }),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    };

    new CandlesticksRenderer().draw(ctx as unknown as CanvasRenderingContext2D, {
      items: [
        { x: 10 as Coordinate, openY: 50 as Coordinate, highY: 20 as Coordinate, lowY: 70 as Coordinate, closeY: 30 as Coordinate, isUp: true },
        { x: 20 as Coordinate, openY: 30 as Coordinate, highY: 15 as Coordinate, lowY: 75 as Coordinate, closeY: 60 as Coordinate, isUp: false },
        { x: 30 as Coordinate, openY: 40 as Coordinate, highY: 25 as Coordinate, lowY: 65 as Coordinate, closeY: 35 as Coordinate, isUp: true, overrideColor: "#a855f7" },
      ],
      barWidth: 6,
      upColor: "#089981",
      downColor: "#f23645",
      wickColor: "match",
      matchBodyWickColor: true,
    });

    expect(strokes).toEqual(["#089981", "#f23645", "#a855f7"]);
  });

  it("draws RSI 70/30 translucent reference band and dashed lines in both dark and light themes", () => {
    const scale = new PriceScale();
    scale.applyOptions({ height: 100, priceRange: new PriceRangeImpl(10, 90) });

    const makeCtx = () => {
      const fills: string[] = [];
      const dashes: Array<readonly number[]> = [];
      const texts: string[] = [];
      const ctx = {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        font: "",
        textAlign: "left",
        textBaseline: "alphabetic",
        save: vi.fn(),
        restore: vi.fn(),
        setLineDash: vi.fn((d: readonly number[]) => dashes.push(d)),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        stroke: vi.fn(),
        fillRect: vi.fn(() => fills.push(ctx.fillStyle)),
        fillText: vi.fn((t: string) => texts.push(t)),
      };
      return { ctx, fills, dashes, texts };
    };

    const dark = makeCtx();
    drawSecondaryReferenceBands(
      dark.ctx as unknown as CanvasRenderingContext2D,
      [{ upper: 70, lower: 30, midline: 50 }],
      320,
      100,
      scale,
      { isLightSurface: false, textColor: "#94a3b8" },
    );
    expect(dark.fills).toContain("rgba(126, 87, 194, 0.08)");
    expect(dark.dashes.some((d) => d[0] === 4 && d[1] === 4)).toBe(true);
    expect(dark.texts).toContain("70");
    expect(dark.texts).toContain("30");

    const light = makeCtx();
    drawSecondaryReferenceBands(
      light.ctx as unknown as CanvasRenderingContext2D,
      [{ upper: 70, lower: 30, midline: 50 }],
      320,
      100,
      scale,
      { isLightSurface: true, textColor: "#64748b" },
    );
    expect(light.fills).toContain("rgba(126, 87, 194, 0.06)");
  });

  it("expands secondary pane scale to keep referenceBands upper/lower bounds visible", () => {
    const scale = new PriceScale();
    const result = applySecondaryPaneScale({
      paneSeries: [
        {
          id: "rsi-14",
          store: { priceRange: () => new PriceRangeImpl(48, 56) },
        },
      ],
      secondaryRows: new Map([
        ["rsi-14", [{ index: 0, value: [48] }, { index: 1, value: [56] }]],
      ]),
      paneHeight: 96,
      priceScale: scale,
      referenceBands: [{ upper: 70, lower: 30 }],
    });

    expect(result.hasPriceScale).toBe(true);
    expect(result.range?.minValue()).toBeLessThanOrEqual(30);
    expect(result.range?.maxValue()).toBeGreaterThanOrEqual(70);
  });
});
