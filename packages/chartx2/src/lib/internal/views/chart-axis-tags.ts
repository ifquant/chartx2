import { findNearestRowByLogical, PriceScale, TimeScale, type Coordinate } from "../model";
import {
  formatPriceAxisLabel,
  formatTimeAxisLabel,
  formatVolumeAxisLabel,
} from "./chart-axis-format";
import { resolveDrawingTimeCoordinate } from "./chart-drawing-geometry";
import { sliceRowsByIndexRange } from "./chart-render-state";
import { DEFAULT_CHARTX_VISUAL_THEME } from "../../visual-theme";

type Layout = {
  width: number;
  height: number;
  top: number;
  right: number;
  bottom: number;
  left: number;
};

type PanePoint = {
  x: number;
  y: number;
};

type DrawingSnapGuideState = {
  paneId: string;
  color: string;
  price: number | null;
  source: "open" | "high" | "low" | "close" | null;
  time: number | null;
};

type AxisStyleOptions = {
  axisLabelBackground: string;
  axisLabelBorder: string;
  axisTextColor: string;
  axisActiveBackground: string;
  axisActiveText: string;
  numericFont?: string;
};

type LayoutOptions = AxisStyleOptions & {
  priceAxisPosition: "left" | "right";
};

const AXIS_TAG_HEIGHT = 18;

export type AxisTag = {
  text: string;
  x: number;
  y: number;
  maxWidth?: number;
  active?: boolean;
  /** Render clean borderless floating tabular numerals without box fill/border. */
  borderless?: boolean;
  backgroundColor?: string;
  borderColor?: string;
  textColor?: string;
};

export type AxisType = "primary" | "volume" | "secondary";

type NumericRangeLike = {
  minValue(): number;
  maxValue(): number;
  length(): number;
};

