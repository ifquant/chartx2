import { describe, expect, it, vi } from "vitest";
import {
  buildRangeBarData,
  inferRangeBarSize,
  MAIN_SERIES_CHART_TYPE_SPECS,
  applyMainSeriesStyleOptions,
} from "../../src/lib/internal/model";
import { applyChartOptions } from "../../src/lib/internal/views/chart-shell-commands";
import { createPrimarySeriesApi } from "../../src/lib/internal/views/chart-primary-series-api";
import { LineRenderer } from "../../src/lib/internal/renderers/line-renderer";
import { CandlesticksRenderer } from "../../src/lib/internal/renderers/candlesticks-renderer";
import type { Coordinate } from "../../src/lib/internal/model";

describe("TradingView Slice D: range bars, chart-type options & strategy visual primitives", () => {
  it("builds genuine fixed-range and auto-range bars with monotonic timestamps", () => {
    expect(MAIN_SERIES_CHART_TYPE_SPECS.range.builder).toBe("range");
    expect(MAIN_SERIES_CHART_TYPE_SPECS.range.styleSchemaId).toBe("rangeStyle");
    expect(() => createPrimarySeriesApi("range", {} as never)).not.toThrow();

    const sample = Array.from({ length: 24 }, (_, idx) => {
      const base = 3500 + Math.sin(idx * 0.45) * 40 + idx * 3;
      return {
        time: 1_760_000_000 + idx * 300,
        open: base,
        high: base + 14,
        low: base - 10,
        close: base + 4,
        volume: 500 + idx * 10,
      };
    });

    const autoSize = inferRangeBarSize(sample);
    expect(autoSize).toBeGreaterThan(0);

    const fixedBars = buildRangeBarData(sample, { rangeSizeMode: "fixed", rangeSize: 20 });
    expect(fixedBars.length).toBeGreaterThan(4);
    for (let i = 0; i < fixedBars.length - 1; i += 1) {
      expect(fixedBars[i]!.high - fixedBars[i]!.low).toBeCloseTo(20, 6);
      expect(fixedBars[i + 1]!.time).toBeGreaterThanOrEqual(fixedBars[i]!.time);
    }

    const target = {
      lineBreakOptions: { lineCount: 3 },
      renkoOptions: { boxSize: null as number | null, boxSizeMode: "auto" as const },
      rangeOptions: { rangeSize: null as number | null, rangeSizeMode: "auto" as const },
      pointFigureOptions: {
        boxSize: null,
        boxSizeMode: "auto" as const,
        boxSizeScale: 1,
        reversalBoxes: 3,
        atrLength: 14,
        percentageValue: 1,
      },
      kagiOptions: {
        reversalMode: "auto" as const,
        reversalSize: null,
        reversalScale: 1,
        atrLength: 14,
        percentageValue: 1,
      },
    };
    const changed = applyMainSeriesStyleOptions("rangeStyle", target, {
      rangeSizeMode: "fixed",
      rangeSize: 15,
    });
    expect(changed).toBe(true);
    expect(target.rangeOptions.rangeSizeMode).toBe("fixed");
    expect(target.rangeOptions.rangeSize).toBe(15);
  });

  it("routes strategy display decorations (bandFills/bgBands/barColors/tradeConnectors) to full base render", () => {
    const render = vi.fn();
    const renderOverlay = vi.fn();
    const setDisplayOption = vi.fn();

    applyChartOptions(
      {
        display: {
          bandFills: [
            {
              id: "boll",
              upperColor: "#38bdf8",
              opacity: 0.14,
              data: [
                { time: 100, upper: 3600, lower: 3400 },
                { time: 200, upper: 3620, lower: 3420 },
              ],
            },
          ],
          bgBands: [{ id: "long-zone", startTime: 100, endTime: 200, color: "#ef4444", opacity: 0.1 }],
          barColors: [{ time: 200, color: "#f59e0b" }],
          tradeConnectors: [
            { id: "tr-1", side: "long", entryTime: 100, entryPrice: 3500, exitTime: 200, exitPrice: 3560, pnl: 600 },
          ],
        },
      },
      {
        setLayoutOption: vi.fn(),
        setCrosshairOption: vi.fn(),
        setDrawingOption: vi.fn(),
        setDrawingMagnetSource: vi.fn(),
        setDisplayOption,
        clearDrawingSnapGuide: vi.fn(),
        clearDrawingSnapGuideTimeOnly: vi.fn(),
        render,
        renderOverlay,
      },
    );

    expect(render).toHaveBeenCalledTimes(1);
    expect(renderOverlay).not.toHaveBeenCalled();
    expect(setDisplayOption).toHaveBeenCalledWith("bandFills", expect.any(Array));
    expect(setDisplayOption).toHaveBeenCalledWith("tradeConnectors", expect.any(Array));
  });

  it("renders dots plotStyle without connecting stroke and honors per-bar overrideColor", () => {
    const stroke = vi.fn();
    const arc = vi.fn();
    const fill = vi.fn();
    const fillRect = vi.fn();
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke,
      setLineDash: vi.fn(),
      arc,
      fill,
      fillRect,
      strokeRect: vi.fn(),
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      lineJoin: "round",
      lineCap: "round",
    } as unknown as CanvasRenderingContext2D;

    const lineRenderer = new LineRenderer();
    lineRenderer.draw(ctx, {
      items: [
        { x: 10 as Coordinate, y: 20 as Coordinate },
        { x: 30 as Coordinate, y: 40 as Coordinate },
      ],
      lineColor: "#fb7185",
      lineWidth: 2,
      mode: "dots",
    });
    expect(stroke).not.toHaveBeenCalled();
    expect(arc).toHaveBeenCalledTimes(2);
    expect(fill).toHaveBeenCalledTimes(2);

    const candlesRenderer = new CandlesticksRenderer();
    candlesRenderer.draw(ctx, {
      items: [
        {
          x: 20 as Coordinate,
          openY: 50 as Coordinate,
          highY: 30 as Coordinate,
          lowY: 70 as Coordinate,
          closeY: 40 as Coordinate,
          isUp: true,
          overrideColor: "#a78bfa",
        },
      ],
      barWidth: 6,
      upColor: "#f23645",
      downColor: "#089981",
      wickColor: "#64748b",
      bodyMode: "filled",
    });
    expect(ctx.fillStyle).toBe("#a78bfa");
    expect(fillRect).toHaveBeenCalledTimes(1);
  });
});
