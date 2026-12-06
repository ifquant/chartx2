import { describe, expect, it, vi } from "vitest";

import {
  PriceScale,
  SeriesDataStore,
  type PlotRow,
  type TimePointIndex,
} from "../../src/lib/internal/model";
import {
  CandlesticksRenderer,
  HistogramRenderer,
} from "../../src/lib/internal/renderers";
import { applyPrimaryPaneScale } from "../../src/lib/internal/views/chart-pane-scale";
import { createChartRenderInvalidation } from "../../src/lib/internal/views/chart-render-invalidation";
import {
  projectRowsToTimeAxis,
  resolveCachedStudyRows,
  sliceRowsByIndexRange,
} from "../../src/lib/internal/views/chart-render-state";
import { prepareCanvasRenderSurface } from "../../src/lib/internal/views/chart-render-surface";
import { updateCanonicalData } from "../../src/lib/internal/views/chart-series-data-transforms";

function buildBars(count: number) {
  const bars = new Array(count);
  for (let i = 0; i < count; i += 1) {
    const base = 3500 + (i % 100);
    bars[i] = {
      time: 1_700_000_000 + i * 60,
      open: base,
      high: base + 5,
      low: base - 5,
      close: base + (i % 2 === 0 ? 2 : -2),
    };
  }
  return bars;
}

