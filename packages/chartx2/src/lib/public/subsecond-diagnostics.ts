import type {
  PhaseOneLineData,
  PhaseOneSeriesMarker,
  PhaseOneTradeConnector,
} from "./market";
import type {
  PhaseOneMarketChartCrosshairEvent,
  PhaseOneMarketChartOverlayLine,
} from "./market-chart-surface";

/**
 * Composite sub-second event identity solving integer-second rounding collisions on 500ms
 * China futures ticks and multi-fill same-millisecond bursts (Alpha2 HFT RFC Rev 2 §7.3).
 */
export interface SubSecondEventKey {
  readonly timestampMs: number;
  readonly eventSeq: number;
}

export function compareSubSecondEventKey(
  a: SubSecondEventKey,
  b: SubSecondEventKey,
): number {
  if (a.timestampMs !== b.timestampMs) {
    return a.timestampMs - b.timestampMs;
  }
  return a.eventSeq - b.eventSeq;
}

export function subSecondEventKeyId(key: SubSecondEventKey): string {
  return `${Math.trunc(key.timestampMs)}#${Math.trunc(key.eventSeq)}`;
}

/**
 * Formats an epoch millisecond timestamp in CST (UTC+8) with explicit `.mmm` millisecond precision.
 */
export function formatSubSecondTimestamp(
  timestampMs: number,
  includeDate = false,
): string {
  if (!Number.isFinite(timestampMs)) return "--:--:--.---";
  const cst = new Date(timestampMs + 8 * 3_600_000);
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const pad3 = (n: number) => String(n).padStart(3, "0");
  const hh = pad2(cst.getUTCHours());
  const mm = pad2(cst.getUTCMinutes());
  const ss = pad2(cst.getUTCSeconds());
  const ms = pad3(cst.getUTCMilliseconds());
  if (!includeDate) {
    return `${hh}:${mm}:${ss}.${ms}`;
  }
  const yyyy = cst.getUTCFullYear();
  const mo = pad2(cst.getUTCMonth() + 1);
  const dd = pad2(cst.getUTCDate());
  return `${yyyy}-${mo}-${dd} ${hh}:${mm}:${ss}.${ms}`;
}

/**
 * Bijective strictly-ascending axis mapper binding composite `(timestampMs, eventSeq)` keys
 * onto distinct monotonic numeric chart axis coordinates so multiple 500ms or same-millisecond
 * events never collide or overwrite one another on `MarketChart`.
 */
export interface SubSecondTimelineMapper {
  readonly orderedKeys: readonly SubSecondEventKey[];
  readonly size: number;
  /** Returns the exact monotonic chart axis coordinate for `key`, or `null` if absent. */
  axisTimeForKey(key: SubSecondEventKey): number | null;
  /** Resolves the nearest axis coordinate at or before `key` (or first slot if earlier). */
  resolveAxisTime(key: SubSecondEventKey): number | null;
  /** Reverse lookup from chart axis coordinate back to composite `(timestampMs, eventSeq)`. */
  keyForAxisTime(axisTime: number): SubSecondEventKey | null;
  /** Formats a mapped chart axis coordinate back into millisecond-precision wall time. */
  formatAxisTime(axisTime: number, includeDate?: boolean): string;
}

export function createSubSecondTimelineMapper(
  keys: readonly SubSecondEventKey[],
  axisBase = 1,
): SubSecondTimelineMapper {
  const sorted = [...keys].sort(compareSubSecondEventKey);
  const unique: SubSecondEventKey[] = [];
  const keyToSlot = new Map<string, number>();

  for (const k of sorted) {
    const id = subSecondEventKeyId(k);
    if (!keyToSlot.has(id)) {
      const slot = axisBase + unique.length;
      unique.push({ timestampMs: Math.trunc(k.timestampMs), eventSeq: Math.trunc(k.eventSeq) });
      keyToSlot.set(id, slot);
    }
  }

  const axisTimeForKey = (key: SubSecondEventKey): number | null => {
    return keyToSlot.get(subSecondEventKeyId(key)) ?? null;
  };

  const resolveAxisTime = (key: SubSecondEventKey): number | null => {
    if (unique.length === 0) return null;
    const exact = axisTimeForKey(key);
    if (exact !== null) return exact;
    // Binary search for largest key <= target.
    let lo = 0;
    let hi = unique.length - 1;
    let best = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const cmp = compareSubSecondEventKey(unique[mid]!, key);
      if (cmp <= 0) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return axisBase + best;
  };

  const keyForAxisTime = (axisTime: number): SubSecondEventKey | null => {
    if (!Number.isFinite(axisTime) || unique.length === 0) return null;
    const idx = Math.round(axisTime) - axisBase;
    if (idx < 0 || idx >= unique.length) return null;
    return unique[idx] ?? null;
  };

  const formatAxisTime = (axisTime: number, includeDate = false): string => {
    const key = keyForAxisTime(axisTime);
    if (!key) return "--:--:--.---";
    return `${formatSubSecondTimestamp(key.timestampMs, includeDate)} #${key.eventSeq}`;
  };

  return {
    orderedKeys: unique,
    size: unique.length,
    axisTimeForKey,
    resolveAxisTime,
    keyForAxisTime,
    formatAxisTime,
  };
}

