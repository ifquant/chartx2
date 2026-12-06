import { describe, expect, it } from "vitest";
import {
  buildStrategyTesterCurveGeometry,
  resolveStrategyTesterMessages,
  STRATEGY_TESTER_MESSAGES_BY_LOCALE,
} from "../../src/lib/public/strategy-tester";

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

  it("resolves multilingual labels for zh-CN, en-US, and host overrides", () => {
    const en = resolveStrategyTesterMessages("en-US");
    const zh = resolveStrategyTesterMessages("zh-CN");
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(STRATEGY_TESTER_MESSAGES_BY_LOCALE)).toEqual(["en-US", "zh-CN"]);
    expect(en.summaryHeading).toBe("Summary");
    expect(en.equityCurveHeading).toBe("Equity Curve");
    expect(zh.summaryHeading).toBe("绩效概览");
    expect(zh.equityCurveHeading).toBe("权益与回撤曲线");
    expect(zh.sideColumn).toBe("方向");
    expect(zh.pnlColumn).toBe("盈亏");
    expect(zh.sideLong).toBe("多");
    expect(zh.sideShort).toBe("空");
    const custom = resolveStrategyTesterMessages("zh-CN", { summaryHeading: "核心指标" });
    expect(custom.summaryHeading).toBe("核心指标");
    expect(custom.tradesHeading).toBe("成交明细");
  });
});
