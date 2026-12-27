import type {
  PhaseOneBandFill,
  PhaseOneBandFillPoint,
  PhaseOneBarColor,
  PhaseOneBgBand,
  PhaseOneCandlestickData,
  PhaseOneChartOptions,
  PhaseOneDrawingLineStyle,
  PhaseOneFootprintBar,
  PhaseOneFootprintLevel,
  PhaseOneHistogramData,
  PhaseOneLineData,
  PhaseOneMagnetMode,
  PhaseOneMainChartType,
  PhaseOneOverlayPlotStyle,
  PhaseOnePaneReferenceBand,
  PhaseOnePriceScaleMode,
  PhaseOnePriceScaleState,
  PhaseOneSeriesMarker,
  PhaseOneTradeConnector,
  PhaseOneVolumeData,
  PhaseOneVolumeProfile,
  PhaseOneVolumeProfileBin,
} from "./market";
import type {
  PhaseOneMarketChartDataIdentityV1,
  PhaseOneMarketChartMountLifecycleReceiptV1,
} from "./market-chart-lifecycle";
import { resolveLogicalIndexFromSortedAxis } from "../internal/views/chart-drawing-geometry";

export type PhaseOneMarketChartMarkerActivationInputKind = "pointer" | "keyboard";

/** Authenticated marker activation emitted only by the current ready surface generation. */
export type PhaseOneMarketChartMarkerActivationEventV1 = Readonly<{
  markerId: string;
  time: number;
  dataIdentity: PhaseOneMarketChartDataIdentityV1;
  mountLifecycleReceipt: PhaseOneMarketChartMountLifecycleReceiptV1;
  inputKind: PhaseOneMarketChartMarkerActivationInputKind;
}>;

export type PhaseOneMarketChartSurfaceIndicatorSeries =
  | {
      id: string;
      kind: "volume";
      label: string;
      color?: string;
      data: readonly PhaseOneVolumeData[];
      latestLabel?: string;
    }
  | {
      id: string;
      kind: "histogram";
      label: string;
      color?: string;
      data: readonly PhaseOneHistogramData[];
      latestLabel?: string;
    }
  | {
      id: string;
      kind: "line";
      label: string;
      color?: string;
      data: readonly PhaseOneLineData[];
      latestLabel?: string;
    };

export interface PhaseOneMarketChartSurfaceIndicatorPane {
  id: string;
  title: string;
  subtitle?: string;
  height?: number;
  /** Whether the pane header shows the remove (`×`) button when `onIndicatorPaneRemove` is provided (default `true`). */
  removable?: boolean;
  /** Whether the pane header shows the settings (`⚙`) button when `onIndicatorPaneSettings` is provided (default `true`). */
  configurable?: boolean;
  /** Whether the pane header shows move up/down reorder buttons (default `true`). */
  reorderable?: boolean;
  /** Optional horizontal reference bands (e.g. RSI 70/30 overbought/oversold zone). */
  referenceBands?: readonly PhaseOnePaneReferenceBand[];
  series: readonly PhaseOneMarketChartSurfaceIndicatorSeries[];
}

export interface PhaseOneMarketChartSurfaceIndicatorReadout {
  id: string;
  label: string;
  valueLabel: string;
  color?: string;
}

export interface PhaseOneMarketChartOverlayLine {
  id: string;
  label: string;
  color?: string;
  lineWidth?: number;
  plotStyle?: PhaseOneOverlayPlotStyle;
  lineStyle?: PhaseOneDrawingLineStyle;
  data: readonly PhaseOneLineData[];
}

export type PhaseOneMarketChartBandFillPoint = PhaseOneBandFillPoint;
export type PhaseOneMarketChartBandFill = PhaseOneBandFill;
export type PhaseOneMarketChartBgBand = PhaseOneBgBand;
export type PhaseOneMarketChartBarColor = PhaseOneBarColor;
export type PhaseOneMarketChartTradeConnector = PhaseOneTradeConnector;
export type PhaseOneMarketChartVolumeProfileBin = PhaseOneVolumeProfileBin;
export type PhaseOneMarketChartVolumeProfile = PhaseOneVolumeProfile;
export type PhaseOneMarketChartFootprintLevel = PhaseOneFootprintLevel;
export type PhaseOneMarketChartFootprintBar = PhaseOneFootprintBar;

