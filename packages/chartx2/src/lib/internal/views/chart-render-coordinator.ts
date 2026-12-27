import {
  createTimeBasedChartBarSequence,
  type ChartBarSequence,
  type Coordinate,
  type PaneFrame,
  type PaneModelState,
  type PlotRow,
  type PriceScale,
  type TimeScale,
} from "../model";
import { drawMainSeriesRenderer } from "../renderers";
import { buildRawReadout as buildRawReadoutUseCase } from "./chart-readout";
import {
  formatReadoutDetail as formatReadoutDetailUseCase,
  formatSeriesReadoutValue as formatSeriesReadoutValueForStateUseCase,
} from "./chart-readout-format";
import { formatPriceAxisLabel, formatTimeAxisLabel, formatVolumeAxisLabel } from "./chart-axis-format";
import {
  buildMagnetAxisTag,
  buildMagnetTimeAxisTag,
  drawLastPriceAxisTag,
  drawLastPriceLine,
  drawPriceAxis,
  drawPriceAxisActiveTag,
  drawSessionBreaks,
  drawTimeAxis,
  drawTimeAxisActiveTag,
  formatBarCountdown,
  resolveLastPriceAxisTagY,
} from "./chart-axis-tags";
import {
  renderPrimaryPaneContent as renderPrimaryPaneContentUseCase,
  renderSecondaryPaneContent as renderSecondaryPaneContentUseCase,
} from "./chart-pane-render";
import { renderPriceAxes as renderPriceAxesUseCase, renderTimeAxis as renderTimeAxisUseCase } from "./chart-axis-render";
import { finishChartRender as finishChartRenderUseCase } from "./chart-render-tail";
import {
  prepareCanvasRenderSurface as prepareCanvasRenderSurfaceUseCase,
  renderEmptyPlotFrame as renderEmptyPlotFrameUseCase,
} from "./chart-render-surface";
import {
  applyPrimaryPaneScale as applyPrimaryPaneScaleUseCase,
  applySecondaryPaneScale as applySecondaryPaneScaleUseCase,
} from "./chart-pane-scale";
import {
  buildPrimaryPaneDecorations as buildPrimaryPaneDecorationsUseCase,
  buildSecondaryPaneDecorations as buildSecondaryPaneDecorationsUseCase,
} from "./chart-pane-decorations";
import {
  drawPriceLines,
  drawPrimaryBandFills,
  drawPrimaryBgBands,
  drawPrimaryFootprintBars,
  drawPrimaryVolumeProfile,
  drawSecondaryReferenceBands,
  drawSeriesMarkers,
  drawTradeConnectors,
  drawTradeLocationOverlay,
} from "./chart-pane-decoration-render";
import { drawDrawingSnapGuide, drawPaneDrawings } from "./chart-pane-drawing-render";
import { resolveDrawingTimeCoordinate } from "./chart-drawing-geometry";
import {
  buildChartRenderState as buildChartRenderStateUseCase,
  sliceRowsByIndexRange,
} from "./chart-render-state";
import {
  drawPaneVerticalCrosshair,
  renderPaneChrome as renderPaneChromeUseCase,
} from "./chart-pane-chrome";
import { buildPaneLegendEntries } from "./chart-pane-legend";
import { resolveLocalPanePoint } from "./chart-layout-geometry";
import { createChartPaneLayoutOwner } from "./chart-pane-layout-owner";
import {
  buildReadoutSeriesForPane as buildReadoutSeriesForPaneUseCase,
  buildReadoutSeriesForPrimary as buildReadoutSeriesForPrimaryUseCase,
} from "./chart-readout-series";
import type {
  PhaseOneBandFill,
  PhaseOneBarColor,
  PhaseOneBgBand,
  PhaseOneFootprintBar,
  PhaseOnePaneReferenceBand,
  PhaseOneReadoutBody,
  PhaseOneReadoutDetail,
  PhaseOneReadoutSeriesDetail,
  PhaseOneSeriesMarkerGeometry,
  PhaseOneTradeConnector,
  PhaseOneVolumeProfile,
} from "./chart-api-types";
import { isChartxLightSurface, type ChartxVisualTheme } from "../../visual-theme";

const DEFAULT_RSI_REFERENCE_BANDS: readonly PhaseOnePaneReferenceBand[] = Object.freeze([
  Object.freeze({ upper: 70, lower: 30, midline: 50 }),
]);

const RSI_LABEL_PATTERN = /\brsi\b|rsi\s*\(|^rsi\d/i;

function resolveEffectivePaneReferenceBands(
  paneIndex: number,
  paneSeries: readonly SeriesSourceLike[],
  displayOptions: ChartDisplayOptionsLike | undefined,
): readonly PhaseOnePaneReferenceBand[] {
  const configured = displayOptions?.paneReferenceBands?.[paneIndex];
  if (configured !== undefined) {
    return configured;
  }
  const hasRsiSeries = paneSeries.some(
    (source) => RSI_LABEL_PATTERN.test(source.label) || RSI_LABEL_PATTERN.test(source.id),
  );
  return hasRsiSeries ? DEFAULT_RSI_REFERENCE_BANDS : [];
}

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
} | null;

type RowSet = readonly PlotRow<number>[];

type HistogramVisual = {
  color?: string;
  isUp: boolean;
};

type SeriesMarkerLike = {
  markerId: string;
  time: number;
  position?: string;
  shape?: string;
  color?: string;
  text?: string;
};

type DrawingLike = {
  id: string;
  paneId: string;
  kind: "horizontal-line" | "trend-line";
  price?: number | null;
};

type DrawingSnapGuideLike = {
  paneId: string;
  price: number | null;
  time: number | null;
};

type TradeLocationStateLike = unknown;

type ContextBar = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

type BarSequenceLike = ChartBarSequence<number> & {
  axisBars: readonly {
    time: number;
    index: number;
    value: readonly number[];
  }[];
};

type ChartContextSnapshot = {
  mainSourceId: string | null;
  barSequence: BarSequenceLike;
};

type SeriesSourceLike = {
  id: string;
  label: string;
  paneId: string;
  role: "main-series" | "study";
  kind: string;
  renderer?: string;
  options: Record<string, unknown>;
  inputData: readonly ContextBar[];
  visuals: Map<number, HistogramVisual>;
  markers: readonly SeriesMarkerLike[];
  data: unknown;
  store: {
    setData(data: unknown): RowSet;
  };
  priceScale: PriceScale;
};

type MainSeriesSourceLike = SeriesSourceLike & {
  chartType: string;
};

type ChartLayoutOptions = {
  backgroundColor: string;
  paneBackgroundColor: string;
  gridColor: string;
  frameColor: string;
  paneGap: number;
  axisTextColor: string;
  axisLabelBackground: string;
  axisLabelBorder: string;
  axisActiveBackground: string;
  axisActiveText: string;
  priceAxisPosition: "left" | "right";
};

type ChartCrosshairOptions = {
  lineColor: string;
  pointColor: string;
};

