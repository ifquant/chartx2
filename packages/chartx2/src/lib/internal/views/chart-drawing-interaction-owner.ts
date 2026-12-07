import {
  type ChartBarSequence,
  type PaneFrame,
  type PriceScale,
  type TimePointIndex,
  type TimeScale,
} from "../model";
import { createChartPaneLayoutOwner } from "./chart-pane-layout-owner";

import { resolveHitDrawing } from "./chart-drawing-hit-test";
import {
  applyActiveTrendLineDrag,
  resolveSelectedTrendLineDrag,
} from "./chart-drawing-runtime";
import {
  resolveDrawingMagnetOptions,
  resolveSnappedDrawingPrice,
  resolveSnappedDrawingTime,
} from "./chart-drawing-snap";
import type {
  DrawingDragState,
  DrawingSnapGuideState,
} from "./chart-view-state";

type PanePoint = {
  x: number;
  y: number;
};

type LayoutLike = {
  height: number;
  top: number;
  bottom: number;
};

type BaseDrawingDescriptor = {
  id: string;
  paneId: string;
  visible: boolean;
  api: unknown;
};

type HorizontalLineDrawing = BaseDrawingDescriptor & {
  kind: "horizontal-line";
  line: {
    price: number;
  };
};

type TrendLineDrawing = BaseDrawingDescriptor & {
  kind: "trend-line";
  color: string;
  startTime: number;
  startPrice: number;
  endTime: number;
  endPrice: number;
};

type DrawingDescriptor = HorizontalLineDrawing | TrendLineDrawing;

type DrawingOptions = {
  magnetEnabled: boolean;
  magnetMode?: "off" | "weak" | "strong";
  magnetGuideVisible: boolean;
  magnetSources: {
    open: boolean;
    high: boolean;
    low: boolean;
    close: boolean;
  };
  magnetTolerancePx: number;
  timeMagnetEnabled: boolean;
  timeMagnetGuideVisible: boolean;
  timeMagnetPolicy: "nearest" | "previous" | "next";
  timeMagnetTolerancePx: number;
};

type AxisBar = {
  time: number;
  index: TimePointIndex;
};