export interface PhaseOneMainChartTypeOptions {
  renkoBoxSizeMode?: "auto" | "fixed";
  renkoBoxSize?: number | null;
  rangeSizeMode?: "auto" | "fixed";
  rangeSize?: number | null;
  lineBreakCount?: number;
  kagiReversalMode?: "auto" | "fixed" | "atr" | "percentage";
  kagiReversalSize?: number | null;
  pointFigureBoxSizeMode?: "auto" | "fixed" | "atr" | "percentage" | "traditional";
  pointFigureBoxSize?: number | null;
  pointFigureReversalBoxes?: number;
}

export interface PhaseOneMarketChartSurfaceResolvedIndicatorPane
  extends PhaseOneMarketChartSurfaceIndicatorPane {
  height: number;
  readouts: readonly PhaseOneMarketChartSurfaceIndicatorReadout[];
}

export type PhaseOneMarketChartDisplayMode = "candlestick" | "intraday-timeshare";
export type PhaseOneMarketChartReadoutMode = "ohlc" | "timeshare";

export interface PhaseOneIntradayTimesharePoint {
  time: number;
  price: number;
  averagePrice?: number;
  volume?: number;
  openInterest?: number;
}

export interface PhaseOneIntradayTimeshareModel {
  points: readonly PhaseOneIntradayTimesharePoint[];
  previousClose?: number;
  settlementPrice?: number;
  sessionLabel?: string;
}

export type PhaseOneMarketChartPriceLineKind = "position" | "order" | "limit" | "custom";

export interface PhaseOneMarketChartPriceLine {
  id: string;
  price: number;
  title?: string;
  color?: string;
  lineWidth?: number;
  lineStyle?: PhaseOneDrawingLineStyle;
  kind?: PhaseOneMarketChartPriceLineKind;
}

export type PhaseOneMarketChartDrawingBase = {
  id: string;
  title?: string;
  color?: string;
  lineWidth?: number;
  lineStyle?: PhaseOneDrawingLineStyle;
  fillColor?: string;
  visible?: boolean;
  locked?: boolean;
  /** Semantic ownership layer (e.g. `"user"`, `"strategy"`, `"alert"`). */
  layer?: "user" | "strategy" | "alert" | (string & {});
  /** Non-interactive reference drawing rendered on canvas without drag/delete mutation. */
  readOnly?: boolean;
};

export type PhaseOneMarketChartDrawing =
  | (PhaseOneMarketChartDrawingBase & {
      kind: "horizontal-line";
      price: number;
    })
  | (PhaseOneMarketChartDrawingBase & {
      kind: "vertical-line";
      time: number;
      price?: number;
    })
  | (PhaseOneMarketChartDrawingBase & {
      kind: "trend-line" | "ray" | "extended-line" | "rectangle";
      startTime: number;
      startPrice: number;
      endTime: number;
      endPrice: number;
    })
  | (PhaseOneMarketChartDrawingBase & {
      kind: "fib-retracement";
      startTime: number;
      startPrice: number;
      endTime: number;
      endPrice: number;
      fibLevels?: readonly number[];
    })
  | (PhaseOneMarketChartDrawingBase & {
      kind: "parallel-channel";
      startTime: number;
      startPrice: number;
      endTime: number;
      endPrice: number;
      channelOffsetPrice: number;
    })
  | (PhaseOneMarketChartDrawingBase & {
      kind: "long-position" | "short-position";
      startTime: number;
      startPrice: number;
      endTime: number;
      endPrice: number;
      targetPrice: number;
      stopPrice: number;
    })
  | (PhaseOneMarketChartDrawingBase & {
      kind: "text-annotation";
      time: number;
      price: number;
      text: string;
    });

export type PhaseOneMarketChartClickEvent = Readonly<{
  time: number | null;
  price: number | null;
  close: number | null;
  paneIndex: number | null;
  shiftKey?: boolean;
  ctrlOrMetaKey?: boolean;
}>;

export type PhaseOneMarketChartCrosshairEvent = Readonly<{
  active: boolean;
  time: number | null;
  price: number | null;
  paneIndex: number | null;
}>;

export type PhaseOneMarketChartPriceActionKind =
  | "add-horizontal-line"
  | "add-alert"
  | "quick-order"
  | "copy-price";

