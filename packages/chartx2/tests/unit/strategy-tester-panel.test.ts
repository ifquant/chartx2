import { describe, expect, it } from "vitest";
import { buildStrategyTesterCurveGeometry } from "../../src/lib/public/strategy-tester";

describe("StrategyTesterPanel SVG equity & drawdown curves", () => {
  it("computes equity polyline and underwater drawdown area paths from equity points", () => {
    const geom = buildStrategyTesterCurveGeometry([
      { id: "p1", timeLabel: "09:00", equityLabel: "500000", value: 500_000 },
      { id: "p2", timeLabel: "10:00", equityLabel: "510000", value: 510_000 },
      { id: "p3", timeLabel: "11:00", equityLabel: "499800", value: 499_800 },
      { id: "p4", timeLabel: "14:00", equityLabel: "515000", value: 515_000 },
    ]);

    expect(geom.equityPath.startsWith("M ")).toBe(true);
    expect(geom.equityAreaPath.endsWith(" Z")).toBe(true);
    expect(geom.drawdownAreaPath.endsWith(" Z")).toBe(true);
    expect(geom.maxDrawdownRatio).toBeCloseTo(0.02, 4);
  });

  it("honors explicit drawdown values when supplied by the strategy engine", () => {
    const geom = buildStrategyTesterCurveGeometry([
      { id: "p1", timeLabel: "t1", equityLabel: "500000", value: 500_000, drawdown: 0 },
      { id: "p2", timeLabel: "t2", equityLabel: "490000", value: 490_000, drawdown: 0.045 },
    ]);
    expect(geom.maxDrawdownRatio).toBeCloseTo(0.045, 5);
  });

  it("handles empty series safely", () => {
    const geom = buildStrategyTesterCurveGeometry([]);
    expect(geom.equityPath).toBe("");
    expect(geom.drawdownAreaPath).toBe("");
    expect(geom.maxDrawdownRatio).toBe(0);
  });
});
