import { describe, expect, it } from "vitest";
import {
  buildDualRunDiffOverlayArtifacts,
  buildSteppedStopOverlayArtifacts,
  buildStrategyTesterPanelModel,
  compareSubSecondEventKey,
  createSubSecondTimelineMapper,
  formatSubSecondTimestamp,
  resolveSubSecondCrosshairSnapshot,
  subSecondEventKeyId,
  type DualRunDiffOverlay,
  type SteppedStopSeries,
  type SubSecondEventKey,
} from "../../src/lib/core";

describe("subsecond-diagnostics public contract", () => {
  it("disambiguates multiple 500ms and same-millisecond events via (timestampMs, eventSeq) and syncs crosshair", () => {
    // Three events inside the EXACT SAME integer second (10:00:00), two in the exact same millisecond!
    const baseMs = Date.UTC(2026, 11, 13, 2, 0, 0, 0); // 10:00:00.000 CST
    const k1: SubSecondEventKey = { timestampMs: baseMs, eventSeq: 1 };
    const k2: SubSecondEventKey = { timestampMs: baseMs, eventSeq: 2 };
    const k3: SubSecondEventKey = { timestampMs: baseMs + 500, eventSeq: 3 };
    const k4: SubSecondEventKey = { timestampMs: baseMs + 1_000, eventSeq: 4 };

    expect(compareSubSecondEventKey(k1, k2)).toBeLessThan(0);
    expect(subSecondEventKeyId(k1)).not.toBe(subSecondEventKeyId(k2));

    const mapper = createSubSecondTimelineMapper([k4, k2, k1, k3]);
    expect(mapper.size).toBe(4);
    const s1 = mapper.axisTimeForKey(k1)!;
    const s2 = mapper.axisTimeForKey(k2)!;
    const s3 = mapper.axisTimeForKey(k3)!;
    const s4 = mapper.axisTimeForKey(k4)!;
    expect(s1).toBeLessThan(s2);
    expect(s2).toBeLessThan(s3);
    expect(s3).toBeLessThan(s4);

    // Reverse lookup & millisecond crosshair sync resolve exact composite key without second-level collision.
    expect(mapper.keyForAxisTime(s2)).toEqual(k2);
    const crosshair = resolveSubSecondCrosshairSnapshot(
      { active: true, time: s3, price: 125_010, paneIndex: 0 },
      mapper,
    );
    expect(crosshair.active).toBe(true);
    expect(crosshair.eventKey).toEqual(k3);
    expect(crosshair.formattedMsTime).toContain("10:00:00.500 #3");
    expect(formatSubSecondTimestamp(baseMs + 500)).toBe("10:00:00.500");
  });

  it("preserves sub-second entryEventKey/exitEventKey and eventSeq in StrategyTesterPanelModel", () => {
    const baseMs = Date.UTC(2026, 11, 13, 2, 0, 0, 0);
    const model = buildStrategyTesterPanelModel({
      title: "HFT Sub-Second Test",
      symbol: "ni2605",
      summaryMetrics: [],
      equityPoints: [
        { timestampMs: baseMs, eventSeq: 1, equity: 500_000 },
        { timestampMs: baseMs + 500, eventSeq: 2, equity: 500_120 },
      ],
      trades: [
        {
          id: "tr-sub-1",
          side: "long",
          entryTimeMs: baseMs,
          entryEventSeq: 1,
          exitTimeMs: baseMs + 500,
          exitEventSeq: 2,
          entryPrice: 125_000,
          exitPrice: 125_020,
          quantity: 1,
          realizedPnl: 120,
        },
      ],
    });

    expect(model.equityCurve[0]?.timestampMs).toBe(baseMs);
    expect(model.equityCurve[0]?.eventSeq).toBe(1);
    expect(model.equityCurve[0]?.tradeId).toBe("tr-sub-1");
    expect(model.equityCurve[1]?.timestampMs).toBe(baseMs + 500);
    expect(model.equityCurve[1]?.eventSeq).toBe(2);
    expect(model.tradeDetails?.[0]?.locateIntent?.entryEventKey).toEqual({
      timestampMs: baseMs,
      eventSeq: 1,
    });
    expect(model.tradeDetails?.[0]?.locateIntent?.exitEventKey).toEqual({
      timestampMs: baseMs + 500,
      eventSeq: 2,
    });
  });

  it("compiles SteppedStopSeries onto a native stepline overlay with ratchet markers", () => {
    const baseMs = Date.UTC(2026, 11, 13, 2, 0, 0, 0);
    const keys: SubSecondEventKey[] = [
      { timestampMs: baseMs, eventSeq: 1 },
      { timestampMs: baseMs + 500, eventSeq: 2 },
      { timestampMs: baseMs + 1_000, eventSeq: 3 },
    ];
    const mapper = createSubSecondTimelineMapper(keys);
    const stopSeries: SteppedStopSeries = {
      id: "dyn-stop-long",
      label: "动态止损(多)",
      side: "long",
      points: [
        { key: keys[0]!, stopPrice: 124_900, stageLabel: "Init" },
        { key: keys[1]!, stopPrice: 124_950, stageLabel: "BE", tightened: true },
        { key: keys[2]!, stopPrice: 125_010, stageLabel: "Trail+1", tightened: true },
      ],
    };

    const artifacts = buildSteppedStopOverlayArtifacts(stopSeries, mapper);
    expect(artifacts.overlayLine.plotStyle).toBe("stepline");
    expect(artifacts.overlayLine.data).toHaveLength(3);
    expect(artifacts.overlayLine.data[0]?.time).toBeLessThan(artifacts.overlayLine.data[1]!.time);
    expect(artifacts.markers).toHaveLength(3);
    expect(artifacts.markers[1]?.markerId).toContain("#2");
  });

  it("compiles DualRunDiffOverlay with 3-point Decision->Arrival->Fill legs, A-only/B-only markers, and slippage summary", () => {
    const baseMs = Date.UTC(2026, 11, 13, 2, 0, 0, 0);
    const keys: SubSecondEventKey[] = [
      { timestampMs: baseMs, eventSeq: 10 },
      { timestampMs: baseMs + 500, eventSeq: 11 },
      { timestampMs: baseMs + 500, eventSeq: 12 },
      { timestampMs: baseMs + 1_000, eventSeq: 13 },
      { timestampMs: baseMs + 1_500, eventSeq: 14 },
      { timestampMs: baseMs + 2_000, eventSeq: 15 },
    ];
    const mapper = createSubSecondTimelineMapper(keys);

    const diffOverlay: DualRunDiffOverlay = {
      id: "live-vs-sim",
      runALabel: "Live CTP",
      runBLabel: "Sim BrokerLifecycle",
      trades: [
        {
          id: "tr-1",
          kind: "matched",
          side: "long",
          runALegs: {
            decisionKey: keys[0]!,
            decisionPrice: 125_010,
            arrivalKey: keys[1]!,
            arrivalPrice: 125_020,
            fillKey: keys[2]!,
            fillPrice: 125_030,
            qty: 2,
          },
          runBLegs: {
            decisionKey: keys[0]!,
            decisionPrice: 125_010,
            arrivalKey: keys[1]!,
            arrivalPrice: 125_020,
            fillKey: keys[1]!,
            fillPrice: 125_020,
            qty: 2,
          },
          decisionToArrivalDeltaTicks: 0,
          arrivalToFillDeltaTicks: 1.0,
          totalSlippageDeltaTicks: 1.0,
          qtyDelta: 0,
          divergenceReason: "slippage_delta(+1.00t)",
        },
        {
          id: "tr-2",
          kind: "a-only",
          side: "short",
          runALegs: {
            decisionKey: keys[3]!,
            decisionPrice: 125_000,
            arrivalKey: keys[4]!,
            arrivalPrice: 124_990,
            fillKey: keys[5]!,
            fillPrice: 124_990,
            qty: 1,
          },
          decisionToArrivalDeltaTicks: 0,
          arrivalToFillDeltaTicks: 0,
          totalSlippageDeltaTicks: 0,
          qtyDelta: 1,
          divergenceReason: "live_fill_absent_in_sim_queue_or_manual_override",
        },
      ],
    };

    const artifacts = buildDualRunDiffOverlayArtifacts(diffOverlay, mapper);
    // Matched trade emits 2 legs for A + 2 legs for B = 4; a-only emits 2 legs => 6 connectors total.
    expect(artifacts.connectors).toHaveLength(6);
    // 3 markers per leg-set (D, A, F) * 3 leg-sets = 9 precision markers.
    expect(artifacts.markers).toHaveLength(9);
    expect(artifacts.summary.matchedCount).toBe(1);
    expect(artifacts.summary.aOnlyCount).toBe(1);
    expect(artifacts.summary.bOnlyCount).toBe(0);
    expect(artifacts.summary.meanArrivalToFillDeltaTicks).toBeCloseTo(1.0, 6);
    expect(artifacts.summary.firstDivergenceKey).toEqual(keys[3]);
  });
});
