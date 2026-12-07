import type { PaneFrame, PriceScale } from "../model";
import { resolveLocalPanePoint } from "./chart-layout-geometry";

type PanePoint = {
  x: number;
  y: number;
};

type DrawingDragHandle = "start" | "end" | "aux" | "move";

type DrawingDragState = {
  drawingId: string;
  handle: DrawingDragHandle;
};

type TrendLineDrawing = {
  id: string;
  kind: "trend-line";
  paneId: string;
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

type DrawingSnapGuideState = {
  paneId: string;
  color: string;
  price: number | null;
  source: "open" | "high" | "low" | "close" | null;
  time: number | null;
};

type ResolvedDrawingTime = {
  time: number;
  snapped: boolean;
};

type ResolvedDrawingPrice = {
  price: number;
  snapped: boolean;
  source: "open" | "high" | "low" | "close";
} | null;

type DrawingOptions = {
  magnetGuideVisible: boolean;
  timeMagnetGuideVisible: boolean;
};

export function applyTrendLineDrag(
  params: {
    drag: DrawingDragState;
    point: PanePoint;
    paneFrames: readonly PaneFrame[];
    drawing: TrendLineDrawing | null;
    primaryPriceScale: PriceScale;
    getSecondaryPriceScale(paneId: string): PriceScale | undefined;
    drawingOptions: DrawingOptions;
    resolveSnappedTime(localX: number, drawing: TrendLineDrawing): ResolvedDrawingTime;
    resolveSnappedPrice(localX: number, localY: number, drawing: TrendLineDrawing, priceScale: PriceScale): ResolvedDrawingPrice;
  },
): {
  nextDrawing: TrendLineDrawing | null;
  snapGuide: DrawingSnapGuideState | null;
} {
  const drawing = params.drawing;
  if (drawing === null) {
    return {
      nextDrawing: null,
      snapGuide: null,
    };
  }

  const paneFrame = params.paneFrames.find((entry) => entry.id === drawing.paneId);
  if (paneFrame === undefined) {
    return {
      nextDrawing: null,
      snapGuide: null,
    };
  }
  const localPoint = resolveLocalPanePoint(paneFrame, params.point);
  if (localPoint === null) {
    return {
      nextDrawing: null,
      snapGuide: null,
    };
  }

  const priceScale = paneFrame.kind === "primary"
    ? params.primaryPriceScale
    : params.getSecondaryPriceScale(paneFrame.id);
  if (priceScale === undefined) {
    return {
      nextDrawing: null,
      snapGuide: null,
    };
  }

  const nextTime = params.resolveSnappedTime(localPoint.x, drawing);
  const nextPrice = params.resolveSnappedPrice(localPoint.x, localPoint.y, drawing, priceScale);
  if (nextPrice === null) {
    return {
      nextDrawing: null,
      snapGuide: null,
    };
  }

  const showGuide =
    (params.drawingOptions.magnetGuideVisible && nextPrice.snapped)
    || (params.drawingOptions.timeMagnetGuideVisible && nextTime.snapped);

  const nextDrawing = { ...drawing };
  const shape = drawing.shape ?? "trend-line";

  if (params.drag.handle === "move" && (shape === "vertical-line" || shape === "text-annotation")) {
    nextDrawing.startTime = nextTime.time;
    nextDrawing.endTime = nextTime.time;
    nextDrawing.startPrice = nextPrice.price;
    nextDrawing.endPrice = nextPrice.price;
  } else if (shape === "parallel-channel" && params.drag.handle === "aux") {
    const midBasePrice = (drawing.startPrice + drawing.endPrice) * 0.5;
    nextDrawing.channelOffsetPrice = nextPrice.price - midBasePrice;
  } else if (shape === "long-position" || shape === "short-position") {
    if (params.drag.handle === "start") {
      nextDrawing.startTime = nextTime.time;
      nextDrawing.startPrice = nextPrice.price;
    } else if (params.drag.handle === "end") {
      nextDrawing.endTime = nextTime.time;
      nextDrawing.targetPrice = nextPrice.price;
      nextDrawing.endPrice = nextPrice.price;
    } else if (params.drag.handle === "aux") {
      nextDrawing.endTime = nextTime.time;
      nextDrawing.stopPrice = nextPrice.price;
    }
  } else if (params.drag.handle === "start") {
    nextDrawing.startTime = nextTime.time;
    nextDrawing.startPrice = nextPrice.price;
  } else {
    nextDrawing.endTime = nextTime.time;
    nextDrawing.endPrice = nextPrice.price;
  }

  return {
    nextDrawing,
    snapGuide: showGuide
      ? {
          paneId: drawing.paneId,
          price: nextPrice.snapped ? nextPrice.price : null,
          color: drawing.color,
          source: nextPrice.snapped ? nextPrice.source : null,
          time: params.drawingOptions.timeMagnetGuideVisible && nextTime.snapped ? nextTime.time : null,
        }
      : null,
  };
}
