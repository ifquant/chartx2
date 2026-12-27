import type { PaneFrame, PlotRow } from "../model";
import type { PhaseOneReadoutSeriesDetail } from "./chart-api-types";
import { resolveLocalPanePoint } from "./chart-layout-geometry";
import { buildPaneLegendEntries } from "./chart-pane-legend";

type PanePoint = {
  x: number;
  y: number;
};

type RowSet = readonly PlotRow<number>[];

export function renderPaneChrome<
  PrimarySource,
  PaneSeries,
>(params: {
  pane: PaneFrame;
  activePane: PaneFrame | null;
  crosshair: PanePoint | null;
  primarySources: readonly PrimarySource[];
  primaryRowSets: ReadonlyMap<string, RowSet>;
  secondaryRows: ReadonlyMap<string, RowSet>;
  getSecondarySeriesForPane(paneId: string): readonly PaneSeries[];
  buildReadoutSeriesForPrimary(
    primarySources: readonly PrimarySource[],
    rowSets: ReadonlyMap<string, RowSet>,
    crosshair: PanePoint | null,
  ): readonly PhaseOneReadoutSeriesDetail[];
  buildReadoutSeriesForPane(
    paneSeries: readonly PaneSeries[],
    rowSets: ReadonlyMap<string, RowSet>,
    crosshair: PanePoint | null,
  ): readonly PhaseOneReadoutSeriesDetail[];
  drawLegend(entries: readonly PhaseOneReadoutSeriesDetail[]): void;
  drawCrosshair(crosshair: PanePoint | null): void;
  drawFrameBorder(): void;
}): void {
  const legendEntries = buildPaneLegendEntries({
    pane: params.pane,
    activePane: params.activePane,
    crosshair: params.crosshair,
    primarySources: params.primarySources,
    primaryRowSets: params.primaryRowSets,
    secondaryRows: params.secondaryRows,
    getSecondarySeriesForPane: params.getSecondarySeriesForPane,
    buildReadoutSeriesForPrimary: params.buildReadoutSeriesForPrimary,
    buildReadoutSeriesForPane: params.buildReadoutSeriesForPane,
  });
  params.drawLegend(legendEntries);
  params.drawCrosshair(
    resolveLocalPanePoint(
      params.activePane?.id === params.pane.id ? params.activePane : null,
      params.crosshair,
    ),
  );
  params.drawFrameBorder();
}

export function drawPaneCrosshair(
  context: CanvasRenderingContext2D,
  paneWidth: number,
  paneHeight: number,
  crosshair: PanePoint | null,
  options: { lineColor: string; pointColor: string },
): void {
  if (crosshair === null) {
    return;
  }

  context.save();
  context.strokeStyle = options.lineColor;
  context.lineWidth = 1;
  context.setLineDash([4, 4]);

  context.beginPath();
  context.moveTo(Math.round(crosshair.x) + 0.5, 0);
  context.lineTo(Math.round(crosshair.x) + 0.5, paneHeight);
  context.stroke();

  context.beginPath();
  context.moveTo(0, Math.round(crosshair.y) + 0.5);
  context.lineTo(paneWidth, Math.round(crosshair.y) + 0.5);
  context.stroke();

  context.setLineDash([]);
  context.fillStyle = options.pointColor;
  context.beginPath();
  context.arc(crosshair.x, crosshair.y, 2.5, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

export function drawPaneVerticalCrosshair(
  context: CanvasRenderingContext2D,
  paneHeight: number,
  x: number,
  options: { lineColor: string },
): void {
  if (!Number.isFinite(x) || paneHeight <= 0) {
    return;
  }
  context.save();
  context.strokeStyle = options.lineColor;
  context.lineWidth = 1;
  context.setLineDash([4, 4]);
  context.beginPath();
  context.moveTo(Math.round(x) + 0.5, 0);
  context.lineTo(Math.round(x) + 0.5, paneHeight);
  context.stroke();
  context.restore();
}

function truncateLegendText(
  context: CanvasRenderingContext2D,
  text: string,
  maxTextWidth: number,
): string {
  if (context.measureText(text).width <= maxTextWidth) {
    return text;
  }
  const ellipsis = "…";
  if (context.measureText(ellipsis).width > maxTextWidth) {
    return "";
  }
  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (context.measureText(`${text.slice(0, mid)}${ellipsis}`).width <= maxTextWidth) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return low > 0 ? `${text.slice(0, low)}${ellipsis}` : "";
}

export function drawPaneLegend(
  context: CanvasRenderingContext2D,
  entries: readonly PhaseOneReadoutSeriesDetail[],
  options: { background: string; border: string; text: string; font: string; maxWidth?: number },
): void {
  if (entries.length === 0) {
    return;
  }

  context.save();
  context.font = options.font;
  context.textBaseline = "top";

  const startX = 8;
  const maxX =
    options.maxWidth !== undefined && Number.isFinite(options.maxWidth)
      ? Math.max(startX, options.maxWidth)
      : Number.POSITIVE_INFINITY;
  const dotRadius = 2.5;
  const dotGap = 9;
  const itemGap = 12;

  let x = startX;
  for (const entry of entries) {
    const remaining = maxX - x;
    if (remaining < 24) {
      break;
    }
    const rawText = `${entry.label} ${entry.formattedValue}`;
    const availableTextWidth = remaining - dotGap;
    const displayText = Number.isFinite(availableTextWidth)
      ? truncateLegendText(context, rawText, availableTextWidth)
      : rawText;
    if (displayText === "") {
      break;
    }
    const textWidth = context.measureText(displayText).width;

    // Weightless borderless TradingView-style inline legend (zero heavy box chrome).
    context.fillStyle = entry.color;
    context.beginPath();
    context.arc(x + dotRadius, 12, dotRadius, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = options.text;
    context.fillText(displayText, x + dotGap, 7);
    x += dotGap + textWidth + itemGap;
    if (displayText !== rawText) {
      break;
    }
  }

  context.restore();
}
