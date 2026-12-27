import { PriceScale, TimeScale, type Coordinate } from "../model";
import { drawAxisTag } from "./chart-axis-tags";
import { formatPriceAxisLabel } from "./chart-axis-format";
import type { PriceLineState } from "./chart-price-line-runtime";
import type {
  PhaseOneBandFill,
  PhaseOneBgBand,
  PhaseOneFootprintBar,
  PhaseOnePaneReferenceBand,
  PhaseOneTradeConnector,
  PhaseOneVolumeProfile,
} from "./chart-api-types";

type LayoutOptions = {
  axisLabelBackground: string;
  axisLabelBorder: string;
  axisTextColor: string;
  axisActiveBackground: string;
  axisActiveText: string;
};

type MarkerState = {
  markerId: string;
  time: number;
  position: "aboveBar" | "belowBar" | "inBar";
  shape: "circle" | "square" | "arrowUp" | "arrowDown";
  fill?: "solid" | "hollow";
  color: string;
  text: string;
};

export type RenderedSeriesMarkerGeometry = Readonly<{
  markerId: string;
  time: number;
  x: number;
  y: number;
  position: MarkerState["position"];
}>;

type Row = {
  time: number;
  index: Parameters<TimeScale["indexToCoordinate"]>[0];
  value: readonly number[];
};

type TradeLocationState = {
  request: {
    side: "long" | "short";
  };
  overlay: {
    longColor: string;
    shortColor: string;
    spanOpacity: number;
    connectorLineWidth: number;
    showSpan: boolean;
    showConnector: boolean;
    showMarkers: boolean;
    entryLabel: string;
    exitLabel: string;
  };
  resolvedEntryLogical: number;
  resolvedExitLogical: number;
  resolvedEntryPrice: number;
  resolvedExitPrice: number;
};

type ChartSeriesKind = "candlestick" | "line" | "area" | "baseline" | "bar" | "histogram" | "volume";

export function drawPriceLines(
  context: CanvasRenderingContext2D,
  paneWidth: number,
  paneHeight: number,
  priceScale: PriceScale,
  priceLines: ReadonlyMap<string, PriceLineState>,
  options: LayoutOptions,
  formatter: ((value: number) => string) | null,
): void {
  if (priceLines.size === 0) {
    return;
  }

  context.save();
  context.font = '11px "SF Mono", "Menlo", monospace';
  context.textBaseline = "middle";
  context.setLineDash([4, 4]);

  for (const line of priceLines.values()) {
    const y = toCoordinate(priceScale.priceToCoordinate(line.price));
    if (y < 0 || y > paneHeight) {
      continue;
    }

    context.setLineDash(
      line.lineStyle === "solid"
        ? []
        : line.lineStyle === "dotted"
          ? [2, 3]
          : [4, 4],
    );
    context.strokeStyle = line.color;
    context.lineWidth = line.lineWidth;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(paneWidth, y);
    context.stroke();
    context.setLineDash([]);

    const formattedPrice = formatPriceAxisLabel(line.price, formatter);
    const label = line.title.trim() === "" ? formattedPrice : `${line.title} ${formattedPrice}`;
    drawAxisTag(
      context,
      {
        text: label,
        x: Math.max(8, paneWidth - context.measureText(label).width - 22),
        y: y - 9,
      },
      {
        ...options,
        axisLabelBorder: line.color,
        axisTextColor: line.color,
      },
    );
  }

  context.restore();
}

export function drawSeriesMarkers(
  context: CanvasRenderingContext2D,
  rows: readonly Row[],
  markers: readonly MarkerState[],
  timeScale: TimeScale,
  priceScale: PriceScale,
  paneWidth: number,
  paneHeight: number,
  kind: ChartSeriesKind | null,
): readonly RenderedSeriesMarkerGeometry[] {
  if (markers.length === 0 || rows.length === 0 || kind === null) {
    return [];
  }

  const rowsByTime = new Map(rows.map((row) => [row.time, row]));

  context.save();
  context.font = '10.5px "JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace';
  context.textAlign = "center";
  context.textBaseline = "middle";

  const geometry: RenderedSeriesMarkerGeometry[] = [];
  const placedTextBoxes: Array<{ x1: number; x2: number; y1: number; y2: number }> = [];
  for (const marker of markers) {
    const row = rowsByTime.get(marker.time);
    if (row === undefined) {
      continue;
    }

    const x = timeScale.indexToCoordinate(row.index);
    const y = markerYForRow(row, marker.position, priceScale, kind, paneHeight);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > paneWidth || y < 0 || y > paneHeight) {
      continue;
    }

    drawMarkerShape(context, x, y, marker.shape, marker.color, marker.fill ?? "solid");
    geometry.push({ markerId: marker.markerId, time: marker.time, x, y, position: marker.position });
    if (marker.text !== "") {
      const halfW = context.measureText(marker.text).width / 2 + 3;
      const dir = marker.position === "belowBar" ? 1 : -1;
      const baseTextY = y + dir * 13;
      let chosenY: number | null = null;
      for (let tier = 0; tier < 3; tier += 1) {
        const candidateY = Math.max(8, Math.min(paneHeight - 8, baseTextY + dir * tier * 12));
        const box = { x1: x - halfW, x2: x + halfW, y1: candidateY - 6, y2: candidateY + 6 };
        const overlaps = placedTextBoxes.some(
          (prev) => box.x1 < prev.x2 && box.x2 > prev.x1 && box.y1 < prev.y2 && box.y2 > prev.y1,
        );
        if (!overlaps) {
          chosenY = candidateY;
          placedTextBoxes.push(box);
          break;
        }
      }
      if (chosenY !== null) {
        context.fillStyle = marker.color;
        context.fillText(marker.text, x, chosenY);
      }
    }
  }

  context.restore();
  return geometry;
}