/**
 * Synchronized millisecond-precision crosshair state shared between a main 500ms chart and
 * microstructure sub-panes (OBI / spread / stepped stop / dual-run diff).
 */
export interface SubSecondCrosshairSnapshot {
  readonly active: boolean;
  readonly axisTime: number | null;
  readonly eventKey: SubSecondEventKey | null;
  readonly formattedMsTime: string;
  readonly price: number | null;
  readonly paneIndex: number | null;
}

export function resolveSubSecondCrosshairSnapshot(
  event: PhaseOneMarketChartCrosshairEvent,
  mapper: SubSecondTimelineMapper,
): SubSecondCrosshairSnapshot {
  if (!event.active || event.time === null) {
    return {
      active: false,
      axisTime: null,
      eventKey: null,
      formattedMsTime: "--:--:--.---",
      price: null,
      paneIndex: event.paneIndex,
    };
  }
  const key = mapper.keyForAxisTime(event.time);
  return {
    active: true,
    axisTime: event.time,
    eventKey: key,
    formattedMsTime: key
      ? `${formatSubSecondTimestamp(key.timestampMs)} #${key.eventSeq}`
      : "--:--:--.---",
    price: event.price,
    paneIndex: event.paneIndex,
  };
}

/** One dynamic trailing/stepped stop-loss point anchored to a composite sub-second key. */
export interface SteppedStopPoint {
  readonly key: SubSecondEventKey;
  readonly stopPrice: number;
  readonly stageLabel?: string;
  readonly tightened?: boolean;
}

/** Public stepped dynamic stop-loss series contract (`SteppedStopSeries`, RFC Rev 2 §7.3). */
export interface SteppedStopSeries {
  readonly id: string;
  readonly label: string;
  readonly side: "long" | "short";
  readonly points: readonly SteppedStopPoint[];
  readonly color?: string;
  readonly tightenedColor?: string;
  readonly lineWidth?: number;
}

export interface SteppedStopOverlayArtifacts {
  readonly overlayLine: PhaseOneMarketChartOverlayLine;
  readonly markers: readonly PhaseOneSeriesMarker[];
}

/**
 * Compiles a [`SteppedStopSeries`] into a native `MarketChart` `"stepline"` overlay plus
 * stop-ratchet tightening markers anchored by composite sub-second keys.
 */
export function buildSteppedStopOverlayArtifacts(
  series: SteppedStopSeries,
  mapper: SubSecondTimelineMapper,
): SteppedStopOverlayArtifacts {
  const baseColor = series.color ?? (series.side === "long" ? "#f59e0b" : "#38bdf8");
  const ratchetColor = series.tightenedColor ?? "#f23645";
  const lineData: PhaseOneLineData[] = [];
  const markers: PhaseOneSeriesMarker[] = [];

  for (let i = 0; i < series.points.length; i += 1) {
    const pt = series.points[i]!;
    if (!Number.isFinite(pt.stopPrice) || pt.stopPrice <= 0) continue;
    const axisTime = mapper.resolveAxisTime(pt.key);
    if (axisTime === null) continue;
    const prev = lineData[lineData.length - 1];
    if (prev && prev.time === axisTime) {
      prev.value = pt.stopPrice;
    } else if (!prev || axisTime > prev.time) {
      lineData.push({ time: axisTime, value: pt.stopPrice });
    }
    if (pt.tightened || pt.stageLabel) {
      markers.push({
        markerId: `stop:${series.id}:${subSecondEventKeyId(pt.key)}`,
        time: axisTime,
        position: series.side === "long" ? "belowBar" : "aboveBar",
        shape: "square",
        fill: pt.tightened ? "solid" : "hollow",
        color: pt.tightened ? ratchetColor : baseColor,
        text: pt.stageLabel ?? "SL↑",
        tooltip: `${series.label} @ ${pt.stopPrice.toFixed(1)} (${formatSubSecondTimestamp(pt.key.timestampMs)} #${pt.key.eventSeq})`,
      });
    }
  }

  return {
    overlayLine: {
      id: series.id,
      label: series.label,
      color: baseColor,
      lineWidth: series.lineWidth ?? 1.75,
      plotStyle: "stepline",
      lineStyle: "dashed",
      data: lineData,
    },
    markers,
  };
}

