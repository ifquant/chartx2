import { PriceScale, type Coordinate } from "../model";
import { formatPriceAxisLabel } from "./chart-axis-format";

type DrawingDragHandle = "start" | "end" | "aux" | "move";
type DrawingLineStyle = "solid" | "dashed" | "dotted";
type DrawingShape =
  | "trend-line"
  | "ray"
  | "extended-line"
  | "vertical-line"
  | "fib-retracement"
  | "parallel-channel"
  | "rectangle"
  | "long-position"
  | "short-position"
  | "text-annotation";

type HorizontalLineDrawing = {
  id: string;
  kind: "horizontal-line";
  visible: boolean;
  locked?: boolean;
  line: {
    price: number;
    lineWidth: number;
    color?: string;
    lineStyle?: DrawingLineStyle;
  };
};

type TrendLineDrawing = {
  id: string;
  kind: "trend-line";
  visible: boolean;
  startTime: number;
  startPrice: number;
  endTime: number;
  endPrice: number;
  color: string;
  lineWidth: number;
  shape?: DrawingShape;
  lineStyle?: DrawingLineStyle;
  fillColor?: string;
  locked?: boolean;
  text?: string;
  fibLevels?: readonly number[];
  channelOffsetPrice?: number;
  targetPrice?: number;
  stopPrice?: number;
};

type DrawingSnapGuideState = {
  color: string;
  price: number | null;
  time: number | null;
};

const DEFAULT_FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1] as const;

function lineDashForStyle(style?: DrawingLineStyle): number[] {
  if (style === "dashed") return [6, 4];
  if (style === "dotted") return [2, 3];
  return [];
}

function drawAnchorHandle(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  hovered: boolean,
  handleBackgroundColor: string,
): void {
  context.fillStyle = hovered ? handleBackgroundColor : color;
  context.strokeStyle = color;
  context.lineWidth = hovered ? 2 : 1.5;
  context.beginPath();
  context.arc(x, y, hovered ? 6 : 4, 0, Math.PI * 2);
  context.fill();
  if (hovered) {
    context.stroke();
  }
}