describe("chartx2 phase-1 render performance guarantees", () => {
  it("coalesces multiple invalidations into one scheduled frame and upgrades overlay to full", () => {
    const canvas = {} as HTMLCanvasElement;
    const renderCanvas = vi.fn();
    const queued: Array<() => void> = [];
    const cancelFrame = vi.fn();

    const invalidation = createChartRenderInvalidation({
      getCanvas: () => canvas,
      renderCanvas,
      scheduleFrame: (cb) => {
        queued.push(cb);
        return 7;
      },
      cancelFrame,
    });

    invalidation.renderOverlayIfAttached();
    invalidation.renderOverlayIfAttached();
    expect(renderCanvas).not.toHaveBeenCalled();

    queued.shift()?.();
    expect(renderCanvas).toHaveBeenCalledTimes(1);
    expect(renderCanvas).toHaveBeenCalledWith(canvas, "overlay");

    renderCanvas.mockClear();
    invalidation.renderOverlayIfAttached();
    invalidation.renderIfAttached();
    invalidation.renderOverlayIfAttached();
    queued.shift()?.();
    expect(renderCanvas).toHaveBeenCalledTimes(1);
    expect(renderCanvas).toHaveBeenCalledWith(canvas);

    renderCanvas.mockClear();
    invalidation.renderIfAttached();
    invalidation.cancel();
    expect(cancelFrame).toHaveBeenCalledWith(7);
  });

  it("slices visible rows by index in O(log N) with padding", () => {
    const rows: PlotRow<number>[] = Array.from({ length: 10_000 }, (_, i) => ({
      index: i as TimePointIndex,
      time: 1000 + i,
      originalTime: 1000 + i,
      value: [100, 105, 95, 102],
    }));

    const sliced = sliceRowsByIndexRange(rows, 5000, 5050, 2);
    expect(sliced[0]?.index).toBe(4998);
    expect(sliced[sliced.length - 1]?.index).toBe(5052);
    expect(sliced).toHaveLength(55);
  });

  it("caches study rows and time-axis projection across frames and patches tail updates in place", () => {
    const axisStore = new SeriesDataStore<number>();
    const studyStore = new SeriesDataStore<number>();
    const initialBars = buildBars(200);
    const axisRows = axisStore.setData(initialBars);

    const studyState: {
      data: readonly { time: number; open: number; high: number; low: number; close: number }[];
      store: SeriesDataStore<number>;
    } = {
      data: initialBars,
      store: studyStore,
    };
    const setDataSpy = vi.spyOn(studyStore, "setData");

    const rows1 = resolveCachedStudyRows(studyState);
    const rows2 = resolveCachedStudyRows(studyState);
    expect(rows1).toBe(rows2);
    expect(setDataSpy).toHaveBeenCalledTimes(1);

    const projected1 = projectRowsToTimeAxis(rows1, axisRows);
    const projected2 = projectRowsToTimeAxis(rows2, axisRows);
    expect(projected1).toBe(projected2);

    // Tail update via updateCanonicalData triggers O(1) store tail path and O(1) projection patch.
    const updatedLast = { ...initialBars[199]!, close: 3999, high: 4005 };
    const nextBars = updateCanonicalData(initialBars, updatedLast);
    axisStore.setData(nextBars);
    studyState.data = nextBars;

    const rows3 = resolveCachedStudyRows(studyState);
    const projected3 = projectRowsToTimeAxis(rows3, axisStore.rows());
    expect(projected3).toHaveLength(200);
    expect(projected3[199]?.value[3]).toBe(3999);
    expect(axisStore.priceRange(195 as TimePointIndex, 199 as TimePointIndex)?.maxValue()).toBe(4005);

    // Tail append updates cached projection length cleanly.
    const appendedBar = {
      time: initialBars[199]!.time + 60,
      open: 3999,
      high: 4020,
      low: 3990,
      close: 4015,
    };
    const appendedBars = updateCanonicalData(nextBars, appendedBar);
    axisStore.setData(appendedBars);
    studyState.data = appendedBars;

    const rows4 = resolveCachedStudyRows(studyState);
    const projected4 = projectRowsToTimeAxis(rows4, axisStore.rows());
    expect(projected4).toHaveLength(201);
    expect(projected4[200]?.index).toBe(200);
    expect(projected4[200]?.value[3]).toBe(4015);
  });

  it("autoscales primary pane strictly to the requested visible range", () => {
    const priceScale = new PriceScale();
    const rows = [
      { index: 0, value: [100, 1000, 10, 100] },
      { index: 1, value: [200, 220, 190, 210] },
      { index: 2, value: [210, 230, 200, 225] },
      { index: 3, value: [100, 2000, 5, 100] },
    ];

    const result = applyPrimaryPaneScale({
      mainSource: { id: "main", store: { priceRange: () => null } },
      primaryStudies: [],
      primaryRowSets: new Map([["main", rows]]),
      primaryScaleSeriesOnly: false,
      priceRangeOverride: null,
      paneHeight: 200,
      priceScale,
      visibleRange: { from: 1, to: 2 },
    });

    expect(result.range?.minValue()).toBe(190);
    expect(result.range?.maxValue()).toBe(230);
  });

  it("batches candlestick wicks into one stroke and eliminates histogram save/restore churn", () => {
    const candleCtx = {
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 1,
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
    };
    const candleItems = Array.from({ length: 100 }, (_, i) => ({
      x: (i * 8) as never,
      openY: 40 as never,
      highY: 20 as never,
      lowY: 80 as never,
      closeY: (i % 2 === 0 ? 30 : 60) as never,
      isUp: i % 2 === 0,
    }));
    new CandlesticksRenderer().draw(candleCtx as never, {
      items: candleItems,
      barWidth: 6,
      upColor: "#f00",
      downColor: "#0f0",
      wickColor: "#888",
    });
    expect(candleCtx.stroke).toHaveBeenCalledTimes(1);
    expect(candleCtx.fillRect).toHaveBeenCalledTimes(100);

    const histCtx = {
      fillStyle: "",
      save: vi.fn(),
      restore: vi.fn(),
      fillRect: vi.fn(),
    };
    const histItems = Array.from({ length: 100 }, (_, i) => ({
      x: (i * 8) as never,
      valueY: 20 as never,
      baseY: 100 as never,
      isUp: i % 2 === 0,
    }));
    new HistogramRenderer().draw(histCtx as never, {
      items: histItems,
      barWidth: 5,
      upColor: "#f00",
      downColor: "#0f0",
    });
    expect(histCtx.save).not.toHaveBeenCalled();
    expect(histCtx.restore).not.toHaveBeenCalled();
    expect(histCtx.fillRect).toHaveBeenCalledTimes(100);
  });

  it("avoids reassigning canvas backing dimensions when size is unchanged", () => {
    let widthWrites = 0;
    let heightWrites = 0;
    let widthVal = 0;
    let heightVal = 0;
    const canvas = {
      get width() {
        return widthVal;
      },
      set width(v: number) {
        widthWrites += 1;
        widthVal = v;
      },
      get height() {
        return heightVal;
      },
      set height(v: number) {
        heightWrites += 1;
        heightVal = v;
      },
      style: { width: "", height: "" },
    };
    const context = {
      fillStyle: "",
      strokeStyle: "",
      setTransform() {},
      scale() {},
      clearRect() {},
      fillRect() {},
      save() {},
      restore() {},
      translate() {},
      strokeRect() {},
    };

    prepareCanvasRenderSurface({
      canvas,
      context,
      layout: { width: 400, height: 300, left: 0, top: 0 },
      dpr: 2,
      backgroundColor: "#000",
    });
    prepareCanvasRenderSurface({
      canvas,
      context,
      layout: { width: 400, height: 300, left: 0, top: 0 },
      dpr: 2,
      backgroundColor: "#000",
    });

    expect(widthWrites).toBe(1);
    expect(heightWrites).toBe(1);
  });
});