/** Three-point execution leg provenance (`Decision -> Arrival -> Fill`). */
export interface DualRunExecutionLegs {
  readonly decisionKey: SubSecondEventKey;
  readonly decisionPrice: number;
  readonly arrivalKey: SubSecondEventKey;
  readonly arrivalPrice: number;
  readonly fillKey: SubSecondEventKey;
  readonly fillPrice: number;
  readonly qty: number;
}

export type DualRunDiffKind = "matched" | "a-only" | "b-only";

export interface DualRunDiffTrade {
  readonly id: string;
  readonly kind: DualRunDiffKind;
  readonly side: "long" | "short";
  readonly runALegs?: DualRunExecutionLegs | null;
  readonly runBLegs?: DualRunExecutionLegs | null;
  readonly decisionToArrivalDeltaTicks: number;
  readonly arrivalToFillDeltaTicks: number;
  readonly totalSlippageDeltaTicks: number;
  readonly qtyDelta: number;
  readonly divergenceReason: string;
}

/**
 * Public A-vs-B / Live-vs-Sim overlay contract (`DualRunDiffOverlay`, RFC Rev 2 §7.3)
 * expressing `A-only`, `B-only`, `Slippage Delta`, and 3-point `Decision -> Arrival -> Fill` legs.
 */
export interface DualRunDiffOverlay {
  readonly id: string;
  readonly runALabel: string;
  readonly runBLabel: string;
  readonly trades: readonly DualRunDiffTrade[];
}

export interface DualRunDiffPalette {
  readonly matchedColor?: string;
  readonly aOnlyColor?: string;
  readonly bOnlyColor?: string;
  readonly arrivalColor?: string;
}

export interface DualRunDiffSummary {
  readonly totalRows: number;
  readonly matchedCount: number;
  readonly aOnlyCount: number;
  readonly bOnlyCount: number;
  readonly meanDecisionToArrivalDeltaTicks: number;
  readonly meanArrivalToFillDeltaTicks: number;
  readonly meanTotalSlippageDeltaTicks: number;
  readonly firstDivergenceKey: SubSecondEventKey | null;
}

export interface DualRunDiffOverlayArtifacts {
  readonly connectors: readonly PhaseOneTradeConnector[];
  readonly markers: readonly PhaseOneSeriesMarker[];
  readonly summary: DualRunDiffSummary;
}

/**
 * Compiles a [`DualRunDiffOverlay`] into sub-second `MarketChart` 3-point
 * `Decision -> Arrival -> Fill` connectors, `A-only / B-only / Slippage Δ` markers,
 * and aggregate slippage/divergence metrics.
 */
