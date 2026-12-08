import type { ChartxLocale } from "../visual-theme";
import type {
  MarketChartDrawing,
  MarketChartMagnetMode,
  MarketChartType,
  MarketChartTypeOptions,
} from "./market-chart-surface";

export type ChartTypeGroup = "time" | "line" | "price-driven";

export interface ChartTypeOption {
  id: MarketChartType;
  labelZh: string;
  labelEn: string;
  glyph: string;
  group: ChartTypeGroup;
}

export const CHART_TYPE_OPTIONS: readonly ChartTypeOption[] = Object.freeze([
  // Time-based OHLC chart types (7)
  { id: "candlestick", labelZh: "实心K线", labelEn: "Candles", glyph: "▮", group: "time" },
  { id: "hollow-candles", labelZh: "空心K线", labelEn: "Hollow Candles", glyph: "▯", group: "time" },
  { id: "volume-candles", labelZh: "量能K线", labelEn: "Volume Candles", glyph: "▬", group: "time" },
  { id: "bar", labelZh: "美国线", labelEn: "OHLC Bars", glyph: "┼", group: "time" },
  { id: "heikin-ashi", labelZh: "平均K线", labelEn: "Heikin Ashi", glyph: "◈", group: "time" },
  { id: "hlc-bars", labelZh: "HLC柱", labelEn: "HLC Bars", glyph: "├", group: "time" },
  { id: "high-low", labelZh: "高低柱", labelEn: "High-Low", glyph: "│", group: "time" },
  // Line & area chart types (7)
  { id: "line", labelZh: "折线图", labelEn: "Line", glyph: "╱", group: "line" },
  { id: "line-markers", labelZh: "带点折线", labelEn: "Line w/ Markers", glyph: "•", group: "line" },
  { id: "stepline", labelZh: "阶梯线", labelEn: "Step Line", glyph: "┐", group: "line" },
  { id: "area", labelZh: "面积图", labelEn: "Area", glyph: "◿", group: "line" },
  { id: "hlc-area", labelZh: "HLC面积", labelEn: "HLC Area", glyph: "◺", group: "line" },
  { id: "baseline", labelZh: "基准线", labelEn: "Baseline", glyph: "⫗", group: "line" },
  { id: "columns", labelZh: "柱形图", labelEn: "Columns", glyph: "▥", group: "line" },
  // Price-driven non-time chart types (5)
  { id: "renko", labelZh: "砖形图 Renko", labelEn: "Renko", glyph: "◫", group: "price-driven" },
  { id: "range", labelZh: "等幅K线 Range", labelEn: "Range Bars", glyph: "⇕", group: "price-driven" },
  { id: "kagi", labelZh: "卡吉图 Kagi", labelEn: "Kagi", glyph: "⌶", group: "price-driven" },
  { id: "line-break", labelZh: "新价线 Line Break", labelEn: "Line Break", glyph: "⫿", group: "price-driven" },
  { id: "point-figure", labelZh: "点数图 P&F", labelEn: "Point & Figure", glyph: "✕", group: "price-driven" },
]);

export const DEFAULT_CHART_TYPE_OPTIONS: Readonly<MarketChartTypeOptions> = Object.freeze({
  renkoBoxSizeMode: "auto",
  renkoBoxSize: null,
  rangeSizeMode: "auto",
  rangeSize: null,
  lineBreakCount: 3,
  kagiReversalMode: "auto",
  kagiReversalSize: null,
  pointFigureBoxSizeMode: "auto",
  pointFigureBoxSize: null,
  pointFigureReversalBoxes: 3,
});

export function isPriceDrivenChartType(chartType: MarketChartType): boolean {
  return (
    chartType === "renko" ||
    chartType === "range" ||
    chartType === "kagi" ||
    chartType === "line-break" ||
    chartType === "point-figure"
  );
}

export function getChartTypeOption(
  chartType: MarketChartType,
  options: readonly ChartTypeOption[] = CHART_TYPE_OPTIONS,
): ChartTypeOption {
  return options.find((opt) => opt.id === chartType) ?? options[0] ?? CHART_TYPE_OPTIONS[0]!;
}

