import { describe, expect, it, vi } from "vitest";

import { PriceRangeImpl, PriceScale, TimeScale } from "../../src/lib/internal/model";
import { resolveChartPointerHit } from "../../src/lib/internal/views/chart-layout-geometry";
import {
  handleDoubleClickRuntime,
  handleKeyboardViewportRuntime,
  handleWheelZoomRuntime,
} from "../../src/lib/internal/views/chart-input-runtime";
import {
  handlePointerDownRuntime,
  handlePointerMoveRuntime,
} from "../../src/lib/internal/views/chart-pointer-runtime";
import { drawPaneVerticalCrosshair } from "../../src/lib/internal/views/chart-pane-chrome";
import {
  drawPriceAxis,
  formatBarCountdown,
  resolveSessionBreakIndices,
} from "../../src/lib/internal/views/chart-axis-tags";
import { PhaseOneChartHarness } from "../../src/lib/internal/views/chart-harness";
import { resolvePhaseOneMarketChartChartType } from "../../src/lib/public/market-chart-surface";

describe("TradingView Slice A chartx2 capabilities", () => {
  it("computes logarithmic, inverted, percentage, and indexed-to-100 PriceScale math accurately", () => {
    const scale = new PriceScale();
    scale.applyOptions({
      height: 200,
      priceRange: new PriceRangeImpl(10, 1000),
      mode: "logarithmic",
    });

    // Geometric midpoint of [10, 1000] is 100 -> exact middle y = 100.
    expect(scale.priceToCoordinate(100)).toBeCloseTo(100, 6);
    expect(scale.priceToCoordinate(1000)).toBeCloseTo(0, 6);
    expect(scale.priceToCoordinate(10)).toBeCloseTo(200, 6);
    expect(scale.coordinateToPrice(100)).toBeCloseTo(100, 6);
    expect(scale.coordinateToPrice(50)).toBeCloseTo(Math.pow(10, 2.5), 6);

    // Invert scale flips top and bottom cleanly.
    scale.applyOptions({ invertScale: true });
    expect(scale.priceToCoordinate(1000)).toBeCloseTo(200, 6);
    expect(scale.priceToCoordinate(10)).toBeCloseTo(0, 6);
    expect(scale.coordinateToPrice(0)).toBeCloseTo(10, 6);
    expect(scale.coordinateToPrice(200)).toBeCloseTo(1000, 6);

    // Percentage and indexed-to-100 value formatting around baseValue.
    scale.applyOptions({ mode: "percentage", invertScale: false, baseValue: 100 });
    expect(scale.formatValue(115)).toBe("+15.00%");
    expect(scale.formatValue(92.5)).toBe("-7.50%");

    scale.applyOptions({ mode: "indexed-to-100", baseValue: 200 });
    expect(scale.formatValue(250)).toBe("125.00");

    // Non-positive range safely falls back to linear without NaN.
    scale.applyOptions({
      mode: "logarithmic",
      priceRange: new PriceRangeImpl(-50, 50),
    });
    expect(scale.priceToCoordinate(0)).toBeCloseTo(100, 6);
    expect(scale.coordinateToPrice(100)).toBeCloseTo(0, 6);
  });

  it("classifies plot, price-axis (right & left), time-axis, and outside hit regions", () => {
    const canvas = {
      getBoundingClientRect: () => ({ left: 10, top: 20, width: 900, height: 500 }),
    } as unknown as HTMLCanvasElement;
    const layout = { width: 900, height: 500, top: 12, right: 78, bottom: 30, left: 12 };

    expect(resolveChartPointerHit(canvas, { clientX: 210, clientY: 120 }, layout, "right").region).toBe("plot");
    expect(resolveChartPointerHit(canvas, { clientX: 870, clientY: 120 }, layout, "right").region).toBe("price-axis");
    expect(resolveChartPointerHit(canvas, { clientX: 210, clientY: 505 }, layout, "right").region).toBe("time-axis");

    const leftLayout = { ...layout, left: 96, right: 12 };
    expect(resolveChartPointerHit(canvas, { clientX: 40, clientY: 120 }, leftLayout, "left").region).toBe("price-axis");
  });

  it("supports price-axis vertical drag zoom, time-axis horizontal drag zoom, and right-click guard", () => {
    let dragState: ReturnType<typeof Object> | null = null;
    let cursor = "crosshair";
    let priceOverride: { minValue: number; maxValue: number } | null = null;
    let barSpacing = 10;
    const render = vi.fn();

    const commonDownDeps = {
      hasCanvas: () => true,
      getPointCount: () => 50,
      getLayout: () => ({ width: 800, height: 400, top: 12, right: 78, bottom: 30, left: 12 }),
      getPaneFrames: () => [{ id: "primary", top: 0, height: 358 }],
      listPanes: () => [{ id: "primary", kind: "primary" as const, preferredHeight: null, resizable: false }],
      resolvePanePoint: () => null,
      resolvePaneDivider: () => null,
      resolveSelectedTrendLineDragHandle: () => null,
      focusCanvas: vi.fn(),
      setPaneResizeState: vi.fn(),
      resolvePaneResizeState: () => null,
      setCrosshair: vi.fn(),
      setDrawingDragState: vi.fn(),
      setHoveredDrawingId: vi.fn(),
      setHoveredDrawingHandle: vi.fn(),
      setDragState: (next: unknown) => {
        dragState = next as ReturnType<typeof Object>;
      },
      getRightOffset: () => 0,
      getBarSpacing: () => barSpacing,
      resolveBarSpacing: () => barSpacing,
      getPrimaryPriceRange: () => ({ minValue: 3400, maxValue: 3600 }),
      setCursor: (next: string) => {
        cursor = next;
      },
      setPointerCapture: vi.fn(),
      render,
    };

    // Right-click must not initiate drag.
    handlePointerDownRuntime({ clientX: 750, clientY: 200, pointerId: 1, button: 2 }, {
      ...commonDownDeps,
      resolveHitRegion: () => "price-axis",
    });
    expect(dragState).toBeNull();

    // Left-click drag UP on price axis zooms IN (narrows visible price span).
    handlePointerDownRuntime({ clientX: 750, clientY: 200, pointerId: 1, button: 0 }, {
      ...commonDownDeps,
      resolveHitRegion: () => "price-axis",
    });
    expect(cursor).toBe("ns-resize");

    handlePointerMoveRuntime({ clientX: 750, clientY: 120 }, {
      hasCanvas: () => true,
      getLayout: commonDownDeps.getLayout,
      getPaneFrames: commonDownDeps.getPaneFrames,
      listPanes: commonDownDeps.listPanes,
      hasPaneResizeState: () => false,
      clearDrawingSnapGuide: vi.fn(),
      applyPaneResize: vi.fn(),
      hasDrawingDragState: () => false,
      getDrawingDragState: () => null,
      resolvePanePoint: () => null,
      resolveHitRegion: () => "price-axis",
      setCrosshair: vi.fn(),
      applyDrawingDrag: vi.fn(),
      setCursor: (next: string) => {
        cursor = next;
      },
      render,
      hasDragState: () => dragState !== null,
      getDragState: () => dragState as never,
      getPointCount: () => 50,
      getBarSpacing: () => barSpacing,
      setBarSpacing: (next: number) => {
        barSpacing = next;
      },
      clampBarSpacing: (v: number) => Math.max(4, Math.min(36, v)),
      resolveBarSpacing: () => barSpacing,
      setRightOffset: vi.fn(),
      setPrimaryPriceRangeOverride: (range) => {
        priceOverride = range;
      },
      resolvePaneDivider: () => null,
      resolveHitDrawing: () => null,
      resolveSelectedTrendLineDragHandle: () => null,
      setHoveredDrawingId: vi.fn(),
      setHoveredDrawingHandle: vi.fn(),
    });
    expect(priceOverride).not.toBeNull();
    expect(priceOverride!.maxValue - priceOverride!.minValue).toBeLessThan(200);
    expect((priceOverride!.maxValue + priceOverride!.minValue) / 2).toBeCloseTo(3500, 4);

    // Time-axis drag RIGHT zooms in (increases barSpacing).
    dragState = null;
    handlePointerDownRuntime({ clientX: 300, clientY: 390, pointerId: 2, button: 0 }, {
      ...commonDownDeps,
      resolveHitRegion: () => "time-axis",
    });
    expect(cursor).toBe("ew-resize");
    handlePointerMoveRuntime({ clientX: 400, clientY: 390 }, {
      hasCanvas: () => true,
      getLayout: commonDownDeps.getLayout,
      getPaneFrames: commonDownDeps.getPaneFrames,
      listPanes: commonDownDeps.listPanes,
      hasPaneResizeState: () => false,
      clearDrawingSnapGuide: vi.fn(),
      applyPaneResize: vi.fn(),
      hasDrawingDragState: () => false,
      getDrawingDragState: () => null,
      resolvePanePoint: () => null,
      resolveHitRegion: () => "time-axis",
      setCrosshair: vi.fn(),
      applyDrawingDrag: vi.fn(),
      setCursor: (next: string) => {
        cursor = next;
      },
      render,
      hasDragState: () => dragState !== null,
      getDragState: () => dragState as never,
      getPointCount: () => 50,
      getBarSpacing: () => barSpacing,
      setBarSpacing: (next: number) => {
        barSpacing = next;
      },
      clampBarSpacing: (v: number) => Math.max(4, Math.min(36, v)),
      resolveBarSpacing: () => barSpacing,
      setRightOffset: vi.fn(),
      resolvePaneDivider: () => null,
      resolveHitDrawing: () => null,
      resolveSelectedTrendLineDragHandle: () => null,
      setHoveredDrawingId: vi.fn(),
      setHoveredDrawingHandle: vi.fn(),
    });
    expect(barSpacing).toBeGreaterThan(10);
  });

  it("keeps the logical bar under cursor pinned during cursor-anchored wheel zoom", () => {
    const timeScale = new TimeScale();
    const paneWidth = 800;
    const pointCount = 200;
    let barSpacing = 10;
    let rightOffset = 4;
    const anchorPlotX = 320;

    timeScale.applyOptions({ width: paneWidth, pointCount, barSpacing, rightOffset });
    const logicalBefore = timeScale.coordinateToLogical(anchorPlotX);

    handleWheelZoomRuntime(-120, {
      hasCanvas: () => true,
      getPointCount: () => pointCount,
      preventDefault: vi.fn(),
      getLayout: () => ({ width: paneWidth + 90, left: 12, right: 78 }),
      getBarSpacing: () => barSpacing,
      setBarSpacing: (value) => {
        barSpacing = value;
      },
      getRightOffset: () => rightOffset,
      setRightOffset: (value) => {
        rightOffset = value;
      },
      anchorPlotX,
      calculateBaseBarSpacing: () => 10,
      clampBarSpacing: (v) => Math.max(4, Math.min(36, v)),
      render: vi.fn(),
    });

    timeScale.applyOptions({ width: paneWidth, pointCount, barSpacing, rightOffset });
    const logicalAfter = timeScale.coordinateToLogical(anchorPlotX);
    expect(barSpacing).toBeCloseTo(11.5, 6);
    expect(logicalAfter).toBeCloseTo(logicalBefore, 6);
  });

  it("handles axis double-click reset and Alt+R/L/P/I keyboard shortcuts", () => {
    const resetPriceScaleAuto = vi.fn();
    const resetChartView = vi.fn();
    const render = vi.fn();

    handleDoubleClickRuntime({ clientX: 760, clientY: 120 }, {
      hasCanvas: () => true,
      getPointCount: () => 20,
      resolveHitRegion: () => "price-axis",
      resetPriceScaleAuto,
      resetChartView,
      render,
    });
    expect(resetPriceScaleAuto).toHaveBeenCalledTimes(1);
    expect(resetChartView).not.toHaveBeenCalled();

    handleDoubleClickRuntime({ clientX: 300, clientY: 480 }, {
      hasCanvas: () => true,
      getPointCount: () => 20,
      resolveHitRegion: () => "time-axis",
      resetPriceScaleAuto,
      resetChartView,
      render,
    });
    expect(resetChartView).toHaveBeenCalledTimes(1);

    const toggleLogScale = vi.fn();
    const togglePercentageScale = vi.fn();
    const toggleInvertScale = vi.fn();
    const baseKeyDeps = {
      hasCanvas: () => true,
      getPointCount: () => 20,
      hasSelectedDrawing: () => false,
      preventDefault: vi.fn(),
      clearSelectedDrawing: vi.fn(),
      removeSelectedDrawing: vi.fn(),
      getLayout: () => ({ width: 800, left: 12, right: 78 }),
      getBarSpacing: () => 10,
      setBarSpacing: vi.fn(),
      adjustRightOffset: vi.fn(),
      calculateBaseBarSpacing: () => 10,
      clampBarSpacing: (v: number) => v,
      altKey: true,
      resetChartView,
      toggleLogScale,
      togglePercentageScale,
      toggleInvertScale,
      render,
    };

    handleKeyboardViewportRuntime("r", baseKeyDeps);
    handleKeyboardViewportRuntime("l", baseKeyDeps);
    handleKeyboardViewportRuntime("p", baseKeyDeps);
    handleKeyboardViewportRuntime("i", baseKeyDeps);
    expect(resetChartView).toHaveBeenCalledTimes(2);
    expect(toggleLogScale).toHaveBeenCalledTimes(1);
    expect(togglePercentageScale).toHaveBeenCalledTimes(1);
    expect(toggleInvertScale).toHaveBeenCalledTimes(1);
  });

  it("detects China futures night-open session breaks without splitting across midnight", () => {
    // 2026-06-08 China CST (UTC+8):
    // 14:55 -> day session
    // 21:00 -> next trading day night open (BREAK!)
    // 23:55 -> same night session
    // 2026-06-09 00:05 -> same night session tail (NO BREAK!)
    // 2026-06-09 09:05 -> same trading day morning (NO BREAK!)
    // 2026-06-09 21:00 -> next trading day night open (BREAK!)
    const rows = [
      { time: Date.parse("2026-06-08T14:55:00+08:00") / 1000, index: 0 },
      { time: Date.parse("2026-06-08T21:00:00+08:00") / 1000, index: 1 },
      { time: Date.parse("2026-06-08T23:55:00+08:00") / 1000, index: 2 },
      { time: Date.parse("2026-06-09T00:05:00+08:00") / 1000, index: 3 },
      { time: Date.parse("2026-06-09T09:05:00+08:00") / 1000, index: 4 },
      { time: Date.parse("2026-06-09T21:00:00+08:00") / 1000, index: 5 },
    ];
    expect(resolveSessionBreakIndices(rows)).toEqual([1, 5]);
  });

  it("formats live bar countdown and draws cross-pane vertical crosshair + percentage price axis labels", () => {
    const startSec = 1_700_000_000;
    expect(formatBarCountdown(startSec, 300, (startSec + 78) * 1000)).toBe("03:42");
    expect(formatBarCountdown(startSec, 3600, (startSec + 5) * 1000)).toBe("59:55");
    expect(formatBarCountdown(startSec, 7200, (startSec + 60) * 1000)).toBe("01:59:00");
    // Historical bar well past close returns null.
    expect(formatBarCountdown(startSec, 300, (startSec + 3600) * 1000)).toBeNull();

    const calls: string[] = [];
    const ctx = {
      save: () => calls.push("save"),
      restore: () => calls.push("restore"),
      setLineDash: (d: readonly number[]) => calls.push(`dash:${d.join(",")}`),
      beginPath: () => calls.push("beginPath"),
      moveTo: (x: number, y: number) => calls.push(`moveTo:${x}:${y}`),
      lineTo: (x: number, y: number) => calls.push(`lineTo:${x}:${y}`),
      stroke: () => calls.push("stroke"),
      measureText: (t: string) => ({ width: t.length * 7 }),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn(),
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textBaseline: "middle",
    } as unknown as CanvasRenderingContext2D;

    drawPaneVerticalCrosshair(ctx, 120, 42.3, { lineColor: "#888" });
    expect(calls).toContain("moveTo:42.5:0");
    expect(calls).toContain("lineTo:42.5:120");

    const pctScale = new PriceScale();
    pctScale.applyOptions({
      height: 200,
      priceRange: new PriceRangeImpl(100, 120),
      mode: "percentage",
      baseValue: 100,
    });
    drawPriceAxis(
      ctx,
      { width: 800, height: 400, top: 12, right: 78, bottom: 30, left: 12 },
      0,
      200,
      pctScale,
      null,
      {
        axisLabelBackground: "#111",
        axisLabelBorder: "#222",
        axisTextColor: "#eee",
        axisActiveBackground: "#00f",
        axisActiveText: "#fff",
        priceAxisPosition: "right",
      },
      "primary",
      null,
      null,
    );
    const drawnTexts = vi.mocked(ctx.fillText).mock.calls.map((c) => c[0]);
    expect(drawnTexts.some((t) => typeof t === "string" && t.includes("%"))).toBe(true);
  });

  it("synchronizes priceScale options, subscriptions, and chartType switching through PhaseOneChartHarness", () => {
    const harness = new PhaseOneChartHarness();
    const chart = harness.publicApiSurface();
    const series = chart.addCandlestickSeries();
    series.setData([
      { time: 1, open: 3500, high: 3520, low: 3490, close: 3510 },
      { time: 2, open: 3510, high: 3540, low: 3505, close: 3530 },
    ]);

    const seenStates: Array<{ mode: string; invertScale: boolean; autoScale: boolean }> = [];
    chart.priceScaleApi().subscribeChange?.((state) => {
      seenStates.push({ mode: state.mode, invertScale: state.invertScale, autoScale: state.autoScale });
    });

    chart.priceScaleApi().applyOptions({ mode: "logarithmic", invertScale: true });
    expect(chart.priceScaleApi().getOptions?.()).toMatchObject({
      mode: "logarithmic",
      invertScale: true,
      autoScale: true,
    });
    expect(seenStates.at(-1)).toEqual({ mode: "logarithmic", invertScale: true, autoScale: true });

    chart.priceScaleApi().setVisibleRange({ minValue: 3450, maxValue: 3600 });
    expect(chart.priceScaleApi().getOptions?.()?.autoScale).toBe(false);

    chart.priceScaleApi().applyOptions({ autoScale: true });
    expect(chart.priceScaleApi().getOptions?.()?.autoScale).toBe(true);

    chart.setChartType("heikin-ashi");
    expect(chart.getChartType()).toBe("heikin-ashi");
    chart.setChartType("hollow-candles");
    expect(chart.getChartType()).toBe("hollow-candles");

    expect(
      resolvePhaseOneMarketChartChartType({ symbol: "rb2510", timeframeLabel: "5m", bars: [] }),
    ).toBe("candlestick");
    expect(
      resolvePhaseOneMarketChartChartType({
        symbol: "rb2510",
        timeframeLabel: "5m",
        chartType: "heikin-ashi",
        bars: [],
      }),
    ).toBe("heikin-ashi");
  });
});