/** Formats subpane Y-axis ticks with uniform decimal precision across the entire pane range. */
export function formatSubpaneAxisLabel(
  value: number,
  range: NumericRangeLike,
): string {
  const maxAbs = Math.max(Math.abs(range.minValue()), Math.abs(range.maxValue()));
  if (maxAbs >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1)}B`;
  }
  if (maxAbs >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (maxAbs >= 100_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  const span = Math.abs(range.length());
  const decimals =
    span >= 200 ? 0 :
    span >= 20 ? 1 :
    span >= 2 ? 2 :
    span >= 0.2 ? 3 :
    4;
  const fixed = value.toFixed(decimals);
  // Avoid displaying "-0.0" or "-0"
  return Number(fixed) === 0 ? (0).toFixed(decimals) : fixed;
}

export function resolveLastPriceAxisTagY(
  layout: Layout,
  paneTop: number,
  paneHeight: number,
  priceScale: PriceScale,
  price: number,
): number | null {
  const y = priceScale.priceToCoordinate(price);
  if (y === null || !Number.isFinite(y) || y < 0 || y > paneHeight) {
    return null;
  }
  const paneLabelTop = layout.top + paneTop;
  const paneLabelBottom = paneLabelTop + paneHeight - AXIS_TAG_HEIGHT;
  return resolvePriceAxisTagY(layout.top + paneTop + y, paneLabelTop, paneLabelBottom);
}

export function drawPriceAxis(
  context: CanvasRenderingContext2D,
  layout: Layout,
  paneTop: number,
  paneHeight: number,
  priceScale: PriceScale,
  crosshair: PanePoint | null,
  options: LayoutOptions,
  axisType: AxisType,
  formatter: ((value: number) => string) | null,
  overlayTag: AxisTag | null = null,
  avoidTagYs: readonly number[] = [],
): void {
  const range = priceScale.getPriceRange();
  if (range === null) {
    return;
  }

  context.save();
  context.font = options.numericFont ?? `${DEFAULT_CHARTX_VISUAL_THEME.typography.fontSize} ${DEFAULT_CHARTX_VISUAL_THEME.typography.numericFont}`;
  context.textBaseline = "middle";

  const formatTick = (price: number): string => {
    if (axisType === "volume") {
      return formatVolumeAxisLabel(price);
    }
    const scaleFormatted = priceScale.formatValue(price);
    if (scaleFormatted !== null) {
      return scaleFormatted;
    }
    if (axisType === "secondary") {
      return formatSubpaneAxisLabel(price, range);
    }
    return formatPriceAxisLabel(price, formatter);
  };

  const maxReadableTicks = Math.max(2, Math.floor(paneHeight / 28));
  const desiredTicks = clamp(Math.floor(paneHeight / 64), 2, 7);
  const tickCount = paneHeight < 36 ? 1 : Math.min(desiredTicks, maxReadableTicks);
  const paneLabelTop = layout.top + paneTop;
  const paneLabelBottom = paneLabelTop + paneHeight - AXIS_TAG_HEIGHT;
  const verticalPad = paneHeight < 96 ? Math.min(10, paneHeight * 0.14) : Math.min(12, paneHeight * 0.06);
  const spanHeight = Math.max(0, paneHeight - verticalPad * 2);
  const labels: AxisTag[] = Array.from({ length: tickCount }, (_, index) => {
    const ratio = tickCount === 1 ? 0.5 : index / (tickCount - 1);
    const tickY = verticalPad + spanHeight * ratio;
    const price = priceScale.coordinateToPrice(tickY) ?? (range.maxValue() - range.length() * (tickY / Math.max(1, paneHeight)));
    const text = formatTick(price);
    return {
      text,
      x: resolvePriceAxisTagX(context, layout, options, text),
      y: resolvePriceAxisTagY(layout.top + paneTop + tickY, paneLabelTop, paneLabelBottom),
      maxWidth: resolvePriceAxisTagMaxWidth(layout, options.priceAxisPosition),
      borderless: true,
    };
  });

  // Strict vertical anti-collision pass: guarantees ordinary Y-axis labels never overlap each other or the live-price pill.
  let lastBottomY = Number.NEGATIVE_INFINITY;
  const minVerticalGap = 4;
  const avoidRadius = 18;
  for (const label of labels) {
    if (label.y < lastBottomY + minVerticalGap) {
      continue;
    }
    if (avoidTagYs.some((avoidY) => Math.abs(label.y - avoidY) <= avoidRadius)) {
      continue;
    }
    drawAxisTag(context, label, options);
    lastBottomY = label.y + AXIS_TAG_HEIGHT;
  }

  if (crosshair !== null) {
    const price = priceScale.coordinateToPrice(crosshair.y);
    if (price !== null) {
      const text = formatTick(price);
      drawAxisTag(context, {
        text,
        x: resolvePriceAxisTagX(context, layout, options, text),
        y: resolvePriceAxisTagY(layout.top + paneTop + crosshair.y, paneLabelTop, paneLabelBottom),
        maxWidth: resolvePriceAxisTagMaxWidth(layout, options.priceAxisPosition),
        active: true,
      }, options);
    }
  }

  if (overlayTag !== null) {
    drawAxisTag(context, overlayTag, options);
  }

  context.restore();
}

export function buildMagnetAxisTag(
  layout: Layout,
  paneTop: number,
  priceScale: PriceScale,
  guide: DrawingSnapGuideState,
  formatter: ((value: number) => string) | null,
  axisPosition: "left" | "right" = "right",
  tagStyle?: { background: string; border: string; text: string },
): AxisTag | null {
  if (guide.price === null) {
    return null;
  }
  const y = priceScale.priceToCoordinate(guide.price);
  if (y === null) {
    return null;
  }

  return {
    text: `MAG ${guide.source?.toUpperCase() ?? "PRICE"} ${formatPriceAxisLabel(guide.price, formatter)}`,
    x: axisPosition === "left" ? 4 : layout.width - layout.right + 6,
    y: layout.top + paneTop + y - 9,
    maxWidth: resolvePriceAxisTagMaxWidth(layout, axisPosition),
    backgroundColor: tagStyle?.background ?? guide.color,
    borderColor: tagStyle?.border ?? guide.color,
    textColor: tagStyle?.text,
  };
}

export function drawTimeAxis(
  context: CanvasRenderingContext2D,
  layout: Layout,
  rows: readonly { time: number; index: number }[],
  timeScale: TimeScale,
  crosshair: PanePoint | null,
  options: LayoutOptions,
  formatter: ((time: number) => string) | null,
  overlayTag: AxisTag | null = null,
): void {
  if (rows.length === 0) {
    return;
  }

  const paneHeight = layout.height - layout.top - layout.bottom;
  const visible = timeScale.visibleStrictRange();
  const minIndex = rows[0]?.index ?? 0;
  const maxIndex = rows[rows.length - 1]?.index ?? 0;
  const start = visible === null ? minIndex : clamp(visible.left(), minIndex, maxIndex);
  const end = visible === null ? maxIndex : clamp(visible.right(), minIndex, maxIndex);
  const tickCount = clamp(Math.floor((layout.width - layout.left - layout.right) / 140), 3, 7);
  const anchors = collectVisibleTimeAnchors(rows, start, end, tickCount);

  context.save();
  context.font = options.numericFont ?? `${DEFAULT_CHARTX_VISUAL_THEME.typography.fontSize} ${DEFAULT_CHARTX_VISUAL_THEME.typography.numericFont}`;
  context.textBaseline = "top";
  context.fillStyle = options.axisTextColor;

  let lastRightEdge = Number.NEGATIVE_INFINITY;
  for (const row of anchors) {
    const text = formatTimeAxisLabel(row.time, formatter);
    const x = layout.left + timeScale.indexToCoordinate(row.index as never);
    const textWidth = context.measureText(text).width;
    const tagX = clampCenterTag(x, textWidth, layout.left, layout.width - layout.right);
    const boxWidth = Math.ceil(textWidth + 12);
    if (tagX < lastRightEdge + 6) {
      continue;
    }
    drawAxisTag(context, {
      text,
      x: tagX,
      y: layout.top + paneHeight + 8,
      borderless: true,
    }, options);
    lastRightEdge = tagX + boxWidth;
  }

  if (crosshair !== null) {
    const logical = Math.round(timeScale.coordinateToLogical(crosshair.x));
    const row = findNearestRowByLogical(rows, logical);
    if (row === null) {
      context.restore();
      return;
    }
    const text = formatTimeAxisLabel(row.time, formatter);
    drawAxisTag(context, {
      text,
      x: clampCenterTag(layout.left + crosshair.x, context.measureText(text).width, layout.left, layout.width - layout.right),
      y: layout.top + paneHeight + 8,
      active: true,
    }, options);
  }

  if (overlayTag !== null) {
    drawAxisTag(context, overlayTag, options);
  }

  context.restore();
}

export function buildMagnetTimeAxisTag(
  layout: Layout,
  rows: readonly { time: number; index: number }[],
  timeScale: TimeScale,
  guide: DrawingSnapGuideState,
  formatter: ((time: number) => string) | null,
  tagStyle?: { background: string; border: string; text: string },
): AxisTag | null {
  if (guide.time === null || rows.length === 0) {
    return null;
  }
  const x = resolveDrawingTimeCoordinate(guide.time, rows, timeScale);
  const text = `MAG ${formatTimeAxisLabel(guide.time, formatter)}`;
  const estimatedWidth = text.length * 7;
  return {
    text,
    x: clampCenterTag(layout.left + x, estimatedWidth, layout.left, layout.width - layout.right),
    y: layout.top + (layout.height - layout.top - layout.bottom) + 8,
    backgroundColor: tagStyle?.background ?? guide.color,
    borderColor: tagStyle?.border ?? guide.color,
    textColor: tagStyle?.text,
  };
}

export function drawAxisTag(
  context: CanvasRenderingContext2D,
  tag: AxisTag,
  options: AxisStyleOptions,
): void {
  const displayText = fitAxisTagText(context, tag.text, tag.maxWidth);
  const textWidth = context.measureText(displayText).width;
  const boxWidth = Math.min(Math.ceil(textWidth + 12), tag.maxWidth ?? Number.POSITIVE_INFINITY);
  const boxHeight = AXIS_TAG_HEIGHT;

  const isBorderless =
    tag.borderless === true &&
    !tag.active &&
    tag.backgroundColor === undefined &&
    tag.borderColor === undefined;

  if (!isBorderless) {
    context.fillStyle = tag.backgroundColor ?? (tag.active ? options.axisActiveBackground : options.axisLabelBackground);
    context.strokeStyle = tag.borderColor ?? (tag.active ? options.axisActiveBackground : options.axisLabelBorder);
    context.lineWidth = 1;
    context.fillRect(tag.x, tag.y, boxWidth, boxHeight);
    context.strokeRect(tag.x + 0.5, tag.y + 0.5, boxWidth - 1, boxHeight - 1);
  }
  context.fillStyle = tag.textColor ?? (tag.active ? options.axisActiveText : options.axisTextColor);
  context.fillText(
    displayText,
    tag.x + 6,
    tag.y + (context.textBaseline === "middle" ? boxHeight / 2 : 4),
  );
}

export function drawPriceAxisActiveTag(
  context: CanvasRenderingContext2D,
  layout: Layout,
  paneTop: number,
  paneHeight: number,
  priceScale: PriceScale,
  crosshair: PanePoint | null,
  options: LayoutOptions,
  axisType: AxisType,
  formatter: ((value: number) => string) | null,
): void {
  if (crosshair === null) {
    return;
  }
  const price = priceScale.coordinateToPrice(crosshair.y);
  if (price === null) {
    return;
  }
  const paneLabelTop = layout.top + paneTop;
  const paneLabelBottom = paneLabelTop + paneHeight - AXIS_TAG_HEIGHT;
  const range = priceScale.getPriceRange();
  const scaleFormatted = priceScale.formatValue(price);
  const text =
    axisType === "volume"
      ? formatVolumeAxisLabel(price)
      : scaleFormatted !== null
        ? scaleFormatted
        : axisType === "secondary" && range !== null
          ? formatSubpaneAxisLabel(price, range)
          : formatPriceAxisLabel(price, formatter);

  context.save();
  context.font = options.numericFont ?? `${DEFAULT_CHARTX_VISUAL_THEME.typography.fontSize} ${DEFAULT_CHARTX_VISUAL_THEME.typography.numericFont}`;
  context.textBaseline = "middle";
  drawAxisTag(context, {
    text,
    x: resolvePriceAxisTagX(context, layout, options, text),
    y: resolvePriceAxisTagY(layout.top + paneTop + crosshair.y, paneLabelTop, paneLabelBottom),
    maxWidth: resolvePriceAxisTagMaxWidth(layout, options.priceAxisPosition),
    active: true,
  }, options);
  context.restore();
}

export function formatBarCountdown(
  barTime: number,
  timeframeSeconds: number | null,
  nowMs: number = Date.now(),
): string | null {
  if (timeframeSeconds === null || !Number.isFinite(timeframeSeconds) || timeframeSeconds <= 0) {
    return null;
  }
  if (!Number.isFinite(barTime) || barTime <= 0) {
    return null;
  }
  const barStartMs = Math.abs(barTime) < 100_000_000_000 ? barTime * 1000 : barTime;
  const barEndMs = barStartMs + timeframeSeconds * 1000;
  if (nowMs < barStartMs || nowMs > barEndMs + 5000) {
    return null;
  }
  const remainingSec = Math.max(0, Math.ceil((barEndMs - nowMs) / 1000));
  const hours = Math.floor(remainingSec / 3600);
  const minutes = Math.floor((remainingSec % 3600) / 60);
  const seconds = remainingSec % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function drawLastPriceLine(
  context: CanvasRenderingContext2D,
  paneWidth: number,
  paneHeight: number,
  priceScale: PriceScale,
  price: number,
  color: string,
): void {
  const y = priceScale.priceToCoordinate(price);
  if (y === null || !Number.isFinite(y) || y < 0 || y > paneHeight) {
    return;
  }
  const snappedY = Math.round(y) + 0.5;
  context.save();
  context.strokeStyle = color;
  context.lineWidth = 1;
  context.setLineDash([2, 3]);
  context.beginPath();
  context.moveTo(0, snappedY);
  context.lineTo(paneWidth, snappedY);
  context.stroke();
  context.restore();
}

export function drawLastPriceAxisTag(
  context: CanvasRenderingContext2D,
  layout: Layout,
  paneTop: number,
  paneHeight: number,
  priceScale: PriceScale,
  price: number,
  badgeColor: string,
  textColor: string,
  options: LayoutOptions,
  formatter: ((value: number) => string) | null,
  countdownText: string | null = null,
): void {
  const tagY = resolveLastPriceAxisTagY(layout, paneTop, paneHeight, priceScale, price);
  if (tagY === null) {
    return;
  }
  const paneLabelTop = layout.top + paneTop;
  const text = priceScale.formatValue(price) ?? formatPriceAxisLabel(price, formatter);
  const maxWidth = resolvePriceAxisTagMaxWidth(layout, options.priceAxisPosition);

  context.save();
  context.font = options.numericFont ?? `${DEFAULT_CHARTX_VISUAL_THEME.typography.fontSize} ${DEFAULT_CHARTX_VISUAL_THEME.typography.numericFont}`;
  context.textBaseline = "middle";
  drawAxisTag(context, {
    text,
    x: resolvePriceAxisTagX(context, layout, options, text),
    y: tagY,
    maxWidth,
    backgroundColor: badgeColor,
    borderColor: badgeColor,
    textColor,
  }, options);

  if (countdownText !== null && countdownText.trim() !== "") {
    const subY = tagY + AXIS_TAG_HEIGHT - 1;
    if (subY + AXIS_TAG_HEIGHT <= paneLabelTop + paneHeight + 4) {
      drawAxisTag(context, {
        text: countdownText,
        x: resolvePriceAxisTagX(context, layout, options, countdownText),
        y: subY,
        maxWidth,
        backgroundColor: badgeColor,
        borderColor: badgeColor,
        textColor,
      }, options);
    }
  }
  context.restore();
}

export function resolveSessionBreakIndices(
  rows: readonly { time: number; index: number }[],
): readonly number[] {
  if (rows.length < 2) {
    return [];
  }
  // Estimate median bar interval to distinguish intraday vs daily+ bars.
  const firstT = normalizeEpochSeconds(rows[0]!.time);
  const secondT = normalizeEpochSeconds(rows[1]!.time);
  const isDailyOrHigher = Math.abs(secondT - firstT) >= 86_400;
  const indices: number[] = [];

  let prevKey = sessionBucketKey(firstT, isDailyOrHigher);
  for (let i = 1; i < rows.length; i += 1) {
    const currSec = normalizeEpochSeconds(rows[i]!.time);
    const currKey = sessionBucketKey(currSec, isDailyOrHigher);
    if (currKey !== prevKey) {
      indices.push(rows[i]!.index);
      prevKey = currKey;
    }
  }
  return indices;
}

export function drawSessionBreaks(
  context: CanvasRenderingContext2D,
  rows: readonly { time: number; index: number }[],
  timeScale: TimeScale,
  paneWidth: number,
  paneHeight: number,
  color: string,
): void {
  const breakIndices = resolveSessionBreakIndices(rows);
  if (breakIndices.length === 0) {
    return;
  }
  context.save();
  context.strokeStyle = color;
  context.lineWidth = 1;
  context.setLineDash([3, 3]);
  context.beginPath();
  for (const index of breakIndices) {
    const x = Math.round(timeScale.indexToCoordinate(index as never)) + 0.5;
    if (x < 0 || x > paneWidth) {
      continue;
    }
    context.moveTo(x, 0);
    context.lineTo(x, paneHeight);
  }
  context.stroke();
  context.restore();
}

function normalizeEpochSeconds(time: number): number {
  return Math.abs(time) >= 100_000_000_000 ? Math.floor(time / 1000) : Math.floor(time);
}

function sessionBucketKey(epochSec: number, isDailyOrHigher: boolean): number {
  if (isDailyOrHigher) {
    // UTC+8 calendar month key for daily/weekly charts.
    const date = new Date((epochSec + 8 * 3600) * 1000);
    return date.getUTCFullYear() * 12 + date.getUTCMonth();
  }
  // China futures trading-day bucket: UTC+8 shifted by +3h so 21:00 night open
  // starts the next trading day and 00:00..02:30 night tail stays in the same session.
  return Math.floor((epochSec + 11 * 3600) / 86_400);
}

export function drawTimeAxisActiveTag(
  context: CanvasRenderingContext2D,
  layout: Layout,
  rows: readonly { time: number; index: number }[],
  timeScale: TimeScale,
  crosshair: PanePoint | null,
  options: LayoutOptions,
  formatter: ((time: number) => string) | null,
): void {
  if (crosshair === null || rows.length === 0) {
    return;
  }
  const logical = Math.round(timeScale.coordinateToLogical(crosshair.x));
  const row = findNearestRowByLogical(rows, logical);
  if (row === null) {
    return;
  }
  const paneHeight = layout.height - layout.top - layout.bottom;
  const text = formatTimeAxisLabel(row.time, formatter);
  context.save();
  context.font = options.numericFont ?? `${DEFAULT_CHARTX_VISUAL_THEME.typography.fontSize} ${DEFAULT_CHARTX_VISUAL_THEME.typography.numericFont}`;
  context.textBaseline = "top";
  drawAxisTag(context, {
    text,
    x: clampCenterTag(layout.left + crosshair.x, context.measureText(text).width, layout.left, layout.width - layout.right),
    y: layout.top + paneHeight + 8,
    active: true,
  }, options);
  context.restore();
}

function resolvePriceAxisTagY(centerY: number, minTop: number, maxTop: number): number {
  return clamp(centerY - AXIS_TAG_HEIGHT / 2, minTop, Math.max(minTop, maxTop));
}

function collectVisibleTimeAnchors(
  rows: readonly { time: number; index: number }[],
  start: number,
  end: number,
  tickCount: number,
): readonly { time: number; index: number }[] {
  const visible = sliceRowsByIndexRange(rows, start, end, 0);
  if (visible.length === 0) {
    return [];
  }
  if (visible.length <= tickCount) {
    return visible;
  }

  const lastIndex = visible.length - 1;
  const anchors: { time: number; index: number }[] = [];
  for (let tick = 0; tick < tickCount; tick += 1) {
    const ratio = tickCount === 1 ? 0 : tick / (tickCount - 1);
    const candidate = visible[Math.round(lastIndex * ratio)];
    if (candidate !== undefined && anchors.at(-1)?.index !== candidate.index) {
      anchors.push(candidate);
    }
  }
  return anchors;
}

function clampCenterTag(
  centerX: number,
  textWidth: number,
  minX: number,
  maxX: number,
): number {
  const boxWidth = Math.ceil(textWidth + 12);
  return clamp(centerX - boxWidth / 2, minX, maxX - boxWidth);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function resolvePriceAxisTagX(
  context: CanvasRenderingContext2D,
  layout: Layout,
  options: Pick<LayoutOptions, "priceAxisPosition">,
  text: string,
): number {
  if (options.priceAxisPosition === "right") {
    return layout.width - layout.right + 6;
  }
  const boxWidth = Math.ceil(context.measureText(text).width + 12);
  return Math.max(4, layout.left - boxWidth - 6);
}

function resolveLeftPriceAxisTagMaxWidth(layout: Layout): number {
  return Math.max(18, layout.left - 10);
}

function resolvePriceAxisTagMaxWidth(
  layout: Layout,
  position: "left" | "right",
): number | undefined {
  if (position === "left") {
    return resolveLeftPriceAxisTagMaxWidth(layout);
  }
  return layout.right >= 36 ? Math.max(24, layout.right - 10) : undefined;
}

function fitAxisTagText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number | undefined,
): string {
  if (maxWidth === undefined || context.measureText(text).width + 12 <= maxWidth) {
    return text;
  }
  const availableTextWidth = Math.max(0, maxWidth - 12);
  const ellipsis = "...";
  if (context.measureText(ellipsis).width > availableTextWidth) {
    return "";
  }
  let low = 0;
  let high = text.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (context.measureText(`${text.slice(0, middle)}${ellipsis}`).width <= availableTextWidth) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return `${text.slice(0, low)}${ellipsis}`;
}

function toCoordinate(value: Coordinate | null): Coordinate {
  return (value ?? 0) as Coordinate;
}
