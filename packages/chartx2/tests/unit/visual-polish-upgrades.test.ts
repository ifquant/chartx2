import { describe, expect, it, vi } from "vitest";
import { CandlesticksRenderer } from "../../src/lib/internal/renderers/candlesticks-renderer";
import {
  drawPriceAxis,
  formatSubpaneAxisLabel,
  resolveLastPriceAxisTagY,
} from "../../src/lib/internal/views/chart-axis-tags";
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

  it("draws RSI 70/30 translucent reference band and anchors labels on the left margin clear of top-right controls", () => {
    const scale = new PriceScale();
    scale.applyOptions({ height: 100, priceRange: new PriceRangeImpl(10, 90) });

    const makeCtx = () => {
      const fills: string[] = [];
      const dashes: Array<readonly number[]> = [];
      const textDraws: Array<{ text: string; x: number; y: number; align: string }> = [];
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
        fillText: vi.fn((t: string, x: number, y: number) => textDraws.push({ text: t, x, y, align: ctx.textAlign })),
      };
      return { ctx, fills, dashes, textDraws };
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
    const label70 = dark.textDraws.find((d) => d.text === "70");
    const label30 = dark.textDraws.find((d) => d.text === "30");
    expect(label70).toBeDefined();
    expect(label30).toBeDefined();
    expect(label70?.align).toBe("left");
    expect(label70?.x).toBe(8);
    expect(label70?.y).toBeGreaterThanOrEqual(22);
    expect(label30?.x).toBe(8);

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

  it("skips ordinary Y-axis ticks within +/-18px of the live last-price pill", () => {
    const scale = new PriceScale();
    scale.applyOptions({ height: 240, priceRange: new PriceRangeImpl(3500, 3700) });
    const layout = { width: 800, height: 320, top: 12, right: 78, bottom: 30, left: 12 };
    const livePrice = 3600;
    const liveTagY = resolveLastPriceAxisTagY(layout, 0, 240, scale, livePrice);
    expect(liveTagY).not.toBeNull();

    const drawnYs: number[] = [];
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      measureText: vi.fn((text: string) => ({ width: text.length * 7 })),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn((_text: string, _x: number, y: number) => drawnYs.push(y)),
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textBaseline: "middle",
    } as unknown as CanvasRenderingContext2D;

    drawPriceAxis(
      ctx,
      layout,
      0,
      240,
      scale,
      null,
      {
        axisLabelBackground: "#111",
        axisLabelBorder: "#222",
        axisTextColor: "#aaa",
        axisActiveBackground: "#00f",
        axisActiveText: "#fff",
        priceAxisPosition: "right",
      },
      "primary",
      null,
      null,
      [liveTagY!],
    );

    expect(drawnYs.length).toBeGreaterThanOrEqual(2);
    const liveCenterY = liveTagY! + 9;
    for (const centerY of drawnYs) {
      expect(Math.abs(centerY - liveCenterY)).toBeGreaterThan(18);
    }
  });

  it("formats all subpane Y-axis ticks with unified decimal precision", () => {
    const rsiRange = new PriceRangeImpl(24, 86);
    expect(formatSubpaneAxisLabel(83, rsiRange)).toBe("83.0");
    expect(formatSubpaneAxisLabel(28.91, rsiRange)).toBe("28.9");

    const cumDeltaRange = new PriceRangeImpl(-40, 220);
    expect(formatSubpaneAxisLabel(191, cumDeltaRange)).toBe("191");
    expect(formatSubpaneAxisLabel(25.27, cumDeltaRange)).toBe("25");

    const macdRange = new PriceRangeImpl(-4.5, 6.2);
    expect(formatSubpaneAxisLabel(5, macdRange)).toBe("5.00");
    expect(formatSubpaneAxisLabel(-0.001, macdRange)).toBe("0.00");
  });
});