export function createChartDrawingInteractionOwner<Drawing extends DrawingDescriptor>(deps: {
  listPanes(): readonly { id: string; kind: "primary" | "secondary"; preferredHeight: number | null; resizable: boolean }[];
  paneGap: number;
  getPrimaryPriceScale(): PriceScale;
  getSecondaryPriceScale(paneId: string): PriceScale | undefined;
  getAxisBars(): readonly AxisBar[];
  getBarSequence(): ChartBarSequence<number>;
  getTimeScale(): TimeScale;
  getDrawingOptions(): DrawingOptions;
  getDrawingById(id: string): Drawing | undefined;
  listDrawingsByPane(paneId: string): readonly Drawing[];
  getSelectedDrawingId(): string | null;
  clearDrawingSnapGuide(): void;
  setDrawingSnapGuide(guide: DrawingSnapGuideState | null): void;
  hitTolerance: number;
}) {
  const paneLayoutOwner = createChartPaneLayoutOwner({
    listPanes: () => deps.listPanes(),
    paneGap: deps.paneGap,
  });

  const resolvePaneFrames = (layout: LayoutLike, paneFrames?: readonly PaneFrame[]): readonly PaneFrame[] =>
    paneLayoutOwner.resolvePaneFrames(layout.height - layout.top - layout.bottom, paneFrames);

  const getTrendLineById = (id: string): (Drawing & TrendLineDrawing) | undefined => {
    const drawing = deps.getDrawingById(id);
    return drawing?.kind === "trend-line" ? drawing as Drawing & TrendLineDrawing : undefined;
  };

  return {
    resolveHitDrawing(
      point: PanePoint,
      layout: LayoutLike,
      paneFrames?: readonly PaneFrame[],
    ): Drawing | null {
      return resolveHitDrawing<Drawing>({
        point,
        paneFrames: resolvePaneFrames(layout, paneFrames),
        primaryPriceScale: deps.getPrimaryPriceScale(),
        getSecondaryPriceScale: deps.getSecondaryPriceScale,
        axisBars: deps.getAxisBars(),
        timeScale: deps.getTimeScale(),
        drawingsForPane: (paneId) => deps.listDrawingsByPane(paneId),
        hitTolerance: deps.hitTolerance,
      });
    },

    resolveSelectedTrendLineDragHandle(
      point: PanePoint,
      layout: LayoutLike,
      paneFrames?: readonly PaneFrame[],
    ): DrawingDragState | null {
      return resolveSelectedTrendLineDrag({
        point,
        paneFrames: resolvePaneFrames(layout, paneFrames),
        selectedDrawingId: deps.getSelectedDrawingId(),
        getById: (id) => deps.getDrawingById(id),
        primaryPriceScale: deps.getPrimaryPriceScale(),
        getSecondaryPriceScale: deps.getSecondaryPriceScale,
        axisBars: deps.getAxisBars(),
        timeScale: deps.getTimeScale(),
        hitTolerance: deps.hitTolerance,
      });
    },

    applyDrawingDrag(
      drag: DrawingDragState,
      point: PanePoint,
      layout: LayoutLike,
      paneFrames?: readonly PaneFrame[],
      modifiers?: { ctrlOrMetaKey?: boolean },
    ): void {
      const drawing = deps.getDrawingById(drag.drawingId);
      const baseOptions = deps.getDrawingOptions();
      const drawingOptions =
        drawing === undefined
          ? baseOptions
          : resolveDrawingMagnetOptions(
              drawing as Parameters<typeof resolveDrawingMagnetOptions>[0],
              baseOptions,
            );
      const explicitDrawingMagnet =
        drawing !== undefined && "magnetEnabled" in drawing && drawing.magnetEnabled !== undefined
          ? Boolean(drawing.magnetEnabled)
          : undefined;
      const baseMode = explicitDrawingMagnet === false
        ? "off"
        : (baseOptions.magnetMode ?? (drawingOptions.magnetEnabled ? "weak" : "off"));
      const effectiveMode = modifiers?.ctrlOrMetaKey
        ? (baseMode === "off" ? "weak" : "off")
        : baseMode;
      const effectiveMagnetEnabled = effectiveMode !== "off";
      const effectiveTolerancePx =
        effectiveMode === "strong" ? Number.POSITIVE_INFINITY : drawingOptions.magnetTolerancePx;
      const effectiveTimeMagnetEnabled = modifiers?.ctrlOrMetaKey
        ? !drawingOptions.timeMagnetEnabled
        : (baseOptions.magnetMode === "off" ? false : drawingOptions.timeMagnetEnabled);
      applyActiveTrendLineDrag({
        drag,
        point,
        paneFrames: resolvePaneFrames(layout, paneFrames),
        getById: (id) => deps.getDrawingById(id),
        primaryPriceScale: deps.getPrimaryPriceScale(),
        getSecondaryPriceScale: deps.getSecondaryPriceScale,
        drawingOptions: {
          magnetGuideVisible: baseOptions.magnetGuideVisible,
          timeMagnetGuideVisible: baseOptions.timeMagnetGuideVisible,
        },
        resolveSnappedTime: (localX) =>
          resolveSnappedDrawingTime(
            localX,
            deps.getAxisBars(),
            deps.getTimeScale(),
            effectiveTimeMagnetEnabled,
            drawingOptions.timeMagnetPolicy,
            effectiveMode === "strong" ? Number.POSITIVE_INFINITY : drawingOptions.timeMagnetTolerancePx,
          ),
        resolveSnappedPrice: (localX, localY, _drawing, priceScale) =>
          resolveSnappedDrawingPrice(
            localX,
            localY,
            deps.getBarSequence(),
            priceScale,
            deps.getTimeScale(),
            effectiveMagnetEnabled,
            effectiveTolerancePx,
            drawingOptions.magnetSources,
          ),
        clearDrawingSnapGuide: deps.clearDrawingSnapGuide,
        setDrawingSnapGuide: deps.setDrawingSnapGuide,
      });
    },
  };
}