export type PhaseOneMarketChartPriceActionEvent = Readonly<{
  kind: PhaseOneMarketChartPriceActionKind;
  price: number;
  formattedPrice: string;
  time: number | null;
  paneIndex: number | null;
}>;

export type PhaseOneMarketChartPriceScaleState = PhaseOnePriceScaleState;

export interface PhaseOneMarketChartSurfaceModel {
  symbol: string;
  timeframeLabel: string;
  displayMode?: PhaseOneMarketChartDisplayMode;
  chartType?: PhaseOneMainChartType;
  chartTypeOptions?: PhaseOneMainChartTypeOptions;
  /** When true, `bars` already contain host-precomputed transformed bars (e.g. canonical Rust Renko/Range/HA/Kagi/LineBreak/P&F) and chartx2 renders them verbatim without re-transforming. */
  precomputedMainSeries?: boolean;
  bars: readonly PhaseOneCandlestickData[];
  intradayTimeshare?: PhaseOneIntradayTimeshareModel;
  volume?: readonly PhaseOneVolumeData[];
  overlayLine?: readonly PhaseOneLineData[];
  overlayLines?: readonly PhaseOneMarketChartOverlayLine[];
  bandFills?: readonly PhaseOneMarketChartBandFill[];
  bgBands?: readonly PhaseOneMarketChartBgBand[];
  barColors?: readonly PhaseOneMarketChartBarColor[];
  tradeConnectors?: readonly PhaseOneMarketChartTradeConnector[];
  volumeProfile?: PhaseOneMarketChartVolumeProfile | null;
  footprintBars?: readonly PhaseOneMarketChartFootprintBar[];
  priceLines?: readonly PhaseOneMarketChartPriceLine[];
  drawings?: readonly PhaseOneMarketChartDrawing[];
  markers?: readonly PhaseOneSeriesMarker[];
  indicatorPanes?: readonly PhaseOneMarketChartSurfaceIndicatorPane[];
  statusLabel?: string;
  emptyLabel?: string;
  chartOptions?: PhaseOneChartOptions;
  priceFormatter?: ((value: number) => string) | null;
  timeFormatter?: ((time: number) => string) | null;
  priceScaleMode?: PhaseOnePriceScaleMode;
  invertScale?: boolean;
  showSessionBreaks?: boolean;
  showLastPriceLine?: boolean;
  showCountdown?: boolean;
  timeframeSeconds?: number | null;
  magnetMode?: PhaseOneMagnetMode;
  syncedCrosshairTime?: number | null;
  visiblePriceRange?: { minValue: number; maxValue: number } | null;
  virtualRange?: PhaseOneMarketChartSurfaceVirtualRangePolicy;
}

export function resolvePhaseOneMarketChartPriceLines(
  model: PhaseOneMarketChartSurfaceModel,
): readonly PhaseOneMarketChartPriceLine[] {
  return (model.priceLines ?? []).filter(
    (line) => typeof line.id === "string" && line.id.trim() !== "" && Number.isFinite(line.price),
  );
}

export function resolvePhaseOneMarketChartDrawings(
  model: PhaseOneMarketChartSurfaceModel,
): readonly PhaseOneMarketChartDrawing[] {
  return (model.drawings ?? []).filter((drawing) => {
    if (typeof drawing.id !== "string" || drawing.id.trim() === "") {
      return false;
    }
    if (drawing.visible === false) {
      return false;
    }
    if (drawing.kind === "horizontal-line") {
      return Number.isFinite(drawing.price);
    }
    if (drawing.kind === "vertical-line") {
      return Number.isFinite(drawing.time);
    }
    if (drawing.kind === "text-annotation") {
      return Number.isFinite(drawing.time) && Number.isFinite(drawing.price);
    }
    const baseValid =
      Number.isFinite(drawing.startTime) &&
      Number.isFinite(drawing.startPrice) &&
      Number.isFinite(drawing.endTime) &&
      Number.isFinite(drawing.endPrice);
    if (!baseValid) {
      return false;
    }
    if (drawing.kind === "parallel-channel") {
      return Number.isFinite(drawing.channelOffsetPrice);
    }
    if (drawing.kind === "long-position" || drawing.kind === "short-position") {
      return Number.isFinite(drawing.targetPrice) && Number.isFinite(drawing.stopPrice);
    }
    return true;
  });
}

