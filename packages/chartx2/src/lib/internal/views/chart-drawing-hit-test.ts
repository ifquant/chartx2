import type { PaneFrame, PriceScale, TimeScale, TimePointIndex } from "../model";
import {
  distanceToLineSegment,
  resolveDrawingTimeCoordinate,
} from "./chart-drawing-geometry";
import { resolveActivePane, resolveLocalPanePoint } from "./chart-layout-geometry";

type PanePoint = {
  x: number;
  y: number;
};

type DrawingShape =
  | "trend-line"
  | "ray"
  | "extended-line"
  | "vertical-line"
  | "fib-retracement"
  | "parallel-channel"
  | "rectangle"
  | "long-position"
  | "short-position"
  | "text-annotation";

type HorizontalLineDrawing = {
  id: string;
  kind: "horizontal-line";
  paneId: string;
  visible: boolean;
  locked?: boolean;
  line: {
    price: number;
  };
};

type TrendLineDrawing = {
  id: string;
  kind: "trend-line";
  paneId: string;
  visible: boolean;
  locked?: boolean;
  shape?: DrawingShape;
  startTime: number;
  startPrice: number;
  endTime: number;
  endPrice: number;
  fibLevels?: readonly number[];
  channelOffsetPrice?: number;
  targetPrice?: number;
  stopPrice?: number;
  text?: string;
};

type DrawingDescriptor = HorizontalLineDrawing | TrendLineDrawing;

type DrawingDragState = {
  drawingId: string;
  handle: "start" | "end" | "aux" | "move";
};

type AxisBar = {
  time: number;
  index: TimePointIndex;
};

const DEFAULT_FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1] as const;

export function resolveHitDrawing<Drawing extends DrawingDescriptor>(
  params: {
    point: PanePoint;
    paneFrames: readonly PaneFrame[];
    primaryPriceScale: PriceScale;
    getSecondaryPriceScale(paneId: string): PriceScale | undefined;
    axisBars: readonly AxisBar[];
    timeScale: TimeScale;
    drawingsForPane(paneId: string): readonly Drawing[];
    hitTolerance: number;
  },
): Drawing | null {
  const activePane = resolveActivePane(params.paneFrames, params.point.y);
  if (activePane === null) {
    return null;
  }
  const localPoint = resolveLocalPanePoint(activePane, params.point);
  if (localPoint === null) {
    return null;
  }
  const priceScale = activePane.kind === "primary"
    ? params.primaryPriceScale
    : params.getSecondaryPriceScale(activePane.id);
  if (priceScale === undefined) {
    return null;
  }

  let best: { drawing: Drawing; distance: number } | null = null;
  for (const drawing of params.drawingsForPane(activePane.id)) {
    if (!drawing.visible) {
      continue;
    }
    const distance = drawingHitDistance(localPoint, drawing, params.axisBars, params.timeScale, priceScale);
    if (distance === null || distance > params.hitTolerance) {
      continue;
    }
    if (best === null || distance < best.distance) {
      best = { drawing, distance };
    }
  }

  return best?.drawing ?? null;
}