export function formatChartDrawingKindLabel(
  kind: MarketChartDrawing["kind"],
  locale: ChartxLocale = "zh-CN",
): string {
  if (locale === "en-US") {
    switch (kind) {
      case "horizontal-line":
        return "HLine";
      case "vertical-line":
        return "VLine";
      case "trend-line":
        return "Trend";
      case "ray":
        return "Ray";
      case "extended-line":
        return "Ext";
      case "fib-retracement":
        return "Fib";
      case "parallel-channel":
        return "Chan";
      case "rectangle":
        return "Rect";
      case "long-position":
        return "Long R:R";
      case "short-position":
        return "Short R:R";
      case "text-annotation":
        return "Text";
    }
  }
  switch (kind) {
    case "horizontal-line":
      return "水平";
    case "vertical-line":
      return "垂直";
    case "trend-line":
      return "趋势";
    case "ray":
      return "射线";
    case "extended-line":
      return "延伸";
    case "fib-retracement":
      return "斐波";
    case "parallel-channel":
      return "通道";
    case "rectangle":
      return "矩形";
    case "long-position":
      return "多R:R";
    case "short-position":
      return "空R:R";
    case "text-annotation":
      return "文字";
  }
}

export interface OhlcSnapBar {
  open: number;
  high: number;
  low: number;
  close: number;
  /** Unix timestamp in seconds. */
  time?: number;
  /** Optional Unix timestamp in milliseconds (used when `time` is absent). */
  timestamp_ms?: number;
}

function barTimeSec(bar: OhlcSnapBar): number | null {
  if (typeof bar.time === "number" && Number.isFinite(bar.time)) {
    return bar.time;
  }
  if (typeof bar.timestamp_ms === "number" && Number.isFinite(bar.timestamp_ms)) {
    return Math.floor(bar.timestamp_ms / 1_000);
  }
  return null;
}

function findBarAtTimeSec(bars: readonly OhlcSnapBar[], timeSec: number): OhlcSnapBar | null {
  const n = bars.length;
  if (n === 0) return null;

  // O(log n) binary search on ascending bars first.
  let lo = 0;
  let hi = n - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const t = barTimeSec(bars[mid]!);
    if (t === null) break;
    if (t === timeSec) return bars[mid]!;
    if (t < timeSec) lo = mid + 1;
    else hi = mid - 1;
  }

  // Fallback linear scan in case a caller passed unsorted bars.
  for (let i = 0; i < n; i += 1) {
    if (barTimeSec(bars[i]!) === timeSec) {
      return bars[i]!;
    }
  }
  return null;
}

/**
 * Snaps a clicked price to the closest OHLC value of the bar at `timeSec`
 * under the active magnet mode (`"off"` | `"weak"` | `"strong"`).
 * When `invertToggle` is true (e.g. Ctrl/Cmd held), `"off"` temporarily becomes
 * `"weak"` and active magnet modes temporarily disable.
 */
export function snapPriceToBarOhlc(
  bars: readonly OhlcSnapBar[],
  timeSec: number | null,
  rawPrice: number,
  magnetMode: MarketChartMagnetMode,
  priceTick: number,
  invertToggle = false,
): number {
  const effectiveMode: MarketChartMagnetMode = invertToggle
    ? magnetMode === "off"
      ? "weak"
      : "off"
    : magnetMode;
  if (effectiveMode === "off" || timeSec === null || !Number.isFinite(rawPrice)) {
    return rawPrice;
  }
  const bar = findBarAtTimeSec(bars, timeSec);
  if (!bar) return rawPrice;

  const candidates = [bar.open, bar.high, bar.low, bar.close];
  let best = candidates[0]!;
  let bestDist = Math.abs(rawPrice - best);
  for (let i = 1; i < candidates.length; i += 1) {
    const c = candidates[i]!;
    const dist = Math.abs(rawPrice - c);
    if (dist < bestDist) {
      best = c;
      bestDist = dist;
    }
  }
  if (effectiveMode === "strong") {
    return best;
  }
  const safeTick = Number.isFinite(priceTick) && priceTick > 0 ? priceTick : 0.01;
  const barRange = Math.max(safeTick * 2, (bar.high - bar.low) * 0.35);
  return bestDist <= barRange ? best : rawPrice;
}

export type ChartReplaySpeed = 1 | 2 | 5 | 10;

export interface ChartObjectTreeIndicatorItem {
  id: string;
  label: string;
  color?: string;
  hidden?: boolean;
  configurable?: boolean;
  removable?: boolean;
}

export interface ChartObjectTreeReadOnlyLineItem {
  id: string;
  label: string;
  color?: string;
  valueLabel?: string;
}