export function resolvePhaseOneMarketChartSurfaceMarkers(
  model: PhaseOneMarketChartSurfaceModel,
): readonly PhaseOneSeriesMarker[] {
  const markers = model.markers ?? [];
  const ids = new Set<string>();
  for (const marker of markers) {
    if (typeof marker.markerId !== "string" || marker.markerId.trim() === "") {
      throw new Error("PhaseOneSeriesMarker.markerId must be nonempty");
    }
    if (ids.has(marker.markerId)) {
      throw new Error(`PhaseOneSeriesMarker.markerId must be unique per model: ${marker.markerId}`);
    }
    ids.add(marker.markerId);
  }
  return markers;
}

export function resolvePhaseOneMarketChartOverlayLines(
  model: PhaseOneMarketChartSurfaceModel,
): readonly PhaseOneMarketChartOverlayLine[] {
  const overlayLines = [...(model.overlayLines ?? [])];
  const legacyOverlayLine = model.overlayLine ?? [];
  if (legacyOverlayLine.length === 0 || overlayLines.some((line) => line.id === "overlay")) {
    return overlayLines;
  }
  return [
    {
      id: "overlay",
      label: "Overlay",
      color: "#0f5964",
      lineWidth: 2,
      data: legacyOverlayLine,
    },
    ...overlayLines,
  ];
}

export type PhaseOneMarketChartSurfaceChrome = "card" | "integrated";
export type PhaseOneMarketChartSurfaceDensity = "default" | "compact";
export type PhaseOneMarketChartSurfaceReadoutPosition = "bottom" | "top";
export type PhaseOneMarketChartSurfaceReadoutDisplay = "inline" | "tooltip";
export type PhaseOneMarketChartSurfaceRightDockMode = "none" | "overlay" | "inline";

export interface PhaseOneMarketChartSurfaceVirtualRangePolicy {
  enabled?: boolean;
  edgeThreshold?: number;
  preserveVisibleRangeOnDataUpdate?: boolean;
}

export interface PhaseOneMarketChartSurfaceLogicalRange {
  from: number;
  to: number;
}

export interface PhaseOneMarketChartSurfaceVirtualRange {
  from: number;
  to: number;
  dataLength: number;
  visibleCount: number;
  nearStart: boolean;
  nearEnd: boolean;
}

export interface PhaseOneMarketChartSurfaceLayout {
  chrome?: PhaseOneMarketChartSurfaceChrome;
  density?: PhaseOneMarketChartSurfaceDensity;
  readoutPosition?: PhaseOneMarketChartSurfaceReadoutPosition;
  rightDockMode?: PhaseOneMarketChartSurfaceRightDockMode;
}

export function normalizePhaseOneMarketChartSurfaceLayout(
  layout: PhaseOneMarketChartSurfaceLayout = {},
): Required<PhaseOneMarketChartSurfaceLayout> {
  return {
    chrome: layout.chrome ?? "card",
    density: layout.density ?? "default",
    readoutPosition: layout.readoutPosition ?? "bottom",
    rightDockMode: layout.rightDockMode ?? "none",
  };
}

export function resolvePhaseOneMarketChartDisplayMode(
  model: PhaseOneMarketChartSurfaceModel,
): PhaseOneMarketChartDisplayMode {
  return model.displayMode ?? "candlestick";
}

export function resolvePhaseOneMarketChartChartType(
  model: PhaseOneMarketChartSurfaceModel,
): PhaseOneMainChartType {
  return model.chartType ?? "candlestick";
}

export function resolvePhaseOneMarketChartReadoutMode(
  model: PhaseOneMarketChartSurfaceModel,
): PhaseOneMarketChartReadoutMode {
  return resolvePhaseOneMarketChartDisplayMode(model) === "intraday-timeshare" ? "timeshare" : "ohlc";
}

export function resolvePhaseOneMarketChartActiveDataLength(
  model: PhaseOneMarketChartSurfaceModel,
): number {
  if (resolvePhaseOneMarketChartDisplayMode(model) === "intraday-timeshare") {
    return model.intradayTimeshare?.points.length ?? 0;
  }
  return model.bars.length;
}