export function resolveSelectedTrendLineDragHandle(
  params: {
    point: PanePoint;
    paneFrames: readonly PaneFrame[];
    selectedDrawing: DrawingDescriptor | null;
    primaryPriceScale: PriceScale;
    getSecondaryPriceScale(paneId: string): PriceScale | undefined;
    axisBars: readonly AxisBar[];
    timeScale: TimeScale;
    hitTolerance: number;
  },
): DrawingDragState | null {
  const drawing = params.selectedDrawing;
  if (drawing === null || !drawing.visible || drawing.locked === true) {
    return null;
  }

  const activePane = resolveActivePane(params.paneFrames, params.point.y);
  if (activePane === null || activePane.id !== drawing.paneId) {
    return null;
  }
  const localPoint = resolveLocalPanePoint(activePane, params.point);
  if (localPoint === null) {
    return null;
  }

  const priceScale = activePane.kind === "primary"
    ? params.primaryPriceScale
    : params.getSecondaryPriceScale(activePane.id);
  if (priceScale === undefined) {
    return null;
  }

  if (drawing.kind === "horizontal-line") {
    const y = priceScale.priceToCoordinate(drawing.line.price);
    if (y !== null && Math.abs(localPoint.y - y) <= params.hitTolerance) {
      return { drawingId: drawing.id, handle: "move" };
    }
    return null;
  }

  const shape: DrawingShape = drawing.shape ?? "trend-line";
  const startX = resolveDrawingTimeCoordinate(drawing.startTime, params.axisBars, params.timeScale);
  const endX = resolveDrawingTimeCoordinate(drawing.endTime, params.axisBars, params.timeScale);
  const startY = priceScale.priceToCoordinate(drawing.startPrice);
  const endY = priceScale.priceToCoordinate(drawing.endPrice);
  if (startY === null || endY === null) {
    return null;
  }

  if (shape === "vertical-line") {
    if (Math.abs(localPoint.x - startX) <= params.hitTolerance) {
      return { drawingId: drawing.id, handle: "move" };
    }
    return null;
  }

  if (shape === "text-annotation") {
    const boxW = Math.max(48, ((drawing.text ?? "").length || 3) * 10 + 16);
    if (
      localPoint.x >= startX - params.hitTolerance
      && localPoint.x <= startX + boxW + params.hitTolerance
      && Math.abs(localPoint.y - startY) <= 14 + params.hitTolerance * 0.5
    ) {
      return { drawingId: drawing.id, handle: "move" };
    }
    return null;
  }

  if (shape === "long-position" || shape === "short-position") {
    const isLong = shape === "long-position";
    const entryPrice = drawing.startPrice;
    const fallbackStep = Math.max(1, Math.abs(entryPrice) * 0.012);
    const targetPrice = drawing.targetPrice ?? (isLong ? entryPrice + fallbackStep * 2 : entryPrice - fallbackStep * 2);
    const stopPrice = drawing.stopPrice ?? (isLong ? entryPrice - fallbackStep : entryPrice + fallbackStep);
    const targetY = priceScale.priceToCoordinate(targetPrice);
    const stopY = priceScale.priceToCoordinate(stopPrice);
    const left = Math.min(startX, endX);
    const right = left + Math.max(64, Math.abs(endX - startX));
    if (targetY !== null && Math.hypot(localPoint.x - right, localPoint.y - targetY) <= params.hitTolerance) {
      return { drawingId: drawing.id, handle: "end" };
    }
    if (stopY !== null && Math.hypot(localPoint.x - right, localPoint.y - stopY) <= params.hitTolerance) {
      return { drawingId: drawing.id, handle: "aux" };
    }
    if (Math.hypot(localPoint.x - left, localPoint.y - startY) <= params.hitTolerance) {
      return { drawingId: drawing.id, handle: "start" };
    }
    if (localPoint.x >= left && localPoint.x <= right) {
      if (targetY !== null && Math.abs(localPoint.y - targetY) <= params.hitTolerance) {
        return { drawingId: drawing.id, handle: "end" };
      }
      if (stopY !== null && Math.abs(localPoint.y - stopY) <= params.hitTolerance) {
        return { drawingId: drawing.id, handle: "aux" };
      }
      if (Math.abs(localPoint.y - startY) <= params.hitTolerance) {
        return { drawingId: drawing.id, handle: "start" };
      }
    }
    return null;
  }

  if (shape === "parallel-channel") {
    const defaultOffset = Math.max(1, Math.abs(drawing.endPrice - drawing.startPrice) * 0.45);
    const offsetPrice = drawing.channelOffsetPrice ?? defaultOffset;
    const startY2 = priceScale.priceToCoordinate(drawing.startPrice + offsetPrice);
    const endY2 = priceScale.priceToCoordinate(drawing.endPrice + offsetPrice);
    if (startY2 !== null && endY2 !== null) {
      const auxX = (startX + endX) * 0.5;
      const auxY = (startY2 + endY2) * 0.5;
      if (
        Math.hypot(localPoint.x - auxX, localPoint.y - auxY) <= params.hitTolerance
        || distanceToLineSegment(localPoint.x, localPoint.y, startX, startY2, endX, endY2) <= params.hitTolerance
      ) {
        return { drawingId: drawing.id, handle: "aux" };
      }
    }
  }

  const startDistance = Math.hypot(localPoint.x - startX, localPoint.y - startY);
  const endDistance = Math.hypot(localPoint.x - endX, localPoint.y - endY);
  if (startDistance <= params.hitTolerance) {
    return { drawingId: drawing.id, handle: "start" };
  }
  if (endDistance <= params.hitTolerance) {
    return { drawingId: drawing.id, handle: "end" };
  }

  const shapeDistance = drawingHitDistance(localPoint, drawing, params.axisBars, params.timeScale, priceScale);
  if (shapeDistance !== null && shapeDistance <= params.hitTolerance) {
    return {
      drawingId: drawing.id,
      handle: startDistance <= endDistance ? "start" : "end",
    };
  }

  return null;
}