export function buildDualRunDiffOverlayArtifacts(
  overlay: DualRunDiffOverlay,
  mapper: SubSecondTimelineMapper,
  palette: DualRunDiffPalette = {},
): DualRunDiffOverlayArtifacts {
  const matchedColor = palette.matchedColor ?? "#38bdf8";
  const aOnlyColor = palette.aOnlyColor ?? "#f23645";
  const bOnlyColor = palette.bOnlyColor ?? "#f59e0b";
  const arrivalColor = palette.arrivalColor ?? "#a78bfa";

  const connectors: PhaseOneTradeConnector[] = [];
  const markers: PhaseOneSeriesMarker[] = [];

  let matchedCount = 0;
  let aOnlyCount = 0;
  let bOnlyCount = 0;
  let sumD2A = 0;
  let sumA2F = 0;
  let sumTot = 0;
  let firstDivergenceKey: SubSecondEventKey | null = null;

  const noteDivergence = (key: SubSecondEventKey) => {
    if (!firstDivergenceKey || compareSubSecondEventKey(key, firstDivergenceKey) < 0) {
      firstDivergenceKey = key;
    }
  };

  const emitLegs = (
    trade: DualRunDiffTrade,
    tag: "A" | "B",
    legs: DualRunExecutionLegs,
    legColor: string,
  ) => {
    const decTime = mapper.resolveAxisTime(legs.decisionKey);
    const arrTime = mapper.resolveAxisTime(legs.arrivalKey);
    const fillTime = mapper.resolveAxisTime(legs.fillKey);
    if (decTime === null || arrTime === null || fillTime === null) return;

    // Leg 1: Decision -> Arrival (network / queue arrival latency)
    connectors.push({
      id: `${overlay.id}:${trade.id}:${tag}:d2a`,
      side: trade.side,
      entryTime: decTime,
      entryPrice: legs.decisionPrice,
      exitTime: arrTime,
      exitPrice: legs.arrivalPrice,
      color: arrivalColor,
      label: `${tag} D→A`,
    });
    // Leg 2: Arrival -> Fill (book impact / passive queue fill)
    connectors.push({
      id: `${overlay.id}:${trade.id}:${tag}:a2f`,
      side: trade.side,
      entryTime: arrTime,
      entryPrice: legs.arrivalPrice,
      exitTime: fillTime,
      exitPrice: legs.fillPrice,
      color: legColor,
      label:
        trade.kind === "matched"
          ? `${tag} A→F (${trade.totalSlippageDeltaTicks >= 0 ? "+" : ""}${trade.totalSlippageDeltaTicks.toFixed(2)}t)`
          : `${tag}-only ${legs.qty}L`,
    });

    const pos = trade.side === "long" ? "belowBar" : "aboveBar";
    markers.push({
      markerId: `diff:${trade.id}:${tag}:D:${subSecondEventKeyId(legs.decisionKey)}`,
      time: decTime,
      position: pos,
      shape: "circle",
      fill: "hollow",
      color: legColor,
      text: `${tag}·D`,
      tooltip: `[${tag}] Decision @ ${legs.decisionPrice.toFixed(1)} (${formatSubSecondTimestamp(legs.decisionKey.timestampMs)} #${legs.decisionKey.eventSeq})`,
    });
    markers.push({
      markerId: `diff:${trade.id}:${tag}:A:${subSecondEventKeyId(legs.arrivalKey)}`,
      time: arrTime,
      position: pos,
      shape: "square",
      fill: "hollow",
      color: arrivalColor,
      text: `${tag}·A`,
      tooltip: `[${tag}] Arrival @ ${legs.arrivalPrice.toFixed(1)} (${formatSubSecondTimestamp(legs.arrivalKey.timestampMs)} #${legs.arrivalKey.eventSeq})`,
    });
    markers.push({
      markerId: `diff:${trade.id}:${tag}:F:${subSecondEventKeyId(legs.fillKey)}`,
      time: fillTime,
      position: pos,
      shape: trade.side === "long" ? "arrowUp" : "arrowDown",
      fill: "solid",
      color: legColor,
      text:
        trade.kind === "matched"
          ? `${tag}·F Δ${trade.totalSlippageDeltaTicks >= 0 ? "+" : ""}${trade.totalSlippageDeltaTicks.toFixed(1)}t`
          : `${tag === "A" ? "A-only" : "B-only"}`,
      tooltip: `[${tag}] Fill ${legs.qty}L @ ${legs.fillPrice.toFixed(1)} · ${trade.divergenceReason}`,
    });
  };

  for (const tr of overlay.trades) {
    if (tr.kind === "matched") {
      matchedCount += 1;
      sumD2A += tr.decisionToArrivalDeltaTicks;
      sumA2F += tr.arrivalToFillDeltaTicks;
      sumTot += tr.totalSlippageDeltaTicks;
      if (tr.qtyDelta !== 0 && tr.runALegs) {
        noteDivergence(tr.runALegs.decisionKey);
      }
      if (tr.runALegs) emitLegs(tr, "A", tr.runALegs, matchedColor);
      if (tr.runBLegs) emitLegs(tr, "B", tr.runBLegs, bOnlyColor);
    } else if (tr.kind === "a-only") {
      aOnlyCount += 1;
      if (tr.runALegs) {
        noteDivergence(tr.runALegs.decisionKey);
        emitLegs(tr, "A", tr.runALegs, aOnlyColor);
      }
    } else {
      bOnlyCount += 1;
      if (tr.runBLegs) {
        noteDivergence(tr.runBLegs.decisionKey);
        emitLegs(tr, "B", tr.runBLegs, bOnlyColor);
      }
    }
  }

  return {
    connectors,
    markers,
    summary: {
      totalRows: overlay.trades.length,
      matchedCount,
      aOnlyCount,
      bOnlyCount,
      meanDecisionToArrivalDeltaTicks: matchedCount > 0 ? sumD2A / matchedCount : 0,
      meanArrivalToFillDeltaTicks: matchedCount > 0 ? sumA2F / matchedCount : 0,
      meanTotalSlippageDeltaTicks: matchedCount > 0 ? sumTot / matchedCount : 0,
      firstDivergenceKey,
    },
  };
}