export function resolvePhaseOneMarketChartVirtualRange(
  logicalRange: PhaseOneMarketChartSurfaceLogicalRange | null,
  dataLength: number,
  policy: PhaseOneMarketChartSurfaceVirtualRangePolicy | undefined,
): PhaseOneMarketChartSurfaceVirtualRange | null {
  if (policy?.enabled !== true || logicalRange === null || dataLength <= 0) {
    return null;
  }

  const threshold = Math.max(1, Math.trunc(policy.edgeThreshold ?? 8));
  const from = Number.isFinite(logicalRange.from) ? logicalRange.from : 0;
  const to = Number.isFinite(logicalRange.to) ? logicalRange.to : dataLength - 1;
  const visibleCount = Math.max(1, Math.ceil(to - from + 1));
  return {
    from,
    to,
    dataLength,
    visibleCount,
    nearStart: from <= threshold,
    nearEnd: to >= dataLength - 1 - threshold,
  };
}

function latestValueLabel(series: PhaseOneMarketChartSurfaceIndicatorSeries): string {
  if (series.latestLabel !== undefined) {
    return series.latestLabel;
  }
  const latest = series.data.at(-1);
  if (latest === undefined) {
    return "--";
  }
  return latest.value.toFixed(2);
}

export function resolvePhaseOneMarketChartIndicatorPanes(
  model: PhaseOneMarketChartSurfaceModel,
): PhaseOneMarketChartSurfaceResolvedIndicatorPane[] {
  return (model.indicatorPanes ?? []).map((pane) => ({
    ...pane,
    height: pane.height ?? 96,
    readouts: pane.series.map((series) => ({
      id: series.id,
      label: series.label,
      valueLabel: latestValueLabel(series),
      color: series.color,
    })),
  }));
}

/**
 * Resolves a Unix timestamp (seconds) onto the chart's compressed logical bar-index axis,
 * matching Canvas `resolveDrawingTimeCoordinate` 1:1 so overnight/weekend gaps and non-time
 * compressed axes (Renko/Range/Kagi/P&F) never distort drawing slope calculations.
 */
export function resolveDrawingLogicalIndexForTime(
  timeSec: number,
  axisTimesSec: readonly number[],
): number | null {
  return resolveLogicalIndexFromSortedAxis(
    timeSec,
    axisTimesSec.length,
    (pos) => axisTimesSec[pos]!,
    (pos) => pos,
  );
}

/**
 * Evaluates a drawing's exact visual reference price in logical bar-index space matching Canvas rendering:
 * - `"horizontal-line"`: constant `drawing.price`.
 * - `"trend-line"`: bounded strictly to `[min(startIdx, endIdx), max(startIdx, endIdx)]` (returns `null` outside segment).
 * - `"ray"`: extends infinitely from `start` through `end` in logical bar-index space (returns `null` behind `start`).
 * - `"extended-line"`: extends infinitely in both directions in logical bar-index space.
 */
export function evaluateMarketChartDrawingPriceAtTime(
  drawing: PhaseOneMarketChartDrawing,
  axisTimesSec: readonly number[],
  targetTimeSec: number,
  targetLogicalIndex?: number,
): number | null {
  if (drawing.kind === "horizontal-line") {
    return Number.isFinite(drawing.price) ? drawing.price : null;
  }
  if (
    drawing.kind !== "trend-line" &&
    drawing.kind !== "ray" &&
    drawing.kind !== "extended-line"
  ) {
    return null;
  }
  const idxA = resolveDrawingLogicalIndexForTime(drawing.startTime, axisTimesSec);
  const idxB = resolveDrawingLogicalIndexForTime(drawing.endTime, axisTimesSec);
  const targetIdx =
    targetLogicalIndex !== undefined && Number.isFinite(targetLogicalIndex)
      ? targetLogicalIndex
      : resolveDrawingLogicalIndexForTime(targetTimeSec, axisTimesSec);
  if (idxA === null || idxB === null || targetIdx === null) {
    return null;
  }

  const dIdx = idxB - idxA;
  const eps = 1e-6;
  if (drawing.kind === "trend-line") {
    const lo = Math.min(idxA, idxB) - eps;
    const hi = Math.max(idxA, idxB) + eps;
    if (targetIdx < lo || targetIdx > hi) {
      return null;
    }
  } else if (drawing.kind === "ray") {
    if (dIdx >= 0 && targetIdx < idxA - eps) {
      return null;
    }
    if (dIdx < 0 && targetIdx > idxA + eps) {
      return null;
    }
  }

  if (Math.abs(dIdx) < eps) {
    return (drawing.startPrice + drawing.endPrice) * 0.5;
  }
  const slopePerBar = (drawing.endPrice - drawing.startPrice) / dIdx;
  const price = drawing.startPrice + slopePerBar * (targetIdx - idxA);
  return Number.isFinite(price) ? price : null;
}