function distanceToRayOrLine(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  extendLeft: boolean,
  extendRight: boolean,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return Math.hypot(px - x1, py - y1);
  }
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  if (!extendLeft) t = Math.max(0, t);
  if (!extendRight) t = Math.min(1, t);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function drawingHitDistance(
  point: PanePoint,
  drawing: DrawingDescriptor,
  axisBars: readonly AxisBar[],
  timeScale: TimeScale,
  priceScale: PriceScale,
): number | null {
  if (drawing.kind === "horizontal-line") {
    const y = priceScale.priceToCoordinate(drawing.line.price);
    return y === null ? null : Math.abs(point.y - y);
  }

  const shape: DrawingShape = drawing.shape ?? "trend-line";
  const startX = resolveDrawingTimeCoordinate(drawing.startTime, axisBars, timeScale);
  const endX = resolveDrawingTimeCoordinate(drawing.endTime, axisBars, timeScale);
  const startY = priceScale.priceToCoordinate(drawing.startPrice);
  const endY = priceScale.priceToCoordinate(drawing.endPrice);
  if (startY === null || endY === null) {
    return null;
  }

  if (shape === "vertical-line") {
    return Math.abs(point.x - startX);
  }

  if (shape === "text-annotation") {
    const boxW = Math.max(48, ((drawing.text ?? "").length || 3) * 10 + 16);
    const dx = point.x < startX ? startX - point.x : point.x > startX + boxW ? point.x - (startX + boxW) : 0;
    const dy = Math.max(0, Math.abs(point.y - startY) - 11);
    return Math.hypot(dx, dy);
  }

  if (shape === "ray") {
    return distanceToRayOrLine(point.x, point.y, startX, startY, endX, endY, false, true);
  }

  if (shape === "extended-line") {
    return distanceToRayOrLine(point.x, point.y, startX, startY, endX, endY, true, true);
  }

  if (shape === "rectangle") {
    const left = Math.min(startX, endX);
    const right = Math.max(startX, endX);
    const top = Math.min(startY, endY);
    const bottom = Math.max(startY, endY);
    const dTop = distanceToLineSegment(point.x, point.y, left, top, right, top);
    const dBottom = distanceToLineSegment(point.x, point.y, left, bottom, right, bottom);
    const dLeft = distanceToLineSegment(point.x, point.y, left, top, left, bottom);
    const dRight = distanceToLineSegment(point.x, point.y, right, top, right, bottom);
    return Math.min(dTop, dBottom, dLeft, dRight);
  }

  if (shape === "fib-retracement") {
    const levels = drawing.fibLevels && drawing.fibLevels.length >= 2 ? drawing.fibLevels : DEFAULT_FIB_LEVELS;
    const left = Math.min(startX, endX);
    const right = left + Math.max(48, Math.abs(endX - startX));
    const priceDiff = drawing.endPrice - drawing.startPrice;
    let best = distanceToLineSegment(point.x, point.y, startX, startY, endX, endY);
    for (const level of levels) {
      const y = priceScale.priceToCoordinate(drawing.endPrice - priceDiff * level);
      if (y === null) continue;
      best = Math.min(best, distanceToLineSegment(point.x, point.y, left, y, right, y));
    }
    return best;
  }

  if (shape === "parallel-channel") {
    const defaultOffset = Math.max(1, Math.abs(drawing.endPrice - drawing.startPrice) * 0.45);
    const offsetPrice = drawing.channelOffsetPrice ?? defaultOffset;
    const startY2 = priceScale.priceToCoordinate(drawing.startPrice + offsetPrice);
    const endY2 = priceScale.priceToCoordinate(drawing.endPrice + offsetPrice);
    let best = distanceToLineSegment(point.x, point.y, startX, startY, endX, endY);
    if (startY2 !== null && endY2 !== null) {
      best = Math.min(
        best,
        distanceToLineSegment(point.x, point.y, startX, startY2, endX, endY2),
        distanceToLineSegment(point.x, point.y, startX, (startY + startY2) * 0.5, endX, (endY + endY2) * 0.5),
      );
    }
    return best;
  }

  if (shape === "long-position" || shape === "short-position") {
    const isLong = shape === "long-position";
    const entryPrice = drawing.startPrice;
    const fallbackStep = Math.max(1, Math.abs(entryPrice) * 0.012);
    const targetPrice = drawing.targetPrice ?? (isLong ? entryPrice + fallbackStep * 2 : entryPrice - fallbackStep * 2);
    const stopPrice = drawing.stopPrice ?? (isLong ? entryPrice - fallbackStep : entryPrice + fallbackStep);
    const targetY = priceScale.priceToCoordinate(targetPrice);
    const stopY = priceScale.priceToCoordinate(stopPrice);
    const left = Math.min(startX, endX);
    const right = left + Math.max(64, Math.abs(endX - startX));
    let best = distanceToLineSegment(point.x, point.y, left, startY, right, startY);
    if (targetY !== null) {
      best = Math.min(best, distanceToLineSegment(point.x, point.y, left, targetY, right, targetY));
    }
    if (stopY !== null) {
      best = Math.min(best, distanceToLineSegment(point.x, point.y, left, stopY, right, stopY));
    }
    if (targetY !== null && stopY !== null) {
      const minY = Math.min(startY, targetY, stopY);
      const maxY = Math.max(startY, targetY, stopY);
      if (point.x >= left && point.x <= right && point.y >= minY && point.y <= maxY) {
        return Math.min(best, 4);
      }
    }
    return best;
  }

  return distanceToLineSegment(point.x, point.y, startX, startY, endX, endY);
}
