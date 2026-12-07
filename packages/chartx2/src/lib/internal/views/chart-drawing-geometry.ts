import { TimeScale, type Logical } from "../model";

type AxisBar = {
  time: number;
  index: number;
};

export function resolveAxisLogicalIndexForTime(
  time: number,
  axisBars: readonly AxisBar[],
): number | null {
  const n = axisBars.length;
  if (n === 0 || !Number.isFinite(time)) {
    return null;
  }
  if (n === 1) {
    return axisBars[0]!.index;
  }
  const first = axisBars[0]!;
  const last = axisBars[n - 1]!;
  if (time <= first.time) {
    if (time === first.time) {
      return first.index;
    }
    const step = Math.max(1, axisBars[1]!.time - first.time);
    const indexStep = axisBars[1]!.index - first.index || 1;
    return first.index + ((time - first.time) / step) * indexStep;
  }
  if (time >= last.time) {
    if (time === last.time) {
      return last.index;
    }
    // Median of up to last 16 positive deltas prevents overnight gaps from skewing extrapolation.
    const deltas: number[] = [];
    const startIdx = Math.max(1, n - 16);
    for (let i = startIdx; i < n; i += 1) {
      const d = axisBars[i]!.time - axisBars[i - 1]!.time;
      if (d > 0) {
        deltas.push(d);
      }
    }
    deltas.sort((a, b) => a - b);
    const step = deltas.length > 0 ? deltas[deltas.length >>> 1]! : 60;
    return last.index + (time - last.time) / Math.max(1, step);
  }

  let lo = 0;
  let hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (axisBars[mid]!.time <= time) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const previous = axisBars[lo]!;
  const next = axisBars[hi]!;
  if (next.time <= previous.time) {
    return previous.index;
  }
  const ratio = (time - previous.time) / (next.time - previous.time);
  return previous.index + (next.index - previous.index) * ratio;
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
