import { describe, expect, it, vi } from "vitest";
import {
  PriceRangeImpl,
  PriceScale,
  TimeScale,
  assertDrawingTargetValid,
  createPlotRows,
  createTimeBasedChartBarSequence,
  type TimePointIndex,
} from "../../src/lib/internal/model";
import { DrawingRegistry } from "../../src/lib/internal/model/drawing-registry";
import { createChartDrawingOwner } from "../../src/lib/internal/views/chart-drawing-owner";
import { createPriceLineState } from "../../src/lib/internal/views/chart-price-line-runtime";
import { drawPaneDrawings } from "../../src/lib/internal/views/chart-pane-drawing-render";
import {
  resolveHitDrawing,
  resolveSelectedTrendLineDragHandle,
} from "../../src/lib/internal/views/chart-drawing-hit-test";
import { applyTrendLineDrag } from "../../src/lib/internal/views/chart-drawing-drag";
import { createChartDrawingInteractionOwner } from "../../src/lib/internal/views/chart-drawing-interaction-owner";
import {
  applyDrawingSnapshotToSurfaceDrawing,
  buildEngineDrawingSpecFromSurface,
  cloneSurfaceDrawing,
  computeSurfaceDrawingsSignature,
} from "../../src/lib/internal/views/market-chart-drawing-sync";
import {
  resolvePhaseOneMarketChartDrawings,
  type PhaseOneMarketChartDrawing,
  type PhaseOneMarketChartSurfaceModel,
} from "../../src/lib/public/market-chart-surface";
import { createChartxVisualProvider } from "../../src/lib/visual-theme";

function createTestScales() {
  const priceScale = new PriceScale();
  priceScale.setHeight(200);
  priceScale.setPriceRange(new PriceRangeImpl(100, 200));

  const timeScale = new TimeScale();
  timeScale.applyOptions({ width: 400, pointCount: 5, barSpacing: 50, rightOffset: 0 });

  const bars = [
    { time: 100, open: 120, high: 140, low: 110, close: 130 },
    { time: 200, open: 130, high: 160, low: 125, close: 150 },
    { time: 300, open: 150, high: 180, low: 145, close: 170 },
    { time: 400, open: 170, high: 190, low: 155, close: 160 },
    { time: 500, open: 160, high: 175, low: 140, close: 145 },
  ];
  const plotRows = createPlotRows(bars);
  const barSequence = createTimeBasedChartBarSequence(plotRows);
  const axisBars = barSequence.axisBars;
  return { priceScale, timeScale, bars, barSequence, axisBars };
}

function createMockCanvasContext() {
  const ctx = {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    arc: vi.fn(),
    rect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    setLineDash: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 7 })),
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "middle",
    globalAlpha: 1,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, raw: ctx };
}

