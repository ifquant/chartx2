import { TimeScale, type Logical } from "../model";

type AxisBar = {
  time: number;
  index: number;
};

export function resolveLogicalIndexFromSortedAxis(
  time: number,
  length: number,
  getTimeAt: (pos: number) => number,
  getIndexAt: (pos: number) => number,
): number | null {
  if (length === 0 || !Number.isFinite(time)) {
    return null;
  }
  if (length === 1) {
    return getIndexAt(0);
  }
  const firstTime = getTimeAt(0);
  const firstIndex = getIndexAt(0);
  const lastTime = getTimeAt(length - 1);
  const lastIndex = getIndexAt(length - 1);
  if (time <= firstTime) {
    if (time === firstTime) {
      return firstIndex;
    }
    const step = Math.max(1, getTimeAt(1) - firstTime);
    const indexStep = getIndexAt(1) - firstIndex || 1;
    return firstIndex + ((time - firstTime) / step) * indexStep;
  }
  if (time >= lastTime) {
    if (time === lastTime) {
      return lastIndex;
    }
    // Median of up to last 16 positive deltas prevents overnight gaps from skewing extrapolation.
    const deltas: number[] = [];
    const startIdx = Math.max(1, length - 16);
    for (let i = startIdx; i < length; i += 1) {
      const d = getTimeAt(i) - getTimeAt(i - 1);
      if (d > 0) {
        deltas.push(d);
      }
    }
    deltas.sort((a, b) => a - b);
    const step = deltas.length > 0 ? deltas[deltas.length >>> 1]! : 60;
    return lastIndex + (time - lastTime) / Math.max(1, step);
  }

  let lo = 0;
  let hi = length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (getTimeAt(mid) <= time) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const prevTime = getTimeAt(lo);
  const nextTime = getTimeAt(hi);
  const prevIndex = getIndexAt(lo);
  const nextIndex = getIndexAt(hi);
  if (nextTime <= prevTime) {
    return prevIndex;
  }
  const ratio = (time - prevTime) / (nextTime - prevTime);
  return prevIndex + (nextIndex - prevIndex) * ratio;
}

export function resolveAxisLogicalIndexForTime(
  time: number,
  axisBars: readonly AxisBar[],
): number | null {
  return resolveLogicalIndexFromSortedAxis(
    time,
    axisBars.length,
    (pos) => axisBars[pos]!.time,
    (pos) => axisBars[pos]!.index,
  );
}

export function resolveDrawingTimeCoordinate(
  time: number,
  axisBars: readonly AxisBar[],
  timeScale: TimeScale,
): number {
  const logical = resolveAxisLogicalIndexForTime(time, axisBars);
  if (logical === null) {
    return 0;
  }
  return timeScale.logicalToCoordinate(logical as Logical);
}

export function distanceToLineSegment(
  pointX: number,
  pointY: number,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): number {
  const dx = endX - startX;
  const dy = endY - startY;
  if (dx === 0 && dy === 0) {
    return Math.hypot(pointX - startX, pointY - startY);
  }

  const t = clamp(((pointX - startX) * dx + (pointY - startY) * dy) / (dx * dx + dy * dy), 0, 1);
  const projectionX = startX + dx * t;
  const projectionY = startY + dy * t;
  return Math.hypot(pointX - projectionX, pointY - projectionY);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
