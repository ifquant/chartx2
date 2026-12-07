import type { PaneFrame, PriceScale, TimePointIndex, TimeScale } from "../model";

import {
  applyTrendLineDrag,
} from "./chart-drawing-drag";
import {
  requireDrawingByApi,
  removeDrawing,
  removeSelectedDrawing,
  selectDrawing,
} from "./chart-drawing-session";
import {
  resolveSelectedTrendLineDragHandle,
} from "./chart-drawing-hit-test";
import {
  type DrawingDragState,
  type DrawingSnapGuideState,
} from "./chart-view-state";

type PanePoint = {
  x: number;
  y: number;
};

type ChartDrawingDescriptor<Api = unknown> = {
  id: string;
  kind: "horizontal-line" | "trend-line";
  paneId: string;
  visible: boolean;
  locked?: boolean;
  externalId?: string;
  api: Api;
};

type HorizontalLineDrawing<Api = unknown> = ChartDrawingDescriptor<Api> & {
  kind: "horizontal-line";
  line: {
    price: number;
    color?: string;
  };
};

type TrendLineDrawing<Api = unknown> = ChartDrawingDescriptor<Api> & {
  kind: "trend-line";
  color: string;
  shape?: string;
  startTime: number;
  startPrice: number;
  endTime: number;
  endPrice: number;
  channelOffsetPrice?: number;
  targetPrice?: number;
  stopPrice?: number;
};

export function requireActiveDrawingByApi<Api, Drawing extends ChartDrawingDescriptor<Api>>(
  api: Api,
  deps: {
    getByApi(nextApi: Api): Drawing | undefined;
  },
): Drawing {
  return requireDrawingByApi(api, deps);
}

export function selectActiveDrawing<Drawing extends ChartDrawingDescriptor>(
  params: {
    selectedDrawingId: string | null;
    nextId: string | null;
    shouldRender: boolean;
    getById(id: string): Drawing | undefined;
    getPaneIndex(paneId: string): number;
    notifySelectionChange(selection: {
      id: string;
      kind: "horizontal-line" | "trend-line";
      paneIndex: number;
    } | null): void;
    render(): void;
    setSelectedDrawingId(id: string | null): void;
  },
): void {
  params.setSelectedDrawingId(selectDrawing(params));
}

export function removeActiveDrawing<Api, Drawing extends ChartDrawingDescriptor<Api>>(
  params: {
    api: Api;
    selectedDrawingId: string | null;
    removeByApi(nextApi: Api): Drawing | undefined;
    clearSelection(shouldRender: boolean): void;
    render(): void;
  },
): void {
  removeDrawing({
    api: params.api,
    selectedDrawingId: params.selectedDrawingId,
    registry: {
      removeByApi: params.removeByApi,
    },
    clearSelection: params.clearSelection,
    render: params.render,
  });
}

export function removeSelectedActiveDrawing<Drawing extends ChartDrawingDescriptor>(
  params: {
    selectedDrawingId: string | null;
    getById(id: string): Drawing | undefined;
    clearSelection(shouldRender: boolean): void;
    removeByApi(api: Drawing["api"]): void;
    render(): void;
  },
): void {
  removeSelectedDrawing(params);
}

export function resolveSelectedTrendLineDrag<Drawing extends HorizontalLineDrawing | TrendLineDrawing>(
  params: {
    point: PanePoint;
    paneFrames: readonly PaneFrame[];
    selectedDrawingId: string | null;
    getById(id: string): Drawing | undefined;
    primaryPriceScale: PriceScale;
    getSecondaryPriceScale(paneId: string): PriceScale | undefined;
    axisBars: readonly { time: number; index: TimePointIndex }[];
    timeScale: TimeScale;
    hitTolerance: number;
  },
): DrawingDragState | null {
  const selectedDrawing =
    params.selectedDrawingId === null
      ? null
      : (params.getById(params.selectedDrawingId) ?? null);
  return resolveSelectedTrendLineDragHandle({
    point: params.point,
    paneFrames: params.paneFrames,
    selectedDrawing: selectedDrawing as never,
    primaryPriceScale: params.primaryPriceScale,
    getSecondaryPriceScale: params.getSecondaryPriceScale,
    axisBars: params.axisBars,
    timeScale: params.timeScale,
    hitTolerance: params.hitTolerance,
  });
}