describe("TradingView Slice B: Professional drawings, magnet modes, sync & i18n", () => {
  it("validates all 11 drawing shapes in resolvePhaseOneMarketChartDrawings", () => {
    const drawings: PhaseOneMarketChartDrawing[] = [
      { id: "h1", kind: "horizontal-line", price: 150 },
      { id: "v1", kind: "vertical-line", time: 200 },
      { id: "t1", kind: "trend-line", startTime: 100, startPrice: 120, endTime: 400, endPrice: 170 },
      { id: "r1", kind: "ray", startTime: 100, startPrice: 120, endTime: 300, endPrice: 160 },
      { id: "e1", kind: "extended-line", startTime: 100, startPrice: 120, endTime: 300, endPrice: 160 },
      { id: "f1", kind: "fib-retracement", startTime: 100, startPrice: 110, endTime: 400, endPrice: 190 },
      { id: "c1", kind: "parallel-channel", startTime: 100, startPrice: 120, endTime: 400, endPrice: 160, channelOffsetPrice: 15 },
      { id: "b1", kind: "rectangle", startTime: 100, startPrice: 130, endTime: 300, endPrice: 170 },
      { id: "lp1", kind: "long-position", startTime: 200, startPrice: 150, endTime: 400, endPrice: 150, targetPrice: 180, stopPrice: 135 },
      { id: "sp1", kind: "short-position", startTime: 200, startPrice: 160, endTime: 400, endPrice: 160, targetPrice: 130, stopPrice: 175 },
      { id: "tx1", kind: "text-annotation", time: 300, price: 175, text: "突破前高" },
      { id: "hidden", kind: "horizontal-line", price: 140, visible: false },
      { id: "bad-pos", kind: "long-position", startTime: 200, startPrice: 150, endTime: 400, endPrice: 150, targetPrice: Number.NaN, stopPrice: 135 },
    ];
    const model: PhaseOneMarketChartSurfaceModel = {
      symbol: "RB2605",
      timeframeLabel: "15m",
      bars: [],
      drawings,
    };
    const resolved = resolvePhaseOneMarketChartDrawings(model);
    expect(resolved.map((d) => d.id)).toEqual([
      "h1", "v1", "t1", "r1", "e1", "f1", "c1", "b1", "lp1", "sp1", "tx1",
    ]);
  });

  it("renders all new drawing shapes on 2D canvas without throwing", () => {
    const { priceScale, timeScale, axisBars } = createTestScales();
    const { ctx, raw } = createMockCanvasContext();
    const resolveTime = (time: number) => {
      const idx = axisBars.find((b) => b.time === time)?.index ?? (0 as TimePointIndex);
      return timeScale.indexToCoordinate(idx);
    };
    const drawings = [
      { id: "d-v", kind: "trend-line" as const, shape: "vertical-line" as const, visible: true, color: "#38bdf8", lineWidth: 1, lineStyle: "dashed" as const, startTime: 200, startPrice: 150, endTime: 200, endPrice: 150 },
      { id: "d-ray", kind: "trend-line" as const, shape: "ray" as const, visible: true, color: "#f59e0b", lineWidth: 2, startTime: 100, startPrice: 120, endTime: 300, endPrice: 160 },
      { id: "d-ext", kind: "trend-line" as const, shape: "extended-line" as const, visible: true, color: "#a855f7", lineWidth: 1, startTime: 200, startPrice: 130, endTime: 400, endPrice: 170 },
      { id: "d-fib", kind: "trend-line" as const, shape: "fib-retracement" as const, visible: true, color: "#f59e0b", lineWidth: 1, startTime: 100, startPrice: 110, endTime: 400, endPrice: 190 },
      { id: "d-ch", kind: "trend-line" as const, shape: "parallel-channel" as const, visible: true, color: "#38bdf8", lineWidth: 1, startTime: 100, startPrice: 120, endTime: 400, endPrice: 160, channelOffsetPrice: 15 },
      { id: "d-rect", kind: "trend-line" as const, shape: "rectangle" as const, visible: true, color: "#22c55e", lineWidth: 1, startTime: 100, startPrice: 130, endTime: 300, endPrice: 170 },
      { id: "d-lp", kind: "trend-line" as const, shape: "long-position" as const, visible: true, color: "#22c55e", lineWidth: 1, startTime: 200, startPrice: 150, endTime: 400, endPrice: 150, targetPrice: 180, stopPrice: 135 },
      { id: "d-tx", kind: "trend-line" as const, shape: "text-annotation" as const, visible: true, color: "#e2e8f0", lineWidth: 1, startTime: 300, startPrice: 175, endTime: 300, endPrice: 175, text: "压力位" },
    ];
    drawPaneDrawings(ctx, drawings, {
      resolveDrawingTimeCoordinate: resolveTime,
      priceScale,
      selectedDrawingId: "d-lp",
      hoveredDrawingId: null,
      hoveredDrawingHandle: null,
      selectionColor: "rgba(41,98,255,0.22)",
      handleBackgroundColor: "#131722",
      paneWidth: 400,
      paneHeight: 200,
      priceFormatter: (p) => p.toFixed(1),
      positiveColor: "#f23645",
      negativeColor: "#089981",
    });
    expect(raw.stroke).toHaveBeenCalled();
    expect(raw.fillRect).toHaveBeenCalled();
    expect(raw.fillText).toHaveBeenCalled();
    expect(raw.arc).toHaveBeenCalled();
    expect(raw.closePath).toHaveBeenCalled();
  });

  it("supports horizontal-line move drag, parallel-channel aux handle, position handles, and locked protection", () => {
    const { priceScale, timeScale, axisBars } = createTestScales();
    const paneFrames = [{ id: "primary", kind: "primary" as const, top: 0, height: 200 }];
    const hDrawing = {
      id: "h-1",
      paneId: "primary",
      kind: "horizontal-line" as const,
      visible: true,
      line: { price: 150 },
    };
    const y150 = priceScale.priceToCoordinate(150)!;
    const hitH = resolveHitDrawing({
      point: { x: 100, y: y150 },
      paneFrames,
      primaryPriceScale: priceScale,
      getSecondaryPriceScale: () => undefined,
      axisBars,
      timeScale,
      drawingsForPane: () => [hDrawing],
      hitTolerance: 14,
    });
    expect(hitH?.id).toBe("h-1");

    const hHandle = resolveSelectedTrendLineDragHandle({
      point: { x: 100, y: y150 },
      paneFrames,
      selectedDrawing: hDrawing,
      primaryPriceScale: priceScale,
      getSecondaryPriceScale: () => undefined,
      axisBars,
      timeScale,
      hitTolerance: 14,
    });
    expect(hHandle).toEqual({ drawingId: "h-1", handle: "move" });

    const lockedH = { ...hDrawing, locked: true };
    expect(
      resolveSelectedTrendLineDragHandle({
        point: { x: 100, y: y150 },
        paneFrames,
        selectedDrawing: lockedH,
        primaryPriceScale: priceScale,
        getSecondaryPriceScale: () => undefined,
        axisBars,
        timeScale,
        hitTolerance: 14,
      }),
    ).toBeNull();

    const chDrawing = {
      id: "ch-1",
      paneId: "primary",
      kind: "trend-line" as const,
      shape: "parallel-channel" as const,
      color: "#38bdf8",
      visible: true,
      startTime: 100,
      startPrice: 120,
      endTime: 300,
      endPrice: 140,
      channelOffsetPrice: 20,
    };
    const x1 = timeScale.indexToCoordinate(0 as TimePointIndex);
    const x2 = timeScale.indexToCoordinate(2 as TimePointIndex);
    const auxX = (x1 + x2) / 2;
    const auxY = priceScale.priceToCoordinate(150)!;
    expect(
      resolveSelectedTrendLineDragHandle({
        point: { x: auxX, y: auxY },
        paneFrames,
        selectedDrawing: chDrawing,
        primaryPriceScale: priceScale,
        getSecondaryPriceScale: () => undefined,
        axisBars,
        timeScale,
        hitTolerance: 14,
      }),
    ).toEqual({ drawingId: "ch-1", handle: "aux" });

    const chRes = applyTrendLineDrag({
      drag: { drawingId: "ch-1", handle: "aux" },
      point: { x: auxX, y: priceScale.priceToCoordinate(165)! },
      paneFrames,
      drawing: chDrawing,
      primaryPriceScale: priceScale,
      getSecondaryPriceScale: () => undefined,
      drawingOptions: { magnetGuideVisible: false, timeMagnetGuideVisible: false },
      resolveSnappedTime: () => ({ time: 200, snapped: false }),
      resolveSnappedPrice: () => ({ price: 165, snapped: false, source: "close" }),
    });
    expect(chRes.nextDrawing?.channelOffsetPrice).toBe(35);

    const posDrawing = {
      id: "lp-1",
      paneId: "primary",
      kind: "trend-line" as const,
      shape: "long-position" as const,
      color: "#22c55e",
      visible: true,
      startTime: 200,
      startPrice: 150,
      endTime: 400,
      endPrice: 150,
      targetPrice: 180,
      stopPrice: 135,
    };
    const posTargetRes = applyTrendLineDrag({
      drag: { drawingId: "lp-1", handle: "end" },
      point: { x: 250, y: priceScale.priceToCoordinate(190)! },
      paneFrames,
      drawing: posDrawing,
      primaryPriceScale: priceScale,
      getSecondaryPriceScale: () => undefined,
      drawingOptions: { magnetGuideVisible: false, timeMagnetGuideVisible: false },
      resolveSnappedTime: () => ({ time: 450, snapped: false }),
      resolveSnappedPrice: () => ({ price: 190, snapped: false, source: "close" }),
    });
    expect(posTargetRes.nextDrawing?.targetPrice).toBe(190);
    expect(posTargetRes.nextDrawing?.endTime).toBe(450);

    const posStopRes = applyTrendLineDrag({
      drag: { drawingId: "lp-1", handle: "aux" },
      point: { x: 250, y: priceScale.priceToCoordinate(130)! },
      paneFrames,
      drawing: posDrawing,
      primaryPriceScale: priceScale,
      getSecondaryPriceScale: () => undefined,
      drawingOptions: { magnetGuideVisible: false, timeMagnetGuideVisible: false },
      resolveSnappedTime: () => ({ time: 450, snapped: false }),
      resolveSnappedPrice: () => ({ price: 130, snapped: false, source: "close" }),
    });
    expect(posStopRes.nextDrawing?.stopPrice).toBe(130);
  });

  it("enforces weak vs strong magnet and Ctrl/Cmd temporary inversion during drag", () => {
    const { priceScale, timeScale, barSequence, axisBars } = createTestScales();
    const drawing = {
      id: "t-mag",
      paneId: "primary",
      kind: "trend-line" as const,
      visible: true,
      api: {},
      color: "#38bdf8",
      startTime: 100,
      startPrice: 120,
      endTime: 300,
      endPrice: 170,
    };
    let magnetMode: "off" | "weak" | "strong" = "weak";
    const owner = createChartDrawingInteractionOwner({
      listPanes: () => [{ id: "primary", kind: "primary", preferredHeight: null, resizable: false }],
      paneGap: 0,
      getPrimaryPriceScale: () => priceScale,
      getSecondaryPriceScale: () => undefined,
      getAxisBars: () => axisBars,
      getBarSequence: () => barSequence,
      getTimeScale: () => timeScale,
      getDrawingOptions: () => ({
        magnetEnabled: magnetMode !== "off",
        magnetMode,
        magnetGuideVisible: true,
        magnetSources: { open: true, high: true, low: true, close: true },
        magnetTolerancePx: 6,
        timeMagnetEnabled: true,
        timeMagnetGuideVisible: true,
        timeMagnetPolicy: "nearest",
        timeMagnetTolerancePx: 10,
      }),
      getDrawingById: (id) => (id === drawing.id ? drawing : undefined),
      listDrawingsByPane: () => [drawing],
      getSelectedDrawingId: () => drawing.id,
      clearDrawingSnapGuide: () => {},
      setDrawingSnapGuide: () => {},
      hitTolerance: 14,
    });

    const bar2X = timeScale.indexToCoordinate(2 as TimePointIndex);
    const farY = priceScale.priceToCoordinate(110)!;
    const layout = { height: 200, top: 0, bottom: 0 };

    // Weak magnet: far cursor does NOT snap to 145.
    magnetMode = "weak";
    owner.applyDrawingDrag({ drawingId: drawing.id, handle: "end" }, { x: bar2X, y: farY }, layout);
    expect(drawing.endPrice).toBeCloseTo(110, 1);

    // Strong magnet: far cursor ALWAYS snaps to nearest OHLC (145).
    magnetMode = "strong";
    owner.applyDrawingDrag({ drawingId: drawing.id, handle: "end" }, { x: bar2X, y: farY }, layout);
    expect(drawing.endPrice).toBe(145);

    // Strong magnet + Ctrl/Cmd: temporarily disables magnet -> raw 110.
    owner.applyDrawingDrag(
      { drawingId: drawing.id, handle: "end" },
      { x: bar2X, y: farY },
      layout,
      undefined,
      { ctrlOrMetaKey: true },
    );
    expect(drawing.endPrice).toBeCloseTo(110, 1);

    // Off magnet + Ctrl/Cmd near High=180: temporarily enables weak magnet -> snaps to 180.
    magnetMode = "off";
    const nearHighY = priceScale.priceToCoordinate(179.5)!;
    owner.applyDrawingDrag(
      { drawingId: drawing.id, handle: "end" },
      { x: bar2X, y: nearHighY },
      layout,
      undefined,
      { ctrlOrMetaKey: true },
    );
    expect(drawing.endPrice).toBe(180);
  });

  it("round-trips surface drawings to engine specs, applies snapshot mutations, and clones cleanly", () => {
    const channel: PhaseOneMarketChartDrawing = {
      id: "ch-sync",
      kind: "parallel-channel",
      startTime: 100,
      startPrice: 120,
      endTime: 300,
      endPrice: 150,
      channelOffsetPrice: 12,
      color: "#38bdf8",
      lineWidth: 2,
      lineStyle: "dashed",
      locked: false,
    };
    const spec = buildEngineDrawingSpecFromSurface(channel, 140, {
      primary: "#38bdf8",
      secondary: "#f59e0b",
    });
    expect(spec.engineKind).toBe("trend-line");
    if (spec.engineKind === "trend-line") {
      expect(spec.options.shape).toBe("parallel-channel");
      expect(spec.options.externalId).toBe("ch-sync");
      expect(spec.options.channelOffsetPrice).toBe(12);
    }

    const updated = applyDrawingSnapshotToSurfaceDrawing(channel, {
      type: "trend-line",
      paneIndex: 0,
      options: {
        startTime: 110,
        startPrice: 125,
        endTime: 310,
        endPrice: 155,
        color: "#22c55e",
        lineWidth: 3,
        visible: true,
        magnetEnabled: true,
        magnetTolerancePx: 8,
        timeMagnetEnabled: true,
        timeMagnetPolicy: "nearest",
        timeMagnetTolerancePx: 10,
        magnetSources: { open: true, high: true, low: true, close: true },
        shape: "parallel-channel",
        channelOffsetPrice: 20,
        locked: true,
      },
    });
    expect(updated.kind).toBe("parallel-channel");
    if (updated.kind === "parallel-channel") {
      expect(updated.startPrice).toBe(125);
      expect(updated.channelOffsetPrice).toBe(20);
      expect(updated.color).toBe("#22c55e");
      expect(updated.locked).toBe(true);
    }

    const cloned = cloneSurfaceDrawing(channel, "ch-sync-copy", 5);
    expect(cloned.id).toBe("ch-sync-copy");
    expect(cloned.locked).toBe(false);
    if (cloned.kind === "parallel-channel") {
      expect(cloned.startPrice).toBe(125);
      expect(cloned.endPrice).toBe(155);
      expect(cloned.channelOffsetPrice).toBe(12);
    }
    expect(computeSurfaceDrawingsSignature([channel])).not.toBe(
      computeSurfaceDrawingsSignature([cloned]),
    );
  });

  it("blocks removing locked drawings and emits mutation events for unlocked deletions", () => {
    const registry = new DrawingRegistry();
    let selectedId: string | null = null;
    const mutations: Array<{ type: string; externalId?: string }> = [];
    const owner = createChartDrawingOwner({
      allocateDrawingOrdinal: () => registry.list().length + 1,
      formatSeriesKindLabel: (k) => k,
      resolveTarget: () => ({ kind: "primary" }),
      getPaneById: () => ({ id: "primary" }),
      getPaneByIndex: () => ({ id: "primary" }),
      createPaneTarget: (pane) => ({ pane }),
      getRestorePaneId: () => "primary",
      getPaneIndex: () => 0,
      registry: registry as never,
      createPriceLineState: (opts) =>
        createPriceLineState(1, opts, {
          defaultOptions: { price: 0, color: "#fff", lineWidth: 1, title: "" },
        }),
      lineColor: () => "#38bdf8",
      resolveTrendLineDefaults: () => ({ startTime: 100, startPrice: 120, endTime: 200, endPrice: 140 }),
      resolveMagnetOptions: () => ({
        magnetEnabled: true,
        magnetTolerancePx: 8,
        timeMagnetEnabled: true,
        timeMagnetPolicy: "nearest",
        timeMagnetTolerancePx: 10,
        magnetSources: { open: true, high: true, low: true, close: true },
      }),
      resolvePropertySchema: () => ({ kind: "horizontal-line", sections: [] }),
      view: {
        selectedDrawingId: () => selectedId,
        setSelectedDrawingId: (id) => {
          selectedId = id;
        },
        notifySelectionChange: () => {},
        notifyDrawingMutation: (event) => {
          mutations.push({ type: event.type, externalId: event.externalId });
        },
        render: () => {},
      },
    });

    const lockedApi = owner.addHorizontalLine(undefined, {
      price: 150,
      locked: true,
      externalId: "ext-locked",
    });
    lockedApi.select();
    owner.removeSelectedDrawing();
    expect(owner.listDrawings()).toHaveLength(1);
    expect(mutations).toHaveLength(0);

    const unlockedApi = owner.addHorizontalLine(undefined, {
      price: 160,
      locked: false,
      externalId: "ext-unlocked",
    });
    unlockedApi.select();
    owner.removeSelectedDrawing();
    expect(owner.listDrawings()).toHaveLength(1);
    expect(mutations).toEqual([{ type: "removed", externalId: "ext-unlocked" }]);
  });

  it("validates single-point and right-to-left rich shapes without throwing", () => {
    expect(() =>
      assertDrawingTargetValid({
        kind: "trend-line",
        shape: "text-annotation",
        startTime: 200,
        startPrice: 150,
        endTime: 200,
        endPrice: 150,
        lineWidth: 1,
      }),
    ).not.toThrow();
    expect(() =>
      assertDrawingTargetValid({
        kind: "trend-line",
        shape: "vertical-line",
        startTime: 200,
        startPrice: 150,
        endTime: 200,
        endPrice: 150,
        lineWidth: 1,
      }),
    ).not.toThrow();
    expect(() =>
      assertDrawingTargetValid({
        kind: "trend-line",
        shape: "fib-retracement",
        startTime: 400,
        startPrice: 190,
        endTime: 200,
        endPrice: 110,
        lineWidth: 1,
      }),
    ).not.toThrow();
  });

  it("provides localized zh-CN and en-US messages for drawing toolbar and pane controls", () => {
    const zh = createChartxVisualProvider({ locale: "zh-CN" });
    const en = createChartxVisualProvider({ locale: "en-US" });
    expect(zh.messages.drawingLock).toBe("锁定画线");
    expect(en.messages.drawingLock).toBe("Lock drawing");
    expect(zh.messages.paneMaximize).toBe("最大化窗格");
    expect(en.messages.paneMaximize).toBe("Maximize pane");
  });
});