function withAlphaColor(color: string, alpha: number): string {
  if (color.startsWith("#")) {
    const normalized = color.length === 4
      ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`
      : color;
    const r = Number.parseInt(normalized.slice(1, 3), 16);
    const g = Number.parseInt(normalized.slice(3, 5), 16);
    const b = Number.parseInt(normalized.slice(5, 7), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  const match = color.match(/^rgba?\(([^)]+)\)$/);
  if (match) {
    const [r = "64", g = "128", b = "255"] = match[1]!.split(",").map((s) => s.trim());
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return color;
}

function projectRayOrExtended(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  paneWidth: number,
  extendLeft: boolean,
  extendRight: boolean,
): { ax: number; ay: number; bx: number; by: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
    return { ax: x1, ay: y1, bx: x2, by: y2 };
  }
  const reach = Math.max(paneWidth, 2400);
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  return {
    ax: extendLeft ? x1 - ux * reach : x1,
    ay: extendLeft ? y1 - uy * reach : y1,
    bx: extendRight ? x2 + ux * reach : x2,
    by: extendRight ? y2 + uy * reach : y2,
  };
}

export function drawPaneDrawings(
  context: CanvasRenderingContext2D,
  drawings: readonly (HorizontalLineDrawing | TrendLineDrawing)[],
  deps: {
    resolveDrawingTimeCoordinate(time: number): number;
    priceScale: PriceScale;
    selectedDrawingId: string | null;
    hoveredDrawingId: string | null;
    hoveredDrawingHandle: DrawingDragHandle | null;
    selectionColor: string;
    handleBackgroundColor: string;
    paneWidth?: number;
    paneHeight?: number;
    priceFormatter?: ((value: number) => string) | null;
    positiveColor?: string;
    negativeColor?: string;
  },
): void {
  const paneWidth = deps.paneWidth ?? context.canvas.width;
  const paneHeight = deps.paneHeight ?? 600;
  const positiveColor = deps.positiveColor ?? "#089981";
  const negativeColor = deps.negativeColor ?? "#f23645";

  for (const drawing of drawings) {
    if (!drawing.visible) {
      continue;
    }

    if (drawing.kind === "horizontal-line") {
      if (deps.selectedDrawingId === drawing.id) {
        const y = toCoordinate(deps.priceScale.priceToCoordinate(drawing.line.price));
        context.save();
        context.strokeStyle = deps.selectionColor;
        context.lineWidth = drawing.line.lineWidth + 6;
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(paneWidth, y);
        context.stroke();
        if (!drawing.locked) {
          drawAnchorHandle(
            context,
            Math.max(24, paneWidth * 0.5),
            y,
            drawing.line.color ?? deps.selectionColor,
            deps.hoveredDrawingId === drawing.id && deps.hoveredDrawingHandle === "move",
            deps.handleBackgroundColor,
          );
        }
        context.restore();
      }
      continue;
    }

    const shape: DrawingShape = drawing.shape ?? "trend-line";
    const startX = deps.resolveDrawingTimeCoordinate(drawing.startTime);
    const endX = deps.resolveDrawingTimeCoordinate(drawing.endTime);
    const startY = toCoordinate(deps.priceScale.priceToCoordinate(drawing.startPrice));
    const endY = toCoordinate(deps.priceScale.priceToCoordinate(drawing.endPrice));
    const isSelected = deps.selectedDrawingId === drawing.id;
    const isHovered = deps.hoveredDrawingId === drawing.id;
    const dash = lineDashForStyle(drawing.lineStyle);

    context.save();

    if (shape === "vertical-line") {
      const snappedX = Math.round(startX) + 0.5;
      context.strokeStyle = drawing.color;
      context.lineWidth = drawing.lineWidth;
      context.setLineDash(dash.length > 0 ? dash : [4, 4]);
      context.beginPath();
      context.moveTo(snappedX, 0);
      context.lineTo(snappedX, paneHeight);
      context.stroke();
      context.setLineDash([]);
      if (isSelected) {
        context.strokeStyle = deps.selectionColor;
        context.lineWidth = drawing.lineWidth + 6;
        context.beginPath();
        context.moveTo(snappedX, 0);
        context.lineTo(snappedX, paneHeight);
        context.stroke();
        drawAnchorHandle(
          context,
          snappedX,
          Math.max(24, paneHeight * 0.5),
          drawing.color,
          isHovered && deps.hoveredDrawingHandle === "move",
          deps.handleBackgroundColor,
        );
      }
      context.restore();
      continue;
    }

    if (shape === "rectangle") {
      const left = Math.min(startX, endX);
      const top = Math.min(startY, endY);
      const width = Math.max(2, Math.abs(endX - startX));
      const height = Math.max(2, Math.abs(endY - startY));
      context.fillStyle = drawing.fillColor ?? withAlphaColor(drawing.color, 0.14);
      context.fillRect(left, top, width, height);
      context.strokeStyle = drawing.color;
      context.lineWidth = drawing.lineWidth;
      context.setLineDash(dash);
      context.strokeRect(left, top, width, height);
      context.setLineDash([]);
      if (isSelected) {
        context.strokeStyle = deps.selectionColor;
        context.lineWidth = drawing.lineWidth + 4;
        context.strokeRect(left, top, width, height);
        drawAnchorHandle(context, startX, startY, drawing.color, isHovered && deps.hoveredDrawingHandle === "start", deps.handleBackgroundColor);
        drawAnchorHandle(context, endX, endY, drawing.color, isHovered && deps.hoveredDrawingHandle === "end", deps.handleBackgroundColor);
      }
      context.restore();
      continue;
    }

    if (shape === "fib-retracement") {
      const levels = drawing.fibLevels && drawing.fibLevels.length >= 2 ? drawing.fibLevels : DEFAULT_FIB_LEVELS;
      const left = Math.min(startX, endX);
      const right = Math.max(startX, endX);
      const spanX = Math.max(48, right - left);
      const priceDiff = drawing.endPrice - drawing.startPrice;

      // Diagonal dashed anchor guide
      context.strokeStyle = withAlphaColor(drawing.color, 0.45);
      context.lineWidth = 1;
      context.setLineDash([4, 4]);
      context.beginPath();
      context.moveTo(startX, startY);
      context.lineTo(endX, endY);
      context.stroke();
      context.setLineDash([]);

      context.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      context.textBaseline = "bottom";

      let prevY: number | null = null;
      for (let i = 0; i < levels.length; i += 1) {
        const level = levels[i]!;
        const levelPrice = drawing.endPrice - priceDiff * level;
        const y = toCoordinate(deps.priceScale.priceToCoordinate(levelPrice));
        const isGolden = Math.abs(level - 0.618) < 0.002 || Math.abs(level - 0.5) < 0.002;
        if (prevY !== null) {
          const bandTop = Math.min(prevY, y);
          const bandHeight = Math.abs(y - prevY);
          context.fillStyle = withAlphaColor(drawing.color, i % 2 === 0 ? 0.06 : 0.11);
          context.fillRect(left, bandTop, spanX, bandHeight);
        }
        prevY = y;

        const snappedY = Math.round(y) + 0.5;
        context.strokeStyle = isGolden ? "#f59e0b" : drawing.color;
        context.lineWidth = isGolden ? Math.max(1.5, drawing.lineWidth) : 1;
        context.setLineDash(level === 0 || level === 1 ? [] : [3, 3]);
        context.beginPath();
        context.moveTo(left, snappedY);
        context.lineTo(left + spanX, snappedY);
        context.stroke();
        context.setLineDash([]);

        const priceText = formatPriceAxisLabel(levelPrice, deps.priceFormatter ?? null);
        context.fillStyle = isGolden ? "#f59e0b" : drawing.color;
        context.fillText(`${level.toFixed(3).replace(/\.?0+$/, "")} (${priceText})`, left + 4, snappedY - 2);
      }

      if (isSelected) {
        drawAnchorHandle(context, startX, startY, drawing.color, isHovered && deps.hoveredDrawingHandle === "start", deps.handleBackgroundColor);
        drawAnchorHandle(context, endX, endY, drawing.color, isHovered && deps.hoveredDrawingHandle === "end", deps.handleBackgroundColor);
      }
      context.restore();
      continue;
    }

    if (shape === "parallel-channel") {
      const defaultOffset = Math.max(1, Math.abs(drawing.endPrice - drawing.startPrice) * 0.45);
      const offsetPrice = drawing.channelOffsetPrice ?? defaultOffset;
      const startY2 = toCoordinate(deps.priceScale.priceToCoordinate(drawing.startPrice + offsetPrice));
      const endY2 = toCoordinate(deps.priceScale.priceToCoordinate(drawing.endPrice + offsetPrice));
      const midStartY = (startY + startY2) * 0.5;
      const midEndY = (endY + endY2) * 0.5;
      const auxX = (startX + endX) * 0.5;
      const auxY = (startY2 + endY2) * 0.5;

      // Shaded channel fill
      context.fillStyle = drawing.fillColor ?? withAlphaColor(drawing.color, 0.13);
      context.beginPath();
      context.moveTo(startX, startY);
      context.lineTo(endX, endY);
      context.lineTo(endX, endY2);
      context.lineTo(startX, startY2);
      context.closePath();
      context.fill();

      // Primary and parallel rails
      context.strokeStyle = drawing.color;
      context.lineWidth = drawing.lineWidth;
      context.setLineDash(dash);
      context.beginPath();
      context.moveTo(startX, startY);
      context.lineTo(endX, endY);
      context.moveTo(startX, startY2);
      context.lineTo(endX, endY2);
      context.stroke();

      // Dashed midline
      context.lineWidth = 1;
      context.setLineDash([4, 4]);
      context.beginPath();
      context.moveTo(startX, midStartY);
      context.lineTo(endX, midEndY);
      context.stroke();
      context.setLineDash([]);

      if (isSelected) {
        context.strokeStyle = deps.selectionColor;
        context.lineWidth = drawing.lineWidth + 5;
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(endX, endY);
        context.stroke();
        drawAnchorHandle(context, startX, startY, drawing.color, isHovered && deps.hoveredDrawingHandle === "start", deps.handleBackgroundColor);
        drawAnchorHandle(context, endX, endY, drawing.color, isHovered && deps.hoveredDrawingHandle === "end", deps.handleBackgroundColor);
        drawAnchorHandle(context, auxX, auxY, drawing.color, isHovered && deps.hoveredDrawingHandle === "aux", deps.handleBackgroundColor);
      }
      context.restore();
      continue;
    }

    if (shape === "long-position" || shape === "short-position") {
      const isLong = shape === "long-position";
      const entryPrice = drawing.startPrice;
      const fallbackStep = Math.max(1, Math.abs(entryPrice) * 0.012);
      const targetPrice = drawing.targetPrice ?? (isLong ? entryPrice + fallbackStep * 2 : entryPrice - fallbackStep * 2);
      const stopPrice = drawing.stopPrice ?? (isLong ? entryPrice - fallbackStep : entryPrice + fallbackStep);

      const left = Math.min(startX, endX);
      const width = Math.max(64, Math.abs(endX - startX));
      const right = left + width;
      const entryY = toCoordinate(deps.priceScale.priceToCoordinate(entryPrice));
      const targetY = toCoordinate(deps.priceScale.priceToCoordinate(targetPrice));
      const stopY = toCoordinate(deps.priceScale.priceToCoordinate(stopPrice));

      // Profit zone
      const profitTop = Math.min(entryY, targetY);
      const profitH = Math.max(2, Math.abs(targetY - entryY));
      context.fillStyle = withAlphaColor(positiveColor, 0.2);
      context.fillRect(left, profitTop, width, profitH);
      context.strokeStyle = positiveColor;
      context.lineWidth = 1;
      context.strokeRect(left, profitTop, width, profitH);

      // Risk zone
      const riskTop = Math.min(entryY, stopY);
      const riskH = Math.max(2, Math.abs(stopY - entryY));
      context.fillStyle = withAlphaColor(negativeColor, 0.2);
      context.fillRect(left, riskTop, width, riskH);
      context.strokeStyle = negativeColor;
      context.lineWidth = 1;
      context.strokeRect(left, riskTop, width, riskH);

      // Entry line
      context.strokeStyle = drawing.color;
      context.lineWidth = Math.max(1.5, drawing.lineWidth);
      context.beginPath();
      context.moveTo(left, entryY);
      context.lineTo(right, entryY);
      context.stroke();

      // Risk/Reward badge
      const reward = Math.abs(targetPrice - entryPrice);
      const risk = Math.abs(entryPrice - stopPrice);
      const rr = risk > 1e-9 ? (reward / risk).toFixed(2) : "--";
      const targetPct = entryPrice > 0 ? ((reward / entryPrice) * 100).toFixed(2) : "0.00";
      const riskPct = entryPrice > 0 ? ((risk / entryPrice) * 100).toFixed(2) : "0.00";

      context.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      context.textBaseline = "middle";
      const fmt = (v: number) => formatPriceAxisLabel(v, deps.priceFormatter ?? null);
      context.fillStyle = positiveColor;
      context.fillText(
        `止盈 ${fmt(targetPrice)} (+${targetPct}%)`,
        left + 6,
        profitTop + Math.min(10, profitH * 0.5),
      );
      context.fillStyle = negativeColor;
      context.fillText(
        `止损 ${fmt(stopPrice)} (-${riskPct}%)`,
        left + 6,
        riskTop + Math.max(riskH - 10, riskH * 0.5),
      );

      const rrText = `${isLong ? "多头" : "空头"} R:R ${rr}`;
      const rrWidth = context.measureText(rrText).width + 10;
      context.fillStyle = deps.handleBackgroundColor;
      context.strokeStyle = drawing.color;
      context.fillRect(left + width * 0.5 - rrWidth * 0.5, entryY - 9, rrWidth, 18);
      context.strokeRect(left + width * 0.5 - rrWidth * 0.5, entryY - 9, rrWidth, 18);
      context.fillStyle = drawing.color;
      context.fillText(rrText, left + width * 0.5 - rrWidth * 0.5 + 5, entryY);

      if (isSelected) {
        drawAnchorHandle(context, left, entryY, drawing.color, isHovered && deps.hoveredDrawingHandle === "start", deps.handleBackgroundColor);
        drawAnchorHandle(context, right, targetY, positiveColor, isHovered && deps.hoveredDrawingHandle === "end", deps.handleBackgroundColor);
        drawAnchorHandle(context, right, stopY, negativeColor, isHovered && deps.hoveredDrawingHandle === "aux", deps.handleBackgroundColor);
      }
      context.restore();
      continue;
    }

    if (shape === "text-annotation") {
      const label = (drawing.text ?? "").trim() || "标注";
      context.font = '11px -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif';
      context.textBaseline = "middle";
      const textWidth = context.measureText(label).width;
      const boxW = Math.max(36, Math.ceil(textWidth + 14));
      const boxH = 22;
      const boxX = startX;
      const boxY = startY - boxH * 0.5;
      context.fillStyle = drawing.fillColor ?? deps.handleBackgroundColor;
      context.strokeStyle = isSelected ? deps.selectionColor : drawing.color;
      context.lineWidth = isSelected ? 2 : 1;
      context.fillRect(boxX, boxY, boxW, boxH);
      context.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
      context.fillStyle = drawing.color;
      context.fillText(label, boxX + 7, startY);
      if (isSelected) {
        drawAnchorHandle(context, startX, startY, drawing.color, isHovered && deps.hoveredDrawingHandle === "move", deps.handleBackgroundColor);
      }
      context.restore();
      continue;
    }

    // Standard trend-line, ray, or extended-line
    const projected =
      shape === "ray"
        ? projectRayOrExtended(startX, startY, endX, endY, paneWidth, false, true)
        : shape === "extended-line"
          ? projectRayOrExtended(startX, startY, endX, endY, paneWidth, true, true)
          : { ax: startX, ay: startY, bx: endX, by: endY };

    context.strokeStyle = drawing.color;
    context.lineWidth = drawing.lineWidth;
    if (dash.length > 0) {
      context.setLineDash(dash);
    }
    context.beginPath();
    context.moveTo(projected.ax, projected.ay);
    context.lineTo(projected.bx, projected.by);
    context.stroke();
    if (dash.length > 0) {
      context.setLineDash([]);
    }
    if (isSelected) {
      context.strokeStyle = deps.selectionColor;
      context.lineWidth = drawing.lineWidth + 6;
      context.beginPath();
      context.moveTo(projected.ax, projected.ay);
      context.lineTo(projected.bx, projected.by);
      context.stroke();
      context.fillStyle = drawing.color;
      context.beginPath();
      context.arc(startX, startY, 3.5, 0, Math.PI * 2);
      context.arc(endX, endY, 3.5, 0, Math.PI * 2);
      context.fill();
      if (isHovered && deps.hoveredDrawingHandle !== null) {
        const hoveredX = deps.hoveredDrawingHandle === "start" ? startX : endX;
        const hoveredY = deps.hoveredDrawingHandle === "start" ? startY : endY;
        context.fillStyle = deps.handleBackgroundColor;
        context.strokeStyle = drawing.color;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(hoveredX, hoveredY, 6, 0, Math.PI * 2);
        context.fill();
        context.stroke();
      }
    }
    context.restore();
  }
}

export function drawDrawingSnapGuide(
  context: CanvasRenderingContext2D,
  paneWidth: number,
  paneHeight: number,
  guide: DrawingSnapGuideState | null,
  deps: {
    priceScale: PriceScale;
    resolveDrawingTimeCoordinate(time: number): number;
  },
): void {
  if (guide === null) {
    return;
  }

  context.save();
  context.strokeStyle = guide.color;
  context.lineWidth = 1;
  context.setLineDash([6, 4]);
  if (guide.price !== null) {
    const y = deps.priceScale.priceToCoordinate(guide.price);
    if (y !== null) {
      context.beginPath();
      context.moveTo(0, Math.round(y) + 0.5);
      context.lineTo(paneWidth, Math.round(y) + 0.5);
      context.stroke();
    }
  }
  if (guide.time !== null) {
    const x = deps.resolveDrawingTimeCoordinate(guide.time);
    context.beginPath();
    context.moveTo(Math.round(x) + 0.5, 0);
    context.lineTo(Math.round(x) + 0.5, paneHeight);
    context.stroke();
  }
  context.restore();
}

function toCoordinate(value: Coordinate | null): Coordinate {
  return (value ?? 0) as Coordinate;
}