export function applyActiveTrendLineDrag<Drawing extends HorizontalLineDrawing | TrendLineDrawing>(
  params: {
    drag: DrawingDragState;
    point: PanePoint;
    paneFrames: readonly PaneFrame[];
    getById(id: string): Drawing | undefined;
    primaryPriceScale: PriceScale;
    getSecondaryPriceScale(paneId: string): PriceScale | undefined;
    drawingOptions: {
      magnetGuideVisible: boolean;
      timeMagnetGuideVisible: boolean;
    };
    resolveSnappedTime(localX: number, drawing: Drawing): { time: number; snapped: boolean };
    resolveSnappedPrice(
      localX: number,
      localY: number,
      drawing: Drawing,
      priceScale: PriceScale,
    ): {
      price: number;
      snapped: boolean;
      source: "open" | "high" | "low" | "close";
    } | null;
    clearDrawingSnapGuide(): void;
    setDrawingSnapGuide(guide: DrawingSnapGuideState | null): void;
  },
): void {
  const drawing = params.getById(params.drag.drawingId);
  if (drawing === undefined || drawing.locked === true) {
    params.clearDrawingSnapGuide();
    return;
  }

  if (drawing.kind === "horizontal-line") {
    const paneFrame = params.paneFrames.find((entry) => entry.id === drawing.paneId);
    if (paneFrame === undefined) {
      params.clearDrawingSnapGuide();
      return;
    }
    const localY = params.point.y - paneFrame.top;
    const priceScale = paneFrame.kind === "primary"
      ? params.primaryPriceScale
      : params.getSecondaryPriceScale(paneFrame.id);
    if (priceScale === undefined) {
      params.clearDrawingSnapGuide();
      return;
    }
    const nextPrice = params.resolveSnappedPrice(params.point.x, localY, drawing, priceScale);
    if (nextPrice === null) {
      params.clearDrawingSnapGuide();
      return;
    }
    drawing.line.price = nextPrice.price;
    params.setDrawingSnapGuide(
      params.drawingOptions.magnetGuideVisible && nextPrice.snapped
        ? {
            paneId: drawing.paneId,
            color: drawing.line.color ?? "#38bdf8",
            price: nextPrice.price,
            source: nextPrice.source,
            time: null,
          }
        : null,
    );
    return;
  }

  const nextState = applyTrendLineDrag({
    drag: params.drag,
    point: params.point,
    paneFrames: params.paneFrames,
    drawing,
    primaryPriceScale: params.primaryPriceScale,
    getSecondaryPriceScale: params.getSecondaryPriceScale,
    drawingOptions: params.drawingOptions,
    resolveSnappedTime: (localX, nextDrawing) => params.resolveSnappedTime(localX, nextDrawing as Drawing),
    resolveSnappedPrice: (localX, localY, nextDrawing, priceScale) =>
      params.resolveSnappedPrice(localX, localY, nextDrawing as Drawing, priceScale),
  });

  params.setDrawingSnapGuide(nextState.snapGuide);
  if (nextState.nextDrawing === null) {
    return;
  }

  drawing.startTime = nextState.nextDrawing.startTime;
  drawing.startPrice = nextState.nextDrawing.startPrice;
  drawing.endTime = nextState.nextDrawing.endTime;
  drawing.endPrice = nextState.nextDrawing.endPrice;
  if (nextState.nextDrawing.channelOffsetPrice !== undefined) {
    drawing.channelOffsetPrice = nextState.nextDrawing.channelOffsetPrice;
  }
  if (nextState.nextDrawing.targetPrice !== undefined) {
    drawing.targetPrice = nextState.nextDrawing.targetPrice;
  }
  if (nextState.nextDrawing.stopPrice !== undefined) {
    drawing.stopPrice = nextState.nextDrawing.stopPrice;
  }
}