type ChartDrawingOptions = {
  magnetLabelVisible: boolean;
  timeMagnetLabelVisible: boolean;
};

type ChartDisplayOptionsLike = {
  showSessionBreaks: boolean;
  showLastPriceLine: boolean;
  showCountdown: boolean;
  timeframeSeconds: number | null;
  sessionBreakColor: string;
  countdownText: string | null;
  syncedCrosshairTime?: number | null;
  bandFills?: readonly PhaseOneBandFill[];
  bgBands?: readonly PhaseOneBgBand[];
  barColors?: readonly PhaseOneBarColor[];
  tradeConnectors?: readonly PhaseOneTradeConnector[];
  volumeProfile?: PhaseOneVolumeProfile | null;
  footprintBars?: readonly PhaseOneFootprintBar[];
  paneReferenceBands?: Readonly<Record<number, readonly PhaseOnePaneReferenceBand[]>>;
};

type RendererRuntime = {
  lineRenderer: unknown;
  areaRenderer: unknown;
  baselineRenderer: unknown;
  barRenderer: unknown;
  candlesRenderer: unknown;
  pointFigureRenderer: unknown;
  histogramRenderer: unknown;
  kagiRenderer: unknown;
};

function toCoordinate(value: Coordinate | null): Coordinate {
  return (value ?? 0) as Coordinate;
}

function rendererForSeriesKind(kind: string): string {
  switch (kind) {
    case "line":
      return "line";
    case "area":
      return "area";
    case "baseline":
      return "area";
    case "bar":
      return "bars";
    case "candlestick":
      return "candles";
    case "histogram":
    case "volume":
      return "columns";
    default:
      return "line";
  }
}