// ---------------------------------------------------------------------------
// Clean non-PhaseOne public aliases (preferred for new host integrations)
// ---------------------------------------------------------------------------
export type MarketChartTimeUnit = "s" | "ms";

export interface MarketChartFocusOptions {
  /** Maximum distance (in seconds) to snap to the nearest bar (default 30 days). */
  maxDistance?: number;
  /** Bars shown to the left of the focused bar (overrides `visibleBars`/`anchorRatio`). */
  paddingBeforeBars?: number;
  /** Bars shown to the right of the focused bar (overrides `visibleBars`/`anchorRatio`). */
  paddingAfterBars?: number;
  /** Fraction from left edge where the focused timestamp should land (0..1, default 0.5). */
  anchorRatio?: number;
  /** Optional number of visible bars to display around the focused timestamp (default 40). */
  visibleBars?: number;
}

/** Imperative handle exposed via `bind:this` on `MarketChart` and `PhaseOneMarketChartSurface`. */
export interface MarketChartHandle {
  focusTime(time: number, options?: MarketChartFocusOptions): boolean;
  resetViewport(): void;
  getVisibleLogicalRange(): PhaseOneMarketChartSurfaceLogicalRange | null;
  setVisibleLogicalRange(range: PhaseOneMarketChartSurfaceLogicalRange): void;
}

export type MarketBar = PhaseOneCandlestickData;
export type MarketLinePoint = PhaseOneLineData;
export type MarketHistogramPoint = PhaseOneHistogramData;
export type MarketVolumePoint = PhaseOneVolumeData;
export type MarketChartType = PhaseOneMainChartType;
export type MarketChartTypeOptions = PhaseOneMainChartTypeOptions;
export type MarketDisplayMode = PhaseOneMarketChartDisplayMode;
export type MarketIntradayTimeshareModel = PhaseOneIntradayTimeshareModel;
export type MarketChartOverlayLine = PhaseOneMarketChartOverlayLine;
export type MarketChartIndicatorSeries = PhaseOneMarketChartSurfaceIndicatorSeries;
export type MarketChartIndicatorPane = PhaseOneMarketChartSurfaceIndicatorPane;
export type MarketChartReferenceBand = PhaseOnePaneReferenceBand;
export type MarketChartPriceLine = PhaseOneMarketChartPriceLine;
export type MarketChartDrawing = PhaseOneMarketChartDrawing;
export type MarketChartBandFill = PhaseOneMarketChartBandFill;
export type MarketChartBgBand = PhaseOneMarketChartBgBand;
export type MarketChartBarColor = PhaseOneMarketChartBarColor;
export type MarketChartTradeConnector = PhaseOneMarketChartTradeConnector;
export type MarketChartVolumeProfile = PhaseOneMarketChartVolumeProfile;
export type MarketChartFootprintBar = PhaseOneMarketChartFootprintBar;
export type MarketChartMarker = PhaseOneSeriesMarker;
export type MarketChartClickEvent = PhaseOneMarketChartClickEvent;
export type MarketChartCrosshairEvent = PhaseOneMarketChartCrosshairEvent;
export type MarketChartPriceActionEvent = PhaseOneMarketChartPriceActionEvent;
export type MarketChartPriceScaleMode = PhaseOnePriceScaleMode;
export type MarketChartPriceScaleState = PhaseOneMarketChartPriceScaleState;
export type MarketChartMagnetMode = PhaseOneMagnetMode;
export type MarketChartVirtualRange = PhaseOneMarketChartSurfaceVirtualRange;
export type MarketChartVirtualRangePolicy = PhaseOneMarketChartSurfaceVirtualRangePolicy;
