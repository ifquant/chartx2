import { describe, expect, it } from "vitest";

import { TimeScale, type TimePointIndex } from "../../src/lib/internal/model";
import {
  distanceToLineSegment,
  resolveAxisLogicalIndexForTime,
  resolveDrawingTimeCoordinate,
} from "../../src/lib/internal/views/chart-drawing-geometry";
import { resolveDrawingLogicalIndexForTime } from "../../src/lib/index";

describe("chart drawing geometry helpers", () => {
  it("interpolates drawing time coordinates across axis bars", () => {
    const scale = new TimeScale();
    scale.applyOptions({
      width: 100,
      barSpacing: 10,
      pointCount: 3,
    });

    const x = resolveDrawingTimeCoordinate(2.5, [
      { time: 1, index: 0 as TimePointIndex },
      { time: 2, index: 1 as TimePointIndex },
      { time: 3, index: 2 as TimePointIndex },
    ], scale);

    expect(x).toBe(95);
  });

  it("matches public resolveDrawingLogicalIndexForTime on future and past out-of-range anchors (N-19)", () => {
    const times = [1000, 1300, 1600, 1900, 2200];
    const axisBars = times.map((time, idx) => ({ time, index: idx as TimePointIndex }));
    const scale = new TimeScale();
    scale.applyOptions({ width: 200, barSpacing: 10, pointCount: times.length });

    const futureTime = 2200 + 5 * 300; // 5 bars past last bar
    const canvasIdx = resolveAxisLogicalIndexForTime(futureTime, axisBars);
    const publicIdx = resolveDrawingLogicalIndexForTime(futureTime, times);
    expect(canvasIdx).toBeCloseTo(9, 6);
    expect(publicIdx).toBeCloseTo(canvasIdx!, 9);

    // Canvas coordinate matches logicalToCoordinate(publicIdx) verbatim (zero Canvas vs evaluator drift)
    expect(resolveDrawingTimeCoordinate(futureTime, axisBars, scale)).toBeCloseTo(
      scale.logicalToCoordinate(publicIdx! as never),
      6,
    );
  });

  it("measures line-segment distance through the shared geometry helper", () => {
    expect(distanceToLineSegment(5, 5, 0, 0, 10, 0)).toBe(5);
    expect(distanceToLineSegment(5, 0, 0, 0, 10, 0)).toBe(0);
  });
});