export function createChartRenderCoordinator(deps: {
  getVisualTheme(): ChartxVisualTheme;
  dpr(): number;
  getLayout(canvas: HTMLCanvasElement): Layout;
  getChartOptions(): ChartLayoutOptions;
  getCrosshairOptions(): ChartCrosshairOptions;
  getDrawingOptions(): ChartDrawingOptions;
  getDisplayOptions?: () => ChartDisplayOptionsLike;
  getCrosshair(): PanePoint;
  getSelectedDrawingId(): string | null;
  getHoveredDrawingId(): string | null;
  getHoveredDrawingHandle(): "start" | "end" | "aux" | "move" | null;
  getDrawingSnapGuide(): DrawingSnapGuideLike | null;
  getManualBarSpacing(): number | null;
  getRightOffset(): number;
  getPrimaryScaleSeriesOnly(): boolean;
  getPaneSpecs(): readonly PaneModelState[];
  getMainSource(): MainSeriesSourceLike | null;
  createMainBarSequenceFromSource(source: unknown): ChartBarSequence<number>;
  getContextSnapshot(): ChartContextSnapshot;
  getPrimaryStudies(): readonly SeriesSourceLike[];
  buildPrimaryPaneSeries(mainSource: unknown | null): readonly SeriesSourceLike[];
  getStudySources(): readonly SeriesSourceLike[];
  getSecondarySeriesForPane(paneId: string): readonly SeriesSourceLike[];
  getDrawingsByPane(paneId: string): readonly DrawingLike[];
  getPaneIndex(paneId: string): number;
  getSecondaryScale(paneId: string): PriceScale | undefined;
  getPrimaryPriceScale(): PriceScale;
  getPrimaryPriceRangeOverride(): { toRaw(): { minValue: number; maxValue: number } } | null;
  getActiveTradeLocationState(): TradeLocationStateLike | null;
  getTimeScale(): TimeScale;
  getTimeAxisFormatter(): ((time: number) => string) | null;
  getPriceAxisFormatter(): ((price: number) => string) | null;
  getRendererRuntime(): RendererRuntime;
  drawGrid(
    context: CanvasRenderingContext2D,
    params: { width: number; height: number; columns: number; rows: number; lineColor: string },
  ): void;
  drawPaneLegend(
    context: CanvasRenderingContext2D,
    entries: readonly PhaseOneReadoutSeriesDetail[],
    options: { background: string; border: string; text: string; font: string; maxWidth?: number },
  ): void;
  drawCrosshair(
    context: CanvasRenderingContext2D,
    paneWidth: number,
    paneHeight: number,
    crosshair: PanePoint,
    options: ChartCrosshairOptions,
  ): void;
  emitReadout(canvas: HTMLCanvasElement, detail: PhaseOneReadoutDetail): void;
  emitCrosshairMove(readout: PhaseOneReadoutDetail): void;
  backgroundColor(): string;
  resolveBarSpacing(currentSpacing: number | null, paneWidth: number, pointCount: number): number;
  publishMarkerGeometry(markers: readonly PhaseOneSeriesMarkerGeometry[]): void;
}): {
  renderSeriesSource(
    context: CanvasRenderingContext2D,
    state: SeriesSourceLike,
    rows: RowSet,
    paneHeight: number,
    barWidth: number,
    priceScale: PriceScale,
    rangeMin: number | null,
  ): void;
  buildReadoutSeriesForPrimary(
    primarySources: readonly SeriesSourceLike[],
    rowSets: ReadonlyMap<string, RowSet>,
    crosshair: PanePoint,
  ): readonly PhaseOneReadoutSeriesDetail[];
  buildReadoutSeriesForPane(
    paneSeries: readonly SeriesSourceLike[],
    rowSets: ReadonlyMap<string, RowSet>,
    crosshair: PanePoint,
  ): readonly PhaseOneReadoutSeriesDetail[];
  buildMainBarSequence(source: MainSeriesSourceLike | null): ChartBarSequence<number>;
  buildRawReadout(point: PanePoint, layout: Layout): PhaseOneReadoutBody;
  buildReadout(point: PanePoint, layout: Layout): PhaseOneReadoutDetail;
  formatSeriesReadoutValueForState(state: SeriesSourceLike, value: number | null): string;
  render(canvas: HTMLCanvasElement, layer?: "full" | "overlay"): void;
} {
  const paneLayoutOwner = createChartPaneLayoutOwner({
    listPanes: () => deps.getPaneSpecs(),
    paneGap: deps.getChartOptions().paneGap,
  });

  type BaseRenderSnapshot = {
    canvas: HTMLCanvasElement;
    layoutWidth: number;
    layoutHeight: number;
    dpr: number;
    layout: Layout;
    paneWidth: number;
    plotHeight: number;
    pointCount: number;
    primaryRows: RowSet;
    primaryTimeAxisRows: RowSet;
    primarySources: readonly SeriesSourceLike[];
    primaryRowSets: ReadonlyMap<string, RowSet>;
    secondaryRows: ReadonlyMap<string, RowSet>;
    paneFrames: readonly PaneFrame[];
    timeAxisRows: RowSet;
  };

  let offscreenCanvas: HTMLCanvasElement | null = null;
  let baseSnapshot: BaseRenderSnapshot | null = null;

  const canUseOffscreenBase = (canvas: HTMLCanvasElement): boolean =>
    typeof document !== "undefined"
    && typeof HTMLCanvasElement !== "undefined"
    && canvas instanceof HTMLCanvasElement
    && typeof document.createElement === "function";

  const ensureOffscreenBase = (
    widthPx: number,
    heightPx: number,
  ): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } | null => {
    if (offscreenCanvas === null) {
      offscreenCanvas = document.createElement("canvas");
    }
    if (offscreenCanvas.width !== widthPx) {
      offscreenCanvas.width = widthPx;
    }
    if (offscreenCanvas.height !== heightPx) {
      offscreenCanvas.height = heightPx;
    }
    const offCtx = offscreenCanvas.getContext("2d");
    if (offCtx === null) {
      return null;
    }
    return { canvas: offscreenCanvas, context: offCtx };
  };

  const syncVisibleCanvasBacking = (
    canvas: HTMLCanvasElement,
    layout: Layout,
    dpr: number,
  ): void => {
    const targetWidth = Math.round(layout.width * dpr);
    const targetHeight = Math.round(layout.height * dpr);
    const targetStyleWidth = `${layout.width}px`;
    const targetStyleHeight = `${layout.height}px`;
    if (canvas.width !== targetWidth) {
      canvas.width = targetWidth;
    }
    if (canvas.height !== targetHeight) {
      canvas.height = targetHeight;
    }
    if (canvas.style.width !== targetStyleWidth) {
      canvas.style.width = targetStyleWidth;
    }
    if (canvas.style.height !== targetStyleHeight) {
      canvas.style.height = targetStyleHeight;
    }
  };

  const renderOverlayPass = (
    canvas: HTMLCanvasElement,
    context: CanvasRenderingContext2D,
    dpr: number,
    snapshot: BaseRenderSnapshot,
    crosshair: PanePoint,
  ): void => {
    if (offscreenCanvas === null) {
      return;
    }
    const chartOptions = deps.getChartOptions();
    const visualTheme = deps.getVisualTheme();
    const numericFont = `${visualTheme.typography.fontSize} ${visualTheme.typography.numericFont}`;
    const axisOptions = { ...chartOptions, numericFont };
    const primaryPriceScale = deps.getPrimaryPriceScale();
    const timeScale = deps.getTimeScale();
    const activePane = paneLayoutOwner.resolveActivePane(crosshair, snapshot.plotHeight, snapshot.paneFrames);
    const displayOptions = deps.getDisplayOptions?.();
    const syncedTime =
      crosshair === null && displayOptions?.syncedCrosshairTime != null && snapshot.timeAxisRows.length > 0
        ? displayOptions.syncedCrosshairTime
        : null;
    const syncedX =
      syncedTime !== null
        ? resolveDrawingTimeCoordinate(syncedTime, snapshot.timeAxisRows as never, timeScale)
        : null;
    const validSyncedX =
      syncedX !== null && Number.isFinite(syncedX) && syncedX >= 0 && syncedX <= snapshot.paneWidth
        ? syncedX
        : null;

    syncVisibleCanvasBacking(canvas, snapshot.layout, dpr);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(offscreenCanvas, 0, 0);
    context.scale(dpr, dpr);

    for (const pane of snapshot.paneFrames) {
      context.save();
      context.translate(snapshot.layout.left, snapshot.layout.top + pane.top);
      const legendEntries = buildPaneLegendEntries({
        pane,
        activePane,
        crosshair,
        primarySources: snapshot.primarySources,
        primaryRowSets: snapshot.primaryRowSets,
        secondaryRows: snapshot.secondaryRows,
        getSecondarySeriesForPane: (paneId) => deps.getSecondarySeriesForPane(paneId),
        buildReadoutSeriesForPrimary: (nextPrimarySources, rowSets, nextCrosshair) =>
          owner.buildReadoutSeriesForPrimary(
            nextPrimarySources as readonly SeriesSourceLike[],
            rowSets as ReadonlyMap<string, RowSet>,
            nextCrosshair,
          ),
        buildReadoutSeriesForPane: (paneSeries, rowSets, nextCrosshair) =>
          owner.buildReadoutSeriesForPane(
            paneSeries as readonly SeriesSourceLike[],
            rowSets as ReadonlyMap<string, RowSet>,
            nextCrosshair,
          ),
      });
      deps.drawPaneLegend(context, legendEntries, {
        background: visualTheme.colors.paneLegendBackground,
        border: visualTheme.colors.paneLegendBorder,
        text: visualTheme.colors.paneLegendText,
        font: numericFont,
        maxWidth: Math.max(0, snapshot.paneWidth - 16),
      });
      const localCrosshair = resolveLocalPanePoint(
        activePane?.id === pane.id ? activePane : null,
        crosshair,
      );
      if (localCrosshair !== null) {
        deps.drawCrosshair(context, snapshot.paneWidth, pane.height, localCrosshair, deps.getCrosshairOptions());
      } else if (crosshair !== null) {
        drawPaneVerticalCrosshair(context, pane.height, crosshair.x, deps.getCrosshairOptions());
      } else if (validSyncedX !== null) {
        drawPaneVerticalCrosshair(context, pane.height, validSyncedX, deps.getCrosshairOptions());
      }
      context.restore();
    }

    const showLastPrice = displayOptions?.showLastPriceLine ?? true;
    if (showLastPrice && snapshot.primaryRows.length > 0) {
      const primaryPane = snapshot.paneFrames.find((pane) => pane.kind === "primary");
      const lastRow = snapshot.primaryRows[snapshot.primaryRows.length - 1];
      if (primaryPane !== undefined && lastRow !== undefined && lastRow.value.length > 0) {
        const lastOpen = lastRow.value[0] ?? lastRow.value[3] ?? 0;
        const lastClose = lastRow.value[3] ?? lastRow.value[0] ?? 0;
        const badgeColor = lastClose >= lastOpen ? visualTheme.colors.positive : visualTheme.colors.negative;
        const countdown = displayOptions?.showCountdown
          ? (displayOptions.countdownText ?? formatBarCountdown(lastRow.time, displayOptions.timeframeSeconds ?? null))
          : null;
        drawLastPriceAxisTag(
          context,
          snapshot.layout,
          primaryPane.top,
          primaryPane.height,
          primaryPriceScale,
          lastClose,
          badgeColor,
          visualTheme.colors.axisActiveText,
          axisOptions,
          deps.getPriceAxisFormatter(),
          countdown,
        );
      }
    }

    if (crosshair !== null && activePane !== null) {
      const localCrosshair = resolveLocalPanePoint(activePane, crosshair);
      if (localCrosshair !== null) {
        if (activePane.kind === "primary" && snapshot.primaryRows.length > 0) {
          drawPriceAxisActiveTag(
            context,
            snapshot.layout,
            activePane.top,
            activePane.height,
            primaryPriceScale,
            localCrosshair,
            axisOptions,
            "primary",
            deps.getPriceAxisFormatter(),
          );
        } else if (activePane.kind === "secondary") {
          const paneSeries = deps.getSecondarySeriesForPane(activePane.id);
          const firstState = paneSeries[0];
          const hasRows = paneSeries.some(
            (entry) => (snapshot.secondaryRows.get(entry.id)?.length ?? 0) > 0,
          );
          if (firstState !== undefined && hasRows) {
            drawPriceAxisActiveTag(
              context,
              snapshot.layout,
              activePane.top,
              activePane.height,
              firstState.priceScale,
              localCrosshair,
              axisOptions,
              firstState.kind === "volume" ? "volume" : "secondary",
              deps.getPriceAxisFormatter(),
            );
          }
        }
      }
      if (snapshot.timeAxisRows.length > 0) {
        drawTimeAxisActiveTag(
          context,
          snapshot.layout,
          snapshot.timeAxisRows as never,
          timeScale,
          crosshair,
          axisOptions,
          deps.getTimeAxisFormatter(),
        );
      }
    } else if (validSyncedX !== null && snapshot.timeAxisRows.length > 0) {
      drawTimeAxisActiveTag(
        context,
        snapshot.layout,
        snapshot.timeAxisRows as never,
        timeScale,
        { x: validSyncedX, y: 0 },
        axisOptions,
        deps.getTimeAxisFormatter(),
      );
    }

    const readout = owner.buildReadout(crosshair, snapshot.layout);
    deps.emitReadout(canvas, readout);
    deps.emitCrosshairMove(readout);
  };

  let activeVisibleRange: { from: number; to: number } | null = null;
  const owner = {
    renderSeriesSource(
      context: CanvasRenderingContext2D,
      state: SeriesSourceLike,
      rows: RowSet,
      paneHeight: number,
      barWidth: number,
      priceScale: PriceScale,
      rangeMin: number | null,
    ): void {
      if (rows.length === 0) {
        return;
      }

      const renderer = (state.role === "main-series" ? state.renderer : rendererForSeriesKind(state.kind)) as never;
      const culledRows = renderer !== "kagi" && activeVisibleRange !== null
        ? sliceRowsByIndexRange(rows, activeVisibleRange.from, activeVisibleRange.to, 2)
        : rows;
      if (culledRows.length === 0) {
        return;
      }
      const barColorsList = state.role === "main-series" ? deps.getDisplayOptions?.()?.barColors : undefined;
      let barColorByTime: Map<number, string> | null = null;
      if (barColorsList && barColorsList.length > 0) {
        barColorByTime = new Map<number, string>();
        for (let i = 0; i < barColorsList.length; i += 1) {
          const entry = barColorsList[i]!;
          barColorByTime.set(Math.floor(entry.time), entry.color);
        }
      }
      drawMainSeriesRenderer({
        context,
        renderer,
        rows: culledRows as never,
        paneHeight,
        barWidth,
        priceScale,
        rangeMin,
        timeToX: (index) => deps.getTimeScale().indexToCoordinate(index),
        priceToY: (value) => toCoordinate(priceScale.priceToCoordinate(value)),
        options: state.options,
        inputData: state.inputData,
        visuals: state.visuals as never,
        barColorByTime,
        runtime: deps.getRendererRuntime() as never,
      });
    },

    buildReadoutSeriesForPrimary(
      primarySources: readonly SeriesSourceLike[],
      rowSets: ReadonlyMap<string, RowSet>,
      crosshair: PanePoint,
    ): readonly PhaseOneReadoutSeriesDetail[] {
      return buildReadoutSeriesForPrimaryUseCase(primarySources as never, rowSets, crosshair, {
        timeScale: deps.getTimeScale(),
        formatValue: (state, value) =>
          owner.formatSeriesReadoutValueForState(state as unknown as SeriesSourceLike, value),
      });
    },

    buildReadoutSeriesForPane(
      paneSeries: readonly SeriesSourceLike[],
      rowSets: ReadonlyMap<string, RowSet>,
      crosshair: PanePoint,
    ): readonly PhaseOneReadoutSeriesDetail[] {
      return buildReadoutSeriesForPaneUseCase(paneSeries as never, rowSets, crosshair, {
        timeScale: deps.getTimeScale(),
        formatValue: (state, value) =>
          owner.formatSeriesReadoutValueForState(state as unknown as SeriesSourceLike, value),
      });
    },

    buildMainBarSequence(source: MainSeriesSourceLike | null): ChartBarSequence<number> {
      if (source === null) {
        return createTimeBasedChartBarSequence([]);
      }

      const context = deps.getContextSnapshot();
      if (context.mainSourceId === source.id) {
        return context.barSequence;
      }

      return deps.createMainBarSequenceFromSource(source);
    },

    buildRawReadout(point: PanePoint, layout: Layout): PhaseOneReadoutBody {
      const mainSource = deps.getMainSource();
      const mainSequence = owner.buildMainBarSequence(mainSource);
      return buildRawReadoutUseCase({
        point,
        paneFrames: paneLayoutOwner.paneFrames(layout.height - layout.top - layout.bottom),
        mainSourceId: mainSource?.id ?? null,
        primaryRows: mainSequence.bars,
        timeAxisRows: mainSequence.axisBars,
        primaryStudies: deps.getPrimaryStudies() as never,
        primarySources: deps.buildPrimaryPaneSeries(mainSource) as never,
        timeScale: deps.getTimeScale(),
        primaryPriceScale: deps.getPrimaryPriceScale(),
        getPaneIndex: (paneId) => deps.getPaneIndex(paneId),
        getSecondarySeriesForPane: (paneId) => deps.getSecondarySeriesForPane(paneId) as never,
        buildReadoutSeriesForPrimary: (primarySources, rowSets, crosshair) =>
          owner.buildReadoutSeriesForPrimary(
            primarySources as unknown as readonly SeriesSourceLike[],
            rowSets,
            crosshair,
          ),
        buildReadoutSeriesForPane: (paneSeries, rowSets, crosshair) =>
          owner.buildReadoutSeriesForPane(
            paneSeries as unknown as readonly SeriesSourceLike[],
            rowSets as ReadonlyMap<string, RowSet>,
            crosshair,
          ),
      });
    },

    buildReadout(point: PanePoint, layout: Layout): PhaseOneReadoutDetail {
      return formatReadoutDetailUseCase(owner.buildRawReadout(point, layout), {
        formatTime: (value) => formatTimeAxisLabel(value, deps.getTimeAxisFormatter()),
        formatPrice: (value) => formatPriceAxisLabel(value, deps.getPriceAxisFormatter()),
      });
    },

    formatSeriesReadoutValueForState(state: SeriesSourceLike, value: number | null): string {
      return formatSeriesReadoutValueForStateUseCase(state as never, value, {
        formatPrice: (nextValue) => formatPriceAxisLabel(nextValue, deps.getPriceAxisFormatter()),
        formatVolume: (nextValue) => formatVolumeAxisLabel(nextValue),
      });
    },

    render(canvas: HTMLCanvasElement, layer: "full" | "overlay" = "full"): void {
      const markerGeometry: PhaseOneSeriesMarkerGeometry[] = [];
      const dpr = deps.dpr();
      const layout = deps.getLayout(canvas);
      const context = canvas.getContext("2d");
      if (context === null) {
        throw new Error("Canvas 2D context is unavailable");
      }

      const crosshair = deps.getCrosshair();

      if (
        layer === "overlay"
        && offscreenCanvas !== null
        && baseSnapshot !== null
        && baseSnapshot.canvas === canvas
        && baseSnapshot.layoutWidth === layout.width
        && baseSnapshot.layoutHeight === layout.height
        && baseSnapshot.dpr === dpr
      ) {
        if (baseSnapshot.pointCount === 0) {
          return;
        }
        renderOverlayPass(canvas, context, dpr, baseSnapshot, crosshair);
        return;
      }

      const chartOptions = deps.getChartOptions();
      const visualTheme = deps.getVisualTheme();
      const numericFont = `${visualTheme.typography.fontSize} ${visualTheme.typography.numericFont}`;
      const axisOptions = { ...chartOptions, numericFont };
      const magnetTagStyle = {
        background: visualTheme.colors.magnetTagBackground,
        border: visualTheme.colors.magnetTagBorder,
        text: visualTheme.colors.magnetTagText,
      };
      const drawingOptions = deps.getDrawingOptions();
      const drawingSnapGuide = deps.getDrawingSnapGuide();
      const selectedDrawingId = deps.getSelectedDrawingId();
      const hoveredDrawingId = deps.getHoveredDrawingId();
      const hoveredDrawingHandle = deps.getHoveredDrawingHandle();
      const primaryPriceScale = deps.getPrimaryPriceScale();
      const timeScale = deps.getTimeScale();
      const contextSnapshot = deps.getContextSnapshot();

      const offscreen = canUseOffscreenBase(canvas)
        ? ensureOffscreenBase(Math.round(layout.width * dpr), Math.round(layout.height * dpr))
        : null;
      const baseContext = offscreen?.context ?? context;

      if (offscreen !== null) {
        baseContext.setTransform(1, 0, 0, 1, 0, 0);
        baseContext.scale(dpr, dpr);
        baseContext.clearRect(0, 0, layout.width, layout.height);
        baseContext.fillStyle = chartOptions.backgroundColor;
        baseContext.fillRect(0, 0, layout.width, layout.height);
      } else {
        prepareCanvasRenderSurfaceUseCase({
          canvas,
          context,
          layout,
          dpr,
          backgroundColor: chartOptions.backgroundColor,
        });
      }

      const paneWidth = layout.width - layout.left - layout.right;
      const plotHeight = layout.height - layout.top - layout.bottom;
      const mainSource = deps.getMainSource();
      const mainSequence = owner.buildMainBarSequence(mainSource);
      const primaryStudies = deps.getPrimaryStudies();
      const primarySources = deps.buildPrimaryPaneSeries(mainSource);
      const renderState = buildChartRenderStateUseCase({
        paneSpecs: deps.getPaneSpecs(),
        plotHeight,
        paneGap: chartOptions.paneGap,
        paneWidth,
        crosshair,
        mainSourceId: mainSource?.id ?? null,
        mainSequence,
        primaryStudies: primaryStudies as never,
        primarySources: primarySources as never,
        studySources: deps.getStudySources() as never,
      });
      const {
        primaryRows,
        primaryTimeAxisRows,
        primaryRowSets,
        secondaryRows,
        pointCount,
        paneFrames,
        activePane,
        barWidth,
      } = renderState;

      if (pointCount === 0) {
        baseSnapshot = null;
        if (offscreen !== null) {
          prepareCanvasRenderSurfaceUseCase({
            canvas,
            context,
            layout,
            dpr,
            backgroundColor: chartOptions.backgroundColor,
          });
        }
        renderEmptyPlotFrameUseCase({
          context,
          layout,
          paneWidth,
          plotHeight,
          paneBackgroundColor: chartOptions.paneBackgroundColor,
          frameColor: chartOptions.frameColor,
        });
        deps.publishMarkerGeometry(markerGeometry);
        return;
      }

      timeScale.applyOptions({
        width: paneWidth,
        pointCount,
        barSpacing: deps.resolveBarSpacing(deps.getManualBarSpacing(), paneWidth, pointCount),
        rightOffset: deps.getRightOffset(),
      });

      const visibleStrict = typeof timeScale.visibleStrictRange === "function"
        ? timeScale.visibleStrictRange()
        : null;
      activeVisibleRange = visibleStrict === null
        ? null
        : { from: visibleStrict.left(), to: visibleStrict.right() };

      try {
        for (const pane of paneFrames) {
          baseContext.save();
          baseContext.translate(layout.left, layout.top + pane.top);
          baseContext.fillStyle = chartOptions.paneBackgroundColor;
          baseContext.fillRect(0, 0, paneWidth, pane.height);
          deps.drawGrid(baseContext, {
            width: paneWidth,
            height: pane.height,
            columns: 8,
            rows: Math.max(2, Math.min(5, Math.floor(pane.height / 44))),
            lineColor: chartOptions.gridColor,
          });

          baseContext.save();
          baseContext.beginPath();
          baseContext.rect(0, 0, paneWidth, pane.height);
          baseContext.clip();

          const displayOptions = deps.getDisplayOptions?.();
          if (displayOptions?.showSessionBreaks && primaryTimeAxisRows.length > 1) {
            const sessionRows = activeVisibleRange !== null
              ? sliceRowsByIndexRange(primaryTimeAxisRows, activeVisibleRange.from, activeVisibleRange.to, 2)
              : primaryTimeAxisRows;
            drawSessionBreaks(
              baseContext,
              sessionRows as never,
              timeScale,
              paneWidth,
              pane.height,
              displayOptions.sessionBreakColor || chartOptions.gridColor,
            );
          }

          if (pane.kind === "primary") {
            const primaryPaneDecorations = buildPrimaryPaneDecorationsUseCase({
              sources: primarySources as never,
              drawings: deps.getDrawingsByPane("primary") as never,
              drawingSnapGuide: drawingSnapGuide as never,
              tradeLocationState: deps.getActiveTradeLocationState() as never,
            });
            const { rangeMin: primaryRangeMin } = applyPrimaryPaneScaleUseCase({
              mainSource: mainSource as never,
              primaryStudies: primaryStudies as never,
              primaryRowSets,
              primaryScaleSeriesOnly: deps.getPrimaryScaleSeriesOnly(),
              priceRangeOverride: deps.getPrimaryPriceRangeOverride() as never,
              paneHeight: pane.height,
              priceScale: primaryPriceScale,
              visibleRange: activeVisibleRange,
            });

            const resolvePrimaryTimeX = (time: number) =>
              resolveDrawingTimeCoordinate(time, contextSnapshot.barSequence.axisBars, timeScale);
            if (displayOptions?.bgBands && displayOptions.bgBands.length > 0) {
              drawPrimaryBgBands(
                baseContext,
                displayOptions.bgBands,
                paneWidth,
                pane.height,
                resolvePrimaryTimeX,
              );
            }
            if (displayOptions?.bandFills && displayOptions.bandFills.length > 0) {
              drawPrimaryBandFills(
                baseContext,
                displayOptions.bandFills,
                paneWidth,
                primaryPriceScale,
                resolvePrimaryTimeX,
                visualTheme.colors.primarySeries,
              );
            }
            if (displayOptions?.volumeProfile && displayOptions.volumeProfile.bins.length > 0) {
              drawPrimaryVolumeProfile(
                baseContext,
                displayOptions.volumeProfile,
                paneWidth,
                pane.height,
                primaryPriceScale,
                {
                  positiveColor: visualTheme.colors.positive,
                  negativeColor: visualTheme.colors.negative,
                  accentColor: visualTheme.colors.selection,
                  backgroundColor: deps.backgroundColor(),
                  textColor: visualTheme.colors.mutedText,
                  priceFormatter: deps.getPriceAxisFormatter(),
                },
              );
            }

            renderPrimaryPaneContentUseCase({
              hasPrimaryData: primaryRows.length > 0,
              mainSourceExists: mainSource !== null,
              primarySources,
              primaryRowsFor: (source) => primaryRowSets.get(source.id) ?? [],
              renderSeries: (source, rows) => {
                owner.renderSeriesSource(
                  baseContext,
                  source as SeriesSourceLike,
                  rows as RowSet,
                  pane.height,
                  barWidth,
                  primaryPriceScale,
                  primaryRangeMin,
                );
              },
              drawPriceLines: () => {
                if ((displayOptions?.showLastPriceLine ?? true) && primaryRows.length > 0) {
                  const lastRow = primaryRows[primaryRows.length - 1];
                  if (lastRow !== undefined && lastRow.value.length > 0) {
                    const lastOpen = lastRow.value[0] ?? lastRow.value[3] ?? 0;
                    const lastClose = lastRow.value[3] ?? lastRow.value[0] ?? 0;
                    const lineColor = lastClose >= lastOpen ? visualTheme.colors.positive : visualTheme.colors.negative;
                    drawLastPriceLine(baseContext, paneWidth, pane.height, primaryPriceScale, lastClose, lineColor);
                  }
                }
                drawPriceLines(
                  baseContext,
                  paneWidth,
                  pane.height,
                  primaryPriceScale,
                  primaryPaneDecorations.priceLines,
                  chartOptions as never,
                  deps.getPriceAxisFormatter(),
                );
              },
              drawDrawings: (drawings) => {
                drawPaneDrawings(
                  baseContext,
                  drawings as never,
                  {
                    resolveDrawingTimeCoordinate: (time) =>
                      resolveDrawingTimeCoordinate(time, contextSnapshot.barSequence.axisBars, timeScale),
                    priceScale: primaryPriceScale,
                    selectedDrawingId,
                    hoveredDrawingId,
                    hoveredDrawingHandle,
                    selectionColor: visualTheme.colors.selection,
                    handleBackgroundColor: visualTheme.colors.paneSurface,
                    paneWidth,
                    paneHeight: pane.height,
                    priceFormatter: deps.getPriceAxisFormatter(),
                    positiveColor: visualTheme.colors.positive,
                    negativeColor: visualTheme.colors.negative,
                  },
                );
              },
              primaryDrawings: primaryPaneDecorations.drawings,
              drawTradeLocationOverlay: () => {
                drawTradeLocationOverlay(
                  baseContext,
                  primaryPaneDecorations.tradeLocationState,
                  pane.height,
                  timeScale,
                  primaryPriceScale,
                  {
                    backgroundColor: deps.backgroundColor(),
                  },
                );
                if (displayOptions?.footprintBars && displayOptions.footprintBars.length > 0) {
                  drawPrimaryFootprintBars(
                    baseContext,
                    displayOptions.footprintBars,
                    paneWidth,
                    pane.height,
                    barWidth,
                    primaryPriceScale,
                    resolvePrimaryTimeX,
                    {
                      positiveColor: visualTheme.colors.positive,
                      negativeColor: visualTheme.colors.negative,
                      accentColor: visualTheme.colors.selection,
                      backgroundColor: deps.backgroundColor(),
                      textColor: visualTheme.colors.text,
                    },
                  );
                }
                if (displayOptions?.tradeConnectors && displayOptions.tradeConnectors.length > 0) {
                  drawTradeConnectors(
                    baseContext,
                    displayOptions.tradeConnectors,
                    paneWidth,
                    pane.height,
                    primaryPriceScale,
                    resolvePrimaryTimeX,
                    {
                      positiveColor: visualTheme.colors.positive,
                      negativeColor: visualTheme.colors.negative,
                      backgroundColor: deps.backgroundColor(),
                    },
                  );
                }
              },
              drawDrawingSnapGuide: () => {
                drawDrawingSnapGuide(
                  baseContext,
                  paneWidth,
                  pane.height,
                  primaryPaneDecorations.snapGuide,
                  {
                    priceScale: primaryPriceScale,
                    resolveDrawingTimeCoordinate: (time) =>
                      resolveDrawingTimeCoordinate(time, contextSnapshot.barSequence.axisBars, timeScale),
                  },
                );
              },
              drawMarkers: (source, rows) => {
                const markerRows = activeVisibleRange !== null
                  ? sliceRowsByIndexRange(rows as RowSet, activeVisibleRange.from, activeVisibleRange.to, 2)
                  : (rows as RowSet);
                const rendered = drawSeriesMarkers(
                  baseContext,
                  markerRows as never,
                  (source as SeriesSourceLike).markers as never,
                  timeScale,
                  primaryPriceScale,
                  paneWidth,
                  pane.height,
                  (source as SeriesSourceLike).kind as never,
                );
                markerGeometry.push(...rendered.map((marker) => ({
                  ...marker,
                  paneId: pane.id,
                  x: layout.left + marker.x,
                  y: layout.top + pane.top + marker.y,
                })));
              },
            });
          }

          if (pane.kind === "secondary") {
            const paneSeries = deps.getSecondarySeriesForPane(pane.id);
            const secondaryPaneDecorations = buildSecondaryPaneDecorationsUseCase({
              paneId: pane.id,
              sources: paneSeries as never,
              drawings: deps.getDrawingsByPane(pane.id) as never,
              drawingSnapGuide: drawingSnapGuide as never,
            });
            const panePriceScale = deps.getSecondaryScale(pane.id);
            const paneReferenceBands = resolveEffectivePaneReferenceBands(
              deps.getPaneIndex(pane.id),
              paneSeries,
              displayOptions,
            );
            const { hasPriceScale, rangeMin } = applySecondaryPaneScaleUseCase({
              paneSeries: paneSeries as never,
              secondaryRows,
              paneHeight: pane.height,
              priceScale: panePriceScale,
              visibleRange: activeVisibleRange,
              referenceBands: paneReferenceBands,
            });
            if (hasPriceScale && panePriceScale !== undefined && paneReferenceBands.length > 0) {
              drawSecondaryReferenceBands(
                baseContext,
                paneReferenceBands,
                paneWidth,
                pane.height,
                panePriceScale,
                {
                  isLightSurface: isChartxLightSurface(visualTheme.colors.surface),
                  textColor: visualTheme.colors.mutedText,
                },
              );
            }
            renderSecondaryPaneContentUseCase({
              paneSeries,
              hasPriceScale,
              rowsFor: (source) => secondaryRows.get(source.id),
              hasRows: (rows) => (rows?.length ?? 0) > 0,
              applyPriceScaleRange: () => {},
              renderSeries: (source, rows) => {
                owner.renderSeriesSource(
                  baseContext,
                  source as SeriesSourceLike,
                  rows as RowSet,
                  pane.height,
                  barWidth,
                  (source as SeriesSourceLike).priceScale,
                  rangeMin,
                );
              },
              drawPriceLines: () => {
                if (panePriceScale !== undefined) {
                  drawPriceLines(
                    baseContext,
                    paneWidth,
                    pane.height,
                    panePriceScale,
                    secondaryPaneDecorations.priceLines,
                    chartOptions as never,
                    deps.getPriceAxisFormatter(),
                  );
                }
              },
              drawDrawings: (drawings) => {
                if (panePriceScale !== undefined) {
                  drawPaneDrawings(
                    baseContext,
                    drawings as never,
                    {
                      resolveDrawingTimeCoordinate: (time) =>
                        resolveDrawingTimeCoordinate(time, contextSnapshot.barSequence.axisBars, timeScale),
                      priceScale: panePriceScale,
                      selectedDrawingId,
                      hoveredDrawingId,
                      hoveredDrawingHandle,
                      selectionColor: visualTheme.colors.selection,
                      handleBackgroundColor: visualTheme.colors.paneSurface,
                      paneWidth,
                      paneHeight: pane.height,
                      priceFormatter: deps.getPriceAxisFormatter(),
                      positiveColor: visualTheme.colors.positive,
                      negativeColor: visualTheme.colors.negative,
                    },
                  );
                }
              },
              paneDrawings: secondaryPaneDecorations.drawings,
              drawDrawingSnapGuide: () => {
                if (panePriceScale !== undefined) {
                  drawDrawingSnapGuide(
                    baseContext,
                    paneWidth,
                    pane.height,
                    secondaryPaneDecorations.snapGuide,
                    {
                      priceScale: panePriceScale,
                      resolveDrawingTimeCoordinate: (time) =>
                        resolveDrawingTimeCoordinate(time, contextSnapshot.barSequence.axisBars, timeScale),
                    },
                  );
                }
              },
              drawMarkers: (source, rows) => {
                const markerRows = activeVisibleRange !== null
                  ? sliceRowsByIndexRange(rows as RowSet, activeVisibleRange.from, activeVisibleRange.to, 2)
                  : (rows as RowSet);
                const rendered = drawSeriesMarkers(
                  baseContext,
                  markerRows as never,
                  (source as SeriesSourceLike).markers as never,
                  timeScale,
                  (source as SeriesSourceLike).priceScale,
                  paneWidth,
                  pane.height,
                  (source as SeriesSourceLike).kind as never,
                );
                markerGeometry.push(...rendered.map((marker) => ({
                  ...marker,
                  paneId: pane.id,
                  x: layout.left + marker.x,
                  y: layout.top + pane.top + marker.y,
                })));
              },
            });
          }

          baseContext.restore();

          if (offscreen !== null) {
            baseContext.strokeStyle = chartOptions.frameColor;
            baseContext.strokeRect(0.5, 0.5, paneWidth - 1, pane.height - 1);
          } else {
            renderPaneChromeUseCase({
              pane,
              activePane,
              crosshair,
              primarySources,
              primaryRowSets,
              secondaryRows,
              getSecondarySeriesForPane: (paneId) => deps.getSecondarySeriesForPane(paneId),
              buildReadoutSeriesForPrimary: (nextPrimarySources, rowSets, nextCrosshair) =>
                owner.buildReadoutSeriesForPrimary(
                  nextPrimarySources as readonly SeriesSourceLike[],
                  rowSets as ReadonlyMap<string, RowSet>,
                  nextCrosshair,
                ),
              buildReadoutSeriesForPane: (paneSeries, rowSets, nextCrosshair) =>
                owner.buildReadoutSeriesForPane(
                  paneSeries as readonly SeriesSourceLike[],
                  rowSets as ReadonlyMap<string, RowSet>,
                  nextCrosshair,
                ),
              drawLegend: (entries) => {
                deps.drawPaneLegend(baseContext, entries, {
                  background: visualTheme.colors.paneLegendBackground,
                  border: visualTheme.colors.paneLegendBorder,
                  text: visualTheme.colors.paneLegendText,
                  font: numericFont,
                  maxWidth: Math.max(0, paneWidth - 16),
                });
              },
              drawCrosshair: (localCrosshair) => {
                deps.drawCrosshair(baseContext, paneWidth, pane.height, localCrosshair, deps.getCrosshairOptions());
              },
              drawFrameBorder: () => {
                baseContext.strokeStyle = chartOptions.frameColor;
                baseContext.strokeRect(0.5, 0.5, paneWidth - 1, pane.height - 1);
              },
            });
            if (crosshair !== null && activePane?.id !== pane.id) {
              drawPaneVerticalCrosshair(baseContext, pane.height, crosshair.x, deps.getCrosshairOptions());
            } else if (crosshair === null) {
              const displayOpts = deps.getDisplayOptions?.();
              if (displayOpts?.syncedCrosshairTime != null && primaryTimeAxisRows.length > 0) {
                const syncX = resolveDrawingTimeCoordinate(displayOpts.syncedCrosshairTime, primaryTimeAxisRows as never, timeScale);
                if (Number.isFinite(syncX) && syncX >= 0 && syncX <= paneWidth) {
                  drawPaneVerticalCrosshair(baseContext, pane.height, syncX, deps.getCrosshairOptions());
                }
              }
            }
          }
          baseContext.restore();
        }

        const baseCrosshair = offscreen !== null ? null : crosshair;
        renderPriceAxesUseCase({
          paneFrames,
          activePane,
          crosshair: baseCrosshair,
          hasPrimaryRows: primaryRows.length > 0,
          findPrimaryPane: (panes) => panes.find((pane) => pane.kind === "primary"),
          drawPrimaryAxis: (pane, localCrosshair) => {
            const displayOpts = deps.getDisplayOptions?.();
            const avoidTagYs: number[] = [];
            if ((displayOpts?.showLastPriceLine ?? true) && primaryRows.length > 0) {
              const lastRow = primaryRows[primaryRows.length - 1];
              if (lastRow !== undefined && lastRow.value.length > 0) {
                const lastClose = lastRow.value[3] ?? lastRow.value[0] ?? 0;
                const lastTagY = resolveLastPriceAxisTagY(
                  layout,
                  pane.top,
                  pane.height,
                  primaryPriceScale,
                  lastClose,
                );
                if (lastTagY !== null) {
                  avoidTagYs.push(lastTagY);
                  if (displayOpts?.showCountdown) {
                    avoidTagYs.push(lastTagY + 17);
                  }
                }
              }
            }
            drawPriceAxis(
              baseContext,
              layout,
              pane.top,
              pane.height,
              primaryPriceScale,
              offscreen !== null ? null : null,
              axisOptions,
              "primary",
              deps.getPriceAxisFormatter(),
              drawingOptions.magnetLabelVisible
                && drawingSnapGuide?.paneId === "primary"
                && drawingSnapGuide.price !== null
                ? buildMagnetAxisTag(
                    layout,
                    pane.top,
                    primaryPriceScale,
                    drawingSnapGuide as never,
                    deps.getPriceAxisFormatter(),
                    chartOptions.priceAxisPosition,
                    magnetTagStyle,
                  )
                : null,
              avoidTagYs,
            );
            if (offscreen === null) {
              const displayOpts = deps.getDisplayOptions?.();
              if ((displayOpts?.showLastPriceLine ?? true) && primaryRows.length > 0) {
                const lastRow = primaryRows[primaryRows.length - 1];
                if (lastRow !== undefined && lastRow.value.length > 0) {
                  const lastOpen = lastRow.value[0] ?? lastRow.value[3] ?? 0;
                  const lastClose = lastRow.value[3] ?? lastRow.value[0] ?? 0;
                  const badgeColor = lastClose >= lastOpen ? visualTheme.colors.positive : visualTheme.colors.negative;
                  const countdown = displayOpts?.showCountdown
                    ? (displayOpts.countdownText ?? formatBarCountdown(lastRow.time, displayOpts.timeframeSeconds ?? null))
                    : null;
                  drawLastPriceAxisTag(
                    baseContext,
                    layout,
                    pane.top,
                    pane.height,
                    primaryPriceScale,
                    lastClose,
                    badgeColor,
                    visualTheme.colors.axisActiveText,
                    axisOptions,
                    deps.getPriceAxisFormatter(),
                    countdown,
                  );
                }
              }
              if (localCrosshair !== null) {
                drawPriceAxisActiveTag(
                  baseContext,
                  layout,
                  pane.top,
                  pane.height,
                  primaryPriceScale,
                  localCrosshair,
                  axisOptions,
                  "primary",
                  deps.getPriceAxisFormatter(),
                );
              }
            }
          },
          getSecondaryAxisState: (paneId) => deps.getSecondarySeriesForPane(paneId)[0],
          secondaryPaneHasRows: (paneId) =>
            deps.getSecondarySeriesForPane(paneId).some(
              (entry) => (secondaryRows.get(entry.id)?.length ?? 0) > 0,
            ),
          drawSecondaryAxis: (pane, state, localCrosshair) => {
            drawPriceAxis(
              baseContext,
              layout,
              pane.top,
              pane.height,
              (state as SeriesSourceLike).priceScale,
              localCrosshair,
              axisOptions,
              (state as SeriesSourceLike).kind === "volume" ? "volume" : "secondary",
              deps.getPriceAxisFormatter(),
              drawingOptions.magnetLabelVisible
                && drawingSnapGuide?.paneId === pane.id
                && drawingSnapGuide.price !== null
                ? buildMagnetAxisTag(
                    layout,
                    pane.top,
                    (state as SeriesSourceLike).priceScale,
                    drawingSnapGuide as never,
                    deps.getPriceAxisFormatter(),
                    chartOptions.priceAxisPosition,
                    magnetTagStyle,
                  )
                : null,
            );
          },
        });

        const firstSecondaryRows = secondaryRows.values().next().value;
        const resolvedTimeAxisRows = primaryTimeAxisRows.length > 0
          ? primaryTimeAxisRows
          : (firstSecondaryRows ?? []);

        if (offscreen !== null) {
          if (resolvedTimeAxisRows.length > 0) {
            drawTimeAxis(
              baseContext,
              layout,
              resolvedTimeAxisRows as never,
              timeScale,
              null,
              axisOptions,
              deps.getTimeAxisFormatter(),
              drawingOptions.timeMagnetLabelVisible && drawingSnapGuide?.time != null
                ? buildMagnetTimeAxisTag(
                    layout,
                    resolvedTimeAxisRows as never,
                    timeScale,
                    drawingSnapGuide as never,
                    deps.getTimeAxisFormatter(),
                    magnetTagStyle,
                  )
                : null,
            );
          }

          baseSnapshot = {
            canvas,
            layoutWidth: layout.width,
            layoutHeight: layout.height,
            dpr,
            layout,
            paneWidth,
            plotHeight,
            pointCount,
            primaryRows,
            primaryTimeAxisRows,
            primarySources,
            primaryRowSets,
            secondaryRows,
            paneFrames,
            timeAxisRows: resolvedTimeAxisRows,
          };

          renderOverlayPass(canvas, context, dpr, baseSnapshot, crosshair);
        } else {
          baseSnapshot = null;
          finishChartRenderUseCase({
            primaryRows: primaryTimeAxisRows,
            firstSecondaryRows,
            hasRows: (rows) => (rows?.length ?? 0) > 0,
            renderTimeAxis: (rows) => {
              renderTimeAxisUseCase({
                primaryRows: rows,
                firstSecondaryRows: undefined,
                hasRows: (nextRows) => (nextRows?.length ?? 0) > 0,
                draw: (timeAxisRows) => {
                  drawTimeAxis(
                    context,
                    layout,
                    timeAxisRows as never,
                    timeScale,
                    crosshair,
                    axisOptions,
                    deps.getTimeAxisFormatter(),
                    drawingOptions.timeMagnetLabelVisible && drawingSnapGuide?.time != null
                      ? buildMagnetTimeAxisTag(
                          layout,
                          timeAxisRows as never,
                          timeScale,
                          drawingSnapGuide as never,
                          deps.getTimeAxisFormatter(),
                          magnetTagStyle,
                        )
                      : null,
                  );
                },
              });
            },
            buildReadout: () => owner.buildReadout(crosshair, layout),
            publishReadout: (readout) => {
              deps.emitReadout(canvas, readout);
            },
            publishCrosshairMove: (readout) => {
              deps.emitCrosshairMove(readout);
            },
          });
        }
        // This snapshot is emitted after the same render pass that drew the markers.
        // Consumers never reconstruct pane offsets or scale coordinates themselves.
        deps.publishMarkerGeometry(markerGeometry);
      } finally {
        activeVisibleRange = null;
      }
    },
  };

  return owner;
}