export function drawTradeLocationOverlay(
  context: CanvasRenderingContext2D,
  state: TradeLocationState | null,
  paneHeight: number,
  timeScale: TimeScale,
  priceScale: PriceScale,
  deps: {
    backgroundColor: string;
  },
): void {
  if (state === null) {
    return;
  }

  const x1 = timeScale.logicalToCoordinate(state.resolvedEntryLogical as never);
  const x2 = timeScale.logicalToCoordinate(state.resolvedExitLogical as never);
  const y1 = toCoordinate(priceScale.priceToCoordinate(state.resolvedEntryPrice));
  const y2 = toCoordinate(priceScale.priceToCoordinate(state.resolvedExitPrice));
  if (![x1, x2, y1, y2].every(Number.isFinite)) {
    return;
  }

  const isLong = state.request.side === "long";
  const color = isLong ? state.overlay.longColor : state.overlay.shortColor;
  const left = Math.min(x1, x2);
  const right = Math.max(x1, x2);

  context.save();
  context.font = '11px "SF Mono", "Menlo", monospace';
  context.textAlign = "center";
  context.textBaseline = "middle";

  if (state.overlay.showSpan) {
    context.fillStyle = withAlpha(color, state.overlay.spanOpacity);
    context.fillRect(left, 0, Math.max(2, right - left), paneHeight);
  }

  if (state.overlay.showConnector) {
    context.strokeStyle = color;
    context.lineWidth = state.overlay.connectorLineWidth;
    context.setLineDash([6, 4]);
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
    context.setLineDash([]);
  }

  context.fillStyle = deps.backgroundColor;
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.arc(x1, y1, 4.5, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.beginPath();
  context.arc(x2, y2, 4.5, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  if (state.overlay.showMarkers) {
    drawMarkerShape(
      context,
      x1,
      isLong ? Math.min(paneHeight - 12, y1 + 18) : Math.max(12, y1 - 18),
      isLong ? "arrowUp" : "arrowDown",
      color,
    );
    drawMarkerShape(
      context,
      x2,
      isLong ? Math.max(12, y2 - 18) : Math.min(paneHeight - 12, y2 + 18),
      isLong ? "arrowDown" : "arrowUp",
      color,
    );
    context.fillStyle = color;
    context.fillText(
      state.overlay.entryLabel,
      x1,
      isLong ? Math.min(paneHeight - 10, y1 + 34) : Math.max(10, y1 - 34),
    );
    context.fillText(
      state.overlay.exitLabel,
      x2,
      isLong ? Math.max(10, y2 - 34) : Math.min(paneHeight - 10, y2 + 34),
    );
  }

  context.restore();
}

function markerYForRow(
  row: { value: readonly number[] },
  position: MarkerState["position"],
  priceScale: PriceScale,
  kind: ChartSeriesKind,
  paneHeight: number,
): number {
  const openY = toCoordinate(priceScale.priceToCoordinate(row.value[0]));
  const highY = toCoordinate(priceScale.priceToCoordinate(row.value[1]));
  const lowY = toCoordinate(priceScale.priceToCoordinate(row.value[2]));
  const closeY = toCoordinate(priceScale.priceToCoordinate(row.value[3]));

  if (position === "inBar") {
    if (kind === "histogram" || kind === "volume") {
      const range = priceScale.getPriceRange();
      const basePrice = range?.minValue() ?? 0;
      const baseY = toCoordinate(priceScale.priceToCoordinate(basePrice));
      return Math.max(12, Math.min(paneHeight - 12, (baseY + closeY) / 2));
    }
    return Math.max(12, Math.min(paneHeight - 12, closeY));
  }

  if (position === "aboveBar") {
    const anchor = kind === "line" || kind === "area" || kind === "baseline" ? closeY : highY;
    return Math.max(10, anchor - 14);
  }

  const anchor = kind === "line" || kind === "area" || kind === "baseline" ? closeY : lowY;
  return Math.min(paneHeight - 10, anchor + 14);
}

function drawMarkerShape(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  shape: MarkerState["shape"],
  color: string,
  fill: "solid" | "hollow" = "solid",
): void {
  context.save();
  context.fillStyle = color;
  context.strokeStyle = color;
  context.lineWidth = 1.5;

  if (shape === "circle") {
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    if (fill === "hollow") {
      context.stroke();
    } else {
      context.fill();
    }
    context.restore();
    return;
  }

  if (shape === "square") {
    if (fill === "hollow") {
      context.strokeRect(x - 4, y - 4, 8, 8);
    } else {
      context.fillRect(x - 4, y - 4, 8, 8);
    }
    context.restore();
    return;
  }

  context.beginPath();
  if (shape === "arrowUp") {
    context.moveTo(x, y - 6);
    context.lineTo(x + 6, y + 4);
    context.lineTo(x + 2, y + 4);
    context.lineTo(x + 2, y + 8);
    context.lineTo(x - 2, y + 8);
    context.lineTo(x - 2, y + 4);
    context.lineTo(x - 6, y + 4);
  } else {
    context.moveTo(x, y + 6);
    context.lineTo(x + 6, y - 4);
    context.lineTo(x + 2, y - 4);
    context.lineTo(x + 2, y - 8);
    context.lineTo(x - 2, y - 8);
    context.lineTo(x - 2, y - 4);
    context.lineTo(x - 6, y - 4);
  }
  context.closePath();
  if (fill === "hollow") {
    context.stroke();
  } else {
    context.fill();
  }
  context.restore();
}

function withAlpha(color: string, alpha: number): string {
  if (color.startsWith("#")) {
    const normalized = color.length === 4
      ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`
      : color;
    const red = Number.parseInt(normalized.slice(1, 3), 16);
    const green = Number.parseInt(normalized.slice(3, 5), 16);
    const blue = Number.parseInt(normalized.slice(5, 7), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  const rgbaMatch = color.match(/^rgba?\((.+)\)$/);
  if (rgbaMatch === null) {
    return color;
  }
  const [red = "0", green = "0", blue = "0"] = rgbaMatch[1].split(",").map((token) => token.trim());
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function toCoordinate(value: Coordinate | null): Coordinate {
  return (value ?? 0) as Coordinate;
}

export function drawSecondaryReferenceBands(
  context: CanvasRenderingContext2D,
  bands: readonly PhaseOnePaneReferenceBand[],
  paneWidth: number,
  paneHeight: number,
  priceScale: PriceScale,
  deps: {
    isLightSurface: boolean;
    textColor: string;
  },
): void {
  if (bands.length === 0 || paneWidth <= 16 || paneHeight <= 16) {
    return;
  }

  const defaultFill = deps.isLightSurface
    ? "rgba(126, 87, 194, 0.06)"
    : "rgba(126, 87, 194, 0.08)";
  const defaultLine = deps.isLightSurface
    ? "rgba(126, 87, 194, 0.42)"
    : "rgba(126, 87, 194, 0.48)";
  const defaultMidline = deps.isLightSurface
    ? "rgba(126, 87, 194, 0.22)"
    : "rgba(126, 87, 194, 0.24)";

  context.save();
  for (const band of bands) {
    if (!Number.isFinite(band.upper) || !Number.isFinite(band.lower)) {
      continue;
    }
    const rawYUpper = priceScale.priceToCoordinate(band.upper);
    const rawYLower = priceScale.priceToCoordinate(band.lower);
    if (rawYUpper === null || rawYLower === null || !Number.isFinite(rawYUpper) || !Number.isFinite(rawYLower)) {
      continue;
    }
    const topY = Math.max(0, Math.min(rawYUpper, rawYLower));
    const botY = Math.min(paneHeight, Math.max(rawYUpper, rawYLower));
    if (botY > topY) {
      context.fillStyle = band.fillColor ?? defaultFill;
      context.fillRect(0, topY, paneWidth, botY - topY);
    }

    const dash =
      band.lineStyle === "solid"
        ? []
        : band.lineStyle === "dotted"
          ? [2, 3]
          : [4, 4];
    context.strokeStyle = band.lineColor ?? defaultLine;
    context.lineWidth = 1;
    context.setLineDash(dash);
    for (const rawY of [rawYUpper, rawYLower]) {
      if (rawY >= 0 && rawY <= paneHeight) {
        const py = Math.round(rawY) + 0.5;
        context.beginPath();
        context.moveTo(0, py);
        context.lineTo(paneWidth, py);
        context.stroke();
      }
    }

    if (band.midline !== undefined && Number.isFinite(band.midline)) {
      const rawYMid = priceScale.priceToCoordinate(band.midline);
      if (rawYMid !== null && Number.isFinite(rawYMid) && rawYMid >= 0 && rawYMid <= paneHeight) {
        const py = Math.round(rawYMid) + 0.5;
        context.strokeStyle = defaultMidline;
        context.setLineDash([2, 4]);
        context.beginPath();
        context.moveTo(0, py);
        context.lineTo(paneWidth, py);
        context.stroke();
      }
    }

    if (band.showLabels !== false && paneWidth >= 140 && paneHeight >= 54) {
      // Anchor labels on the left margin so they stay completely clear of the top-right pane controls (⚙ ×)
      // and tuck the upper label cleanly below the top-left legend line when near the top of the pane.
      context.setLineDash([]);
      context.font = '9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      context.textAlign = "left";
      context.fillStyle = band.lineColor ?? defaultLine;
      if (rawYUpper >= 6 && rawYUpper <= paneHeight - 12) {
        if (rawYUpper >= 30) {
          context.textBaseline = "bottom";
          context.fillText(String(band.upper), 8, rawYUpper - 2);
        } else {
          context.textBaseline = "top";
          context.fillText(String(band.upper), 8, Math.max(22, rawYUpper + 2));
        }
      }
      if (rawYLower >= 14 && rawYLower <= paneHeight - 4) {
        if (rawYLower <= paneHeight - 14) {
          context.textBaseline = "top";
          context.fillText(String(band.lower), 8, rawYLower + 2);
        } else {
          context.textBaseline = "bottom";
          context.fillText(String(band.lower), 8, rawYLower - 2);
        }
      }
    }
  }
  context.restore();
}

export function drawPrimaryBgBands(
  context: CanvasRenderingContext2D,
  bgBands: readonly PhaseOneBgBand[],
  paneWidth: number,
  paneHeight: number,
  resolveTimeX: (time: number) => number | null,
): void {
  if (bgBands.length === 0) {
    return;
  }
  context.save();
  context.font = '10px "SF Mono", "Menlo", monospace';
  context.textBaseline = "top";
  for (const band of bgBands) {
    const x1 = resolveTimeX(band.startTime);
    const x2 = resolveTimeX(band.endTime);
    if (x1 === null || x2 === null || !Number.isFinite(x1) || !Number.isFinite(x2)) {
      continue;
    }
    const left = Math.max(0, Math.min(x1, x2));
    const right = Math.min(paneWidth, Math.max(x1, x2));
    if (right <= left) {
      continue;
    }
    const opacity = band.opacity ?? 0.12;
    context.fillStyle = withAlpha(band.color, opacity);
    context.fillRect(left, 0, Math.max(2, right - left), paneHeight);
    if (band.label && right - left >= 28) {
      context.fillStyle = withAlpha(band.color, Math.min(0.9, opacity + 0.55));
      context.fillText(band.label, left + 4, 4);
    }
  }
  context.restore();
}

export function drawPrimaryBandFills(
  context: CanvasRenderingContext2D,
  bandFills: readonly PhaseOneBandFill[],
  paneWidth: number,
  priceScale: PriceScale,
  resolveTimeX: (time: number) => number | null,
  defaultColor: string,
): void {
  if (bandFills.length === 0) {
    return;
  }
  context.save();
  for (const band of bandFills) {
    if (band.data.length < 2) {
      continue;
    }
    const opacity = band.opacity ?? 0.14;
    const upColor = withAlpha(band.upperColor ?? defaultColor, opacity);
    const downColor = withAlpha(band.lowerColor ?? band.upperColor ?? defaultColor, opacity);
    const pts: Array<{ x: number; yUpper: number; yLower: number; upperGeLower: boolean }> = [];
    for (let i = 0; i < band.data.length; i += 1) {
      const pt = band.data[i]!;
      const x = resolveTimeX(pt.time);
      if (x === null || !Number.isFinite(x)) {
        continue;
      }
      if (x < -80 || x > paneWidth + 80) {
        continue;
      }
      const yUpper = toCoordinate(priceScale.priceToCoordinate(pt.upper));
      const yLower = toCoordinate(priceScale.priceToCoordinate(pt.lower));
      if (!Number.isFinite(yUpper) || !Number.isFinite(yLower)) {
        continue;
      }
      pts.push({ x, yUpper, yLower, upperGeLower: pt.upper >= pt.lower });
    }
    if (pts.length < 2) {
      continue;
    }
    // Draw contiguous same-polarity segments so Ichimoku/Supertrend cloud polarity flips stay clean.
    let segStart = 0;
    while (segStart < pts.length - 1) {
      const polarity = pts[segStart]!.upperGeLower;
      let segEnd = segStart + 1;
      while (segEnd < pts.length - 1 && pts[segEnd]!.upperGeLower === polarity) {
        segEnd += 1;
      }
      context.fillStyle = polarity ? upColor : downColor;
      context.beginPath();
      context.moveTo(pts[segStart]!.x, pts[segStart]!.yUpper);
      for (let i = segStart + 1; i <= segEnd; i += 1) {
        context.lineTo(pts[i]!.x, pts[i]!.yUpper);
      }
      for (let i = segEnd; i >= segStart; i -= 1) {
        context.lineTo(pts[i]!.x, pts[i]!.yLower);
      }
      context.closePath();
      context.fill();
      segStart = segEnd;
    }
  }
  context.restore();
}

export function drawTradeConnectors(
  context: CanvasRenderingContext2D,
  connectors: readonly PhaseOneTradeConnector[],
  paneWidth: number,
  paneHeight: number,
  priceScale: PriceScale,
  resolveTimeX: (time: number) => number | null,
  deps: {
    positiveColor: string;
    negativeColor: string;
    backgroundColor: string;
  },
): void {
  if (connectors.length === 0) {
    return;
  }
  context.save();
  context.font = '10px "JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace';
  context.textAlign = "center";
  context.textBaseline = "middle";

  const placedConnBoxes: Array<{ x1: number; x2: number; y1: number; y2: number }> = [];
  for (const conn of connectors) {
    const x1 = resolveTimeX(conn.entryTime);
    const x2 = resolveTimeX(conn.exitTime);
    if (x1 === null || x2 === null || !Number.isFinite(x1) || !Number.isFinite(x2)) {
      continue;
    }
    if (Math.max(x1, x2) < -20 || Math.min(x1, x2) > paneWidth + 20) {
      continue;
    }
    const y1 = toCoordinate(priceScale.priceToCoordinate(conn.entryPrice));
    const y2 = toCoordinate(priceScale.priceToCoordinate(conn.exitPrice));
    if (!Number.isFinite(y1) || !Number.isFinite(y2)) {
      continue;
    }
    const isProfit =
      conn.pnl !== undefined
        ? conn.pnl >= 0
        : conn.side === "long"
          ? conn.exitPrice >= conn.entryPrice
          : conn.exitPrice <= conn.entryPrice;
    const stroke = conn.color ?? (isProfit ? deps.positiveColor : deps.negativeColor);

    context.strokeStyle = stroke;
    context.lineWidth = 1.5;
    context.setLineDash([5, 3]);
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
    context.setLineDash([]);

    // Entry & exit rings
    context.fillStyle = deps.backgroundColor;
    context.lineWidth = 1.6;
    context.beginPath();
    context.arc(x1, y1, 3.2, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.beginPath();
    context.arc(x2, y2, 3.2, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    const label =
      conn.label ??
      (conn.pnl !== undefined
        ? `${conn.pnl >= 0 ? "+" : ""}${Math.abs(conn.pnl) >= 100 ? Math.round(conn.pnl) : conn.pnl.toFixed(1)}`
        : "");
    if (label !== "" && Math.hypot(x2 - x1, y2 - y1) >= 26) {
      const mx = (x1 + x2) / 2;
      const baseMy = Math.max(10, Math.min(paneHeight - 10, (y1 + y2) / 2 - 10));
      const padX = 4;
      const w = context.measureText(label).width + padX * 2;
      const halfW = w / 2 + 2;
      let chosenMy: number | null = null;
      for (const offset of [0, -15, 15]) {
        const candidateMy = Math.max(9, Math.min(paneHeight - 9, baseMy + offset));
        const box = { x1: mx - halfW, x2: mx + halfW, y1: candidateMy - 8, y2: candidateMy + 8 };
        const overlaps = placedConnBoxes.some(
          (prev) => box.x1 < prev.x2 && box.x2 > prev.x1 && box.y1 < prev.y2 && box.y2 > prev.y1,
        );
        if (!overlaps) {
          chosenMy = candidateMy;
          placedConnBoxes.push(box);
          break;
        }
      }
      if (chosenMy !== null) {
        context.fillStyle = withAlpha(deps.backgroundColor, 0.9);
        context.fillRect(mx - w / 2, chosenMy - 7, w, 14);
        context.strokeStyle = withAlpha(stroke, 0.7);
        context.lineWidth = 1;
        context.strokeRect(mx - w / 2, chosenMy - 7, w, 14);
        context.fillStyle = stroke;
        context.fillText(label, mx, chosenMy);
      }
    }
  }

  context.restore();
}

function formatCompactOrderflowVol(vol: number): string {
  const abs = Math.abs(vol);
  if (abs >= 1_000_000) return `${(vol / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(vol / 1_000).toFixed(0)}k`;
  if (abs >= 1_000) return `${(vol / 1_000).toFixed(1)}k`;
  return String(Math.round(vol));
}

/**
 * Renders an institutional Volume Profile histogram (Buy/Sell stacked horizontal bins,
 * Value Area 70% band, dashed VAH/VAL levels, and solid POC line + right-edge label)
 * directly on the primary price scale canvas.
 */
export function drawPrimaryVolumeProfile(
  context: CanvasRenderingContext2D,
  profile: PhaseOneVolumeProfile,
  paneWidth: number,
  paneHeight: number,
  priceScale: PriceScale,
  deps: {
    positiveColor: string;
    negativeColor: string;
    accentColor: string;
    backgroundColor: string;
    textColor: string;
    priceFormatter?: ((value: number) => string) | null;
  },
): void {
  if (!profile || profile.bins.length === 0 || paneWidth <= 40 || paneHeight <= 24) {
    return;
  }
  let maxBinVol = 0;
  for (let i = 0; i < profile.bins.length; i += 1) {
    const tv = profile.bins[i]!.totalVolume;
    if (tv > maxBinVol) maxBinVol = tv;
  }
  if (maxBinVol <= 0) {
    return;
  }

  const side = profile.side ?? "right";
  const maxWidthRatio = Math.max(0.08, Math.min(0.45, profile.maxWidthRatio ?? 0.22));
  const maxBarPx = Math.max(24, Math.floor(paneWidth * maxWidthRatio));
  const buyColor = profile.buyColor ?? deps.positiveColor;
  const sellColor = profile.sellColor ?? deps.negativeColor;
  const pocColor = profile.pocColor ?? deps.accentColor;
  const vaColor = profile.valueAreaColor ?? deps.accentColor;
  const fmtPrice = (v: number) =>
    deps.priceFormatter ? deps.priceFormatter(v) : formatPriceAxisLabel(v);

  context.save();

  // 1. Subtle Value Area shading band across the plot
  const yVah = toCoordinate(priceScale.priceToCoordinate(profile.vahPrice));
  const yVal = toCoordinate(priceScale.priceToCoordinate(profile.valPrice));
  if (Number.isFinite(yVah) && Number.isFinite(yVal)) {
    const vaTop = Math.max(0, Math.min(yVah, yVal));
    const vaBot = Math.min(paneHeight, Math.max(yVah, yVal));
    if (vaBot > vaTop) {
      context.fillStyle = withAlpha(vaColor, 0.055);
      context.fillRect(0, vaTop, paneWidth, vaBot - vaTop);
    }

    // Dashed VAH / VAL reference guides
    context.strokeStyle = withAlpha(vaColor, 0.42);
    context.lineWidth = 1;
    context.setLineDash([4, 4]);
    for (const yGuide of [yVah, yVal]) {
      if (yGuide >= 0 && yGuide <= paneHeight) {
        context.beginPath();
        context.moveTo(0, Math.round(yGuide) + 0.5);
        context.lineTo(paneWidth, Math.round(yGuide) + 0.5);
        context.stroke();
      }
    }
    context.setLineDash([]);
  }

  // 2. Stacked Buy / Sell horizontal histogram bins
  for (let i = 0; i < profile.bins.length; i += 1) {
    const bin = profile.bins[i]!;
    if (bin.totalVolume <= 0) continue;
    const yHi = toCoordinate(priceScale.priceToCoordinate(bin.priceHigh));
    const yLo = toCoordinate(priceScale.priceToCoordinate(bin.priceLow));
    if (!Number.isFinite(yHi) || !Number.isFinite(yLo)) continue;
    const top = Math.min(yHi, yLo);
    const bot = Math.max(yHi, yLo);
    if (bot < -2 || top > paneHeight + 2) continue;

    const rawHeight = Math.max(2, bot - top);
    const barH = Math.max(1.5, rawHeight - 1);
    const y = top + (rawHeight - barH) * 0.5;
    const totalPx = Math.max(2, (bin.totalVolume / maxBinVol) * maxBarPx);
    const buyRatio = Math.max(0, Math.min(1, bin.buyVolume / Math.max(1e-9, bin.totalVolume)));
    const buyPx = totalPx * buyRatio;
    const sellPx = totalPx - buyPx;
    const alpha = bin.isPoc ? 0.62 : bin.inValueArea ? 0.36 : 0.19;

    if (side === "right") {
      const startX = paneWidth - totalPx;
      if (sellPx > 0.25) {
        context.fillStyle = withAlpha(sellColor, alpha);
        context.fillRect(startX, y, sellPx, barH);
      }
      if (buyPx > 0.25) {
        context.fillStyle = withAlpha(buyColor, alpha);
        context.fillRect(startX + sellPx, y, buyPx, barH);
      }
      if (bin.isPoc) {
        context.strokeStyle = withAlpha(pocColor, 0.9);
        context.lineWidth = 1;
        context.strokeRect(startX + 0.5, y + 0.5, Math.max(1, totalPx - 1), Math.max(1, barH - 1));
      }
    } else {
      if (buyPx > 0.25) {
        context.fillStyle = withAlpha(buyColor, alpha);
        context.fillRect(0, y, buyPx, barH);
      }
      if (sellPx > 0.25) {
        context.fillStyle = withAlpha(sellColor, alpha);
        context.fillRect(buyPx, y, sellPx, barH);
      }
      if (bin.isPoc) {
        context.strokeStyle = withAlpha(pocColor, 0.9);
        context.lineWidth = 1;
        context.strokeRect(0.5, y + 0.5, Math.max(1, totalPx - 1), Math.max(1, barH - 1));
      }
    }
  }

  // 3. Solid Point of Control (POC) line + compact VAH / POC / VAL labels
  const yPoc = toCoordinate(priceScale.priceToCoordinate(profile.pocPrice));
  if (Number.isFinite(yPoc) && yPoc >= 0 && yPoc <= paneHeight) {
    const py = Math.round(yPoc) + 0.5;
    context.strokeStyle = withAlpha(pocColor, 0.9);
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(0, py);
    context.lineTo(paneWidth, py);
    context.stroke();

    context.font = 'bold 10px "SF Mono", "Menlo", monospace';
    context.textBaseline = "middle";
    context.textAlign = side === "right" ? "right" : "left";
    const pocLabel = `POC ${fmtPrice(profile.pocPrice)}`;
    const tagW = context.measureText(pocLabel).width + 10;
    const tagX = side === "right" ? paneWidth - tagW - 4 : 4;
    const tagY = Math.max(10, Math.min(paneHeight - 10, yPoc));
    context.fillStyle = withAlpha(deps.backgroundColor, 0.92);
    context.fillRect(tagX, tagY - 8, tagW, 16);
    context.strokeStyle = withAlpha(pocColor, 0.85);
    context.lineWidth = 1;
    context.strokeRect(tagX + 0.5, tagY - 7.5, tagW - 1, 15);
    context.fillStyle = pocColor;
    context.fillText(pocLabel, side === "right" ? paneWidth - 9 : 9, tagY);
  }

  // Compact top-right provenance & VAH/VAL summary badge
  if (profile.basisLabel) {
    context.font = '10px "SF Mono", "Menlo", monospace';
    context.textBaseline = "top";
    context.textAlign = side === "right" ? "right" : "left";
    const badge = `VP(${profile.basisLabel}) VAH ${fmtPrice(profile.vahPrice)} · VAL ${fmtPrice(profile.valPrice)}`;
    const w = context.measureText(badge).width + 10;
    const bx = side === "right" ? Math.max(4, paneWidth - w - 4) : 4;
    context.fillStyle = withAlpha(deps.backgroundColor, 0.82);
    context.fillRect(bx, 4, w, 16);
    context.fillStyle = deps.textColor;
    context.fillText(badge, side === "right" ? bx + w - 5 : bx + 5, 7);
  }

  context.restore();
}

/**
 * Renders institutional Orderflow Footprint cluster cells (Bid × Ask ladders, POC highlight box,
 * diagonal buy/sell imbalance accents, and a compact bottom Delta strip) aligned to each bar's
 * horizontal coordinate and vertical price scale.
 */
export function drawPrimaryFootprintBars(
  context: CanvasRenderingContext2D,
  footprintBars: readonly PhaseOneFootprintBar[],
  paneWidth: number,
  paneHeight: number,
  barWidth: number,
  priceScale: PriceScale,
  resolveTimeX: (time: number) => number | null,
  deps: {
    positiveColor: string;
    negativeColor: string;
    accentColor: string;
    backgroundColor: string;
    textColor: string;
  },
): void {
  if (footprintBars.length === 0 || paneWidth <= 20 || paneHeight <= 24) {
    return;
  }

  // Compute global max level volume across visible bars for consistent heatmap intensity
  let maxLevelVol = 1;
  const visibleBars: Array<{ bar: PhaseOneFootprintBar; x: number }> = [];
  for (let i = 0; i < footprintBars.length; i += 1) {
    const fp = footprintBars[i]!;
    const x = resolveTimeX(fp.time);
    if (x === null || !Number.isFinite(x)) continue;
    if (x < -barWidth - 10 || x > paneWidth + barWidth + 10) continue;
    visibleBars.push({ bar: fp, x });
    for (let j = 0; j < fp.levels.length; j += 1) {
      const lv = fp.levels[j]!;
      const total = lv.bidVolume + lv.askVolume;
      if (total > maxLevelVol) maxLevelVol = total;
    }
  }
  if (visibleBars.length === 0) {
    return;
  }

  context.save();
  const cellW = Math.max(4, Math.min(84, barWidth * 0.94));
  const showBidAskNumbers = cellW >= 30;
  const showCompactDeltaStrip = cellW >= 12 && paneHeight >= 80;
  const deltaStripTop = paneHeight - 16;

  if (showCompactDeltaStrip) {
    context.fillStyle = withAlpha(deps.backgroundColor, 0.82);
    context.fillRect(0, deltaStripTop, paneWidth, 16);
    context.strokeStyle = withAlpha(deps.textColor, 0.16);
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, deltaStripTop + 0.5);
    context.lineTo(paneWidth, deltaStripTop + 0.5);
    context.stroke();
  }

  for (let i = 0; i < visibleBars.length; i += 1) {
    const { bar: fp, x } = visibleBars[i]!;
    const levels = fp.levels;
    if (levels.length === 0) continue;

    // Estimate vertical row height from adjacent levels on the price scale
    let stepPx = 10;
    if (levels.length >= 2) {
      const y0 = toCoordinate(priceScale.priceToCoordinate(levels[0]!.price));
      const y1 = toCoordinate(priceScale.priceToCoordinate(levels[1]!.price));
      const diff = Math.abs(y1 - y0);
      if (Number.isFinite(diff) && diff > 1) {
        stepPx = Math.max(3, Math.min(22, diff));
      }
    }
    const rowH = Math.max(2.5, stepPx - 1);
    const left = x - cellW * 0.5;

    for (let j = 0; j < levels.length; j += 1) {
      const lv = levels[j]!;
      const yMid = toCoordinate(priceScale.priceToCoordinate(lv.price));
      if (!Number.isFinite(yMid) || yMid < -rowH || yMid > (showCompactDeltaStrip ? deltaStripTop : paneHeight) + rowH) {
        continue;
      }
      const top = yMid - rowH * 0.5;
      const total = lv.bidVolume + lv.askVolume;
      const intensity = Math.max(0.14, Math.min(0.68, (total / maxLevelVol) * 0.68));
      const deltaColor = lv.delta >= 0 ? deps.positiveColor : deps.negativeColor;

      if (cellW < 6) {
        // Ultra-zoomed-out clean micro-indicator (POC + imbalance ticks only)
        if (lv.isPoc) {
          context.fillStyle = deps.accentColor;
          context.fillRect(x - 1.5, yMid - 1.5, 3, 3);
        } else if (lv.imbalance) {
          context.fillStyle = lv.imbalance === "buy" ? deps.positiveColor : deps.negativeColor;
          context.fillRect(x - 1, yMid - 1, 2, 2);
        }
        continue;
      }

      // Heat cell fill
      context.fillStyle = withAlpha(deltaColor, intensity);
      context.fillRect(left, top, cellW, rowH);

      // Diagonal imbalance side accent bar (buy = right/red, sell = left/green)
      if (lv.imbalance === "buy") {
        context.fillStyle = deps.positiveColor;
        context.fillRect(left + cellW - 2.5, top, 2.5, rowH);
      } else if (lv.imbalance === "sell") {
        context.fillStyle = deps.negativeColor;
        context.fillRect(left, top, 2.5, rowH);
      }

      // Bar POC bright highlight box
      if (lv.isPoc) {
        context.strokeStyle = deps.accentColor;
        context.lineWidth = 1.2;
        context.strokeRect(left + 0.5, top + 0.5, Math.max(1, cellW - 1), Math.max(1, rowH - 1));
      }

      // Tabular Bid × Ask numeric labels at wide zoom
      if (showBidAskNumbers && rowH >= 9) {
        context.font = lv.imbalance
          ? 'bold 9px "SF Mono", "Menlo", monospace'
          : '9px "SF Mono", "Menlo", monospace';
        context.textBaseline = "middle";
        context.textAlign = "center";
        const label = `${formatCompactOrderflowVol(lv.bidVolume)}×${formatCompactOrderflowVol(lv.askVolume)}`;
        context.fillStyle = deps.textColor;
        context.fillText(label, x, yMid);
      }
    }

    // Bottom per-bar Net Delta strip
    if (showCompactDeltaStrip) {
      context.font = '9px "SF Mono", "Menlo", monospace';
      context.textBaseline = "middle";
      context.textAlign = "center";
      const dColor = fp.delta >= 0 ? deps.positiveColor : deps.negativeColor;
      context.fillStyle = dColor;
      const dText = `${fp.delta >= 0 ? "+" : ""}${formatCompactOrderflowVol(fp.delta)}`;
      if (cellW >= 24) {
        context.fillText(dText, x, deltaStripTop + 8);
      } else {
        const dotH = Math.max(2, Math.min(10, (Math.abs(fp.delta) / Math.max(1, fp.totalVolume)) * 12));
        context.fillRect(x - Math.max(2, cellW * 0.28), deltaStripTop + (16 - dotH) * 0.5, Math.max(4, cellW * 0.56), dotH);
      }
    }
  }

  context.restore();
}

const HASH_F64_BUF = new ArrayBuffer(8);
const HASH_F64_VIEW = new Float64Array(HASH_F64_BUF);
const HASH_U32_VIEW = new Uint32Array(HASH_F64_BUF);

function fnvMixF64(hash: number, value: number): number {
  HASH_F64_VIEW[0] = value === 0 ? 0 : value;
  let h = Math.imul(hash ^ HASH_U32_VIEW[0]!, 16777619) >>> 0;
  h = Math.imul(h ^ HASH_U32_VIEW[1]!, 16777619) >>> 0;
  return h;
}

/**
 * Computes a complete IEEE-754 FNV-1a decoration signature for Volume Profile overlays (N-18).
 * Includes profile metadata/colors, bin price bounds (`priceLow`/`priceHigh`/`priceMid`),
 * buy/sell/total volumes, and POC/Value-Area flags so sub-cent price ticks, bin rescaling,
 * and theme/color updates always invalidate the Canvas cache.
 */
export function computeVolumeProfileDecorationSignature(
  volumeProfile: PhaseOneVolumeProfile | null | undefined,
): string {
  if (!volumeProfile) {
    return "";
  }
  let vpHash = 2166136261;
  vpHash = fnvMixF64(vpHash, volumeProfile.pocPrice);
  vpHash = fnvMixF64(vpHash, volumeProfile.vahPrice);
  vpHash = fnvMixF64(vpHash, volumeProfile.valPrice);
  vpHash = fnvMixF64(vpHash, volumeProfile.totalVolume);
  vpHash = fnvMixF64(vpHash, volumeProfile.maxWidthRatio ?? 0.22);
  for (const bin of volumeProfile.bins) {
    vpHash = fnvMixF64(vpHash, bin.priceLow);
    vpHash = fnvMixF64(vpHash, bin.priceHigh);
    vpHash = fnvMixF64(vpHash, bin.priceMid);
    vpHash = fnvMixF64(vpHash, bin.buyVolume);
    vpHash = fnvMixF64(vpHash, bin.sellVolume);
    vpHash = fnvMixF64(vpHash, bin.totalVolume);
    vpHash = Math.imul(vpHash ^ ((bin.isPoc ? 2 : 0) | (bin.inValueArea ? 1 : 0)), 16777619) >>> 0;
  }
  return [
    volumeProfile.id,
    volumeProfile.label ?? "",
    volumeProfile.bins.length,
    volumeProfile.side ?? "right",
    volumeProfile.basisLabel ?? "",
    volumeProfile.buyColor ?? "",
    volumeProfile.sellColor ?? "",
    volumeProfile.pocColor ?? "",
    volumeProfile.valueAreaColor ?? "",
    vpHash,
  ].join(":");
}

/**
 * Computes a complete IEEE-754 FNV-1a decoration signature for Footprint clusters (N-18).
 * Hashes raw float64 bits for bar totalVolume, delta, cumDelta, pocPrice, imbalance counts,
 * AND per-level price / bidVolume / askVolume / delta / imbalance / isPoc so sub-0.01 ticks
 * (e.g. CFFEX Treasury 0.005/0.002), delta zero-crossings (-0.01 -> +0.01), and live
 * forming-bar volume updates always invalidate the Canvas cache.
 */
export function computeFootprintDecorationSignature(
  footprintBars: readonly PhaseOneFootprintBar[],
): string {
  if (footprintBars.length === 0) {
    return "";
  }
  let fpHash = 2166136261;
  for (const bar of footprintBars) {
    fpHash = fnvMixF64(fpHash, bar.time);
    fpHash = fnvMixF64(fpHash, bar.totalVolume);
    fpHash = fnvMixF64(fpHash, bar.delta);
    fpHash = fnvMixF64(fpHash, bar.cumDelta);
    fpHash = fnvMixF64(fpHash, bar.pocPrice);
    fpHash = Math.imul(fpHash ^ ((bar.buyImbalanceCount << 8) ^ bar.sellImbalanceCount), 16777619) >>> 0;
    fpHash = Math.imul(fpHash ^ bar.levels.length, 16777619) >>> 0;
    for (const lvl of bar.levels) {
      const imbCode = lvl.imbalance === "buy" ? 1 : lvl.imbalance === "sell" ? 2 : 0;
      const pocBit = lvl.isPoc ? 4 : 0;
      fpHash = fnvMixF64(fpHash, lvl.price);
      fpHash = fnvMixF64(fpHash, lvl.bidVolume);
      fpHash = fnvMixF64(fpHash, lvl.askVolume);
      fpHash = fnvMixF64(fpHash, lvl.delta);
      fpHash = Math.imul(fpHash ^ (imbCode | pocBit), 16777619) >>> 0;
    }
  }
  return `${footprintBars.length}:${footprintBars[0]?.time}:${footprintBars.at(-1)?.time}:${fpHash}`;
}
