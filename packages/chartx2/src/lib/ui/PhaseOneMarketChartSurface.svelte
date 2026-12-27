<script lang="ts">
  import { onMount, untrack } from "svelte";
  import type { Snippet } from "svelte";
  import {
    createChartxPhaseOneChart,
    type PhaseOneCandlestickSeriesApi,
    type PhaseOneChartApi,
    type PhaseOneClickEvent,
    type PhaseOneCrosshairMoveEvent,
    type PhaseOneDrawingLineStyle,
    type PhaseOneDrawingMutationEvent,
    type PhaseOneHistogramSeriesApi,
    type PhaseOneHorizontalLineDrawingApi,
    type PhaseOneLineData,
    type PhaseOneLineSeriesApi,
    type PhaseOneMagnetMode,
    type PhaseOneMainChartType,
    type PhaseOneMainSeriesApi,
    type PhaseOneMarkerGeometrySnapshot,
    type PhaseOnePaneEvent,
    type PhaseOnePaneReferenceBand,
    type PhaseOnePriceLineApi,
    type PhaseOnePriceScaleMode,
    type PhaseOnePriceScaleState,
    type PhaseOneSelectedDrawing,
    type PhaseOneTimeFocusRequest,
    type PhaseOneTrendLineDrawingApi,
    type PhaseOneVolumeData,
    type PhaseOneVolumeSeriesApi,
  } from "../public/market";
  import {
    applyDrawingSnapshotToSurfaceDrawing,
    buildEngineDrawingSpecFromSurface,
    cloneSurfaceDrawing,
    computeSurfaceDrawingsSignature,
  } from "../internal/views/market-chart-drawing-sync";
  import {
    formatPriceAxisLabel,
    formatTimeAxisLabel,
    formatVolumeAxisLabel,
  } from "../internal/views/chart-axis-format";
  import { formatBarCountdown } from "../internal/views/chart-axis-tags";
  import {
    computeFootprintDecorationSignature,
    computeVolumeProfileDecorationSignature,
  } from "../internal/views/chart-pane-decoration-render";
  import {
    consumePhaseOneMarketChartTimeFocusCommand,
    mintPhaseOneMarketChartMountLifecycleReceipt,
  } from "../internal/views/market-chart-lifecycle";
  import {
    moveKeyboardMarker,
    orderedKeyboardMarkerTargets,
    resolvePointerMarkerActivation,
    type MarkerPointerCycle,
  } from "../internal/views/market-chart-marker-activation";
  import {
    normalizePhaseOneMarketChartSurfaceLayout,
    resolvePhaseOneMarketChartActiveDataLength,
    resolvePhaseOneMarketChartChartType,
    resolvePhaseOneMarketChartDisplayMode,
    resolvePhaseOneMarketChartDrawings,
    resolvePhaseOneMarketChartIndicatorPanes,
    resolvePhaseOneMarketChartOverlayLines,
    resolvePhaseOneMarketChartPriceLines,
    resolvePhaseOneMarketChartReadoutMode,
    resolvePhaseOneMarketChartSurfaceMarkers,
    resolvePhaseOneMarketChartVirtualRange,
    type MarketChartFocusOptions,
    type PhaseOneMarketChartClickEvent,
    type PhaseOneMarketChartCrosshairEvent,
    type PhaseOneMarketChartDrawing,
    type PhaseOneMarketChartPriceActionEvent,
    type PhaseOneMarketChartPriceActionKind,
    type PhaseOneMarketChartPriceScaleState,
    type PhaseOneMarketChartSurfaceChrome,
    type PhaseOneMarketChartSurfaceDensity,
    type PhaseOneMarketChartSurfaceLogicalRange,
    type PhaseOneMarketChartSurfaceModel,
    type PhaseOneMarketChartMarkerActivationEventV1,
    type PhaseOneMarketChartSurfaceReadoutDisplay,
    type PhaseOneMarketChartSurfaceReadoutPosition,
    type PhaseOneMarketChartSurfaceRightDockMode,
    type PhaseOneMarketChartSurfaceVirtualRange,
  } from "../public/market-chart-surface";
  import type {
    PhaseOneMarketChartDataIdentityV1,
    PhaseOneMarketChartMountLifecycleReceiptV1,
    PhaseOneMarketChartTimeFocusCommandV1,
    PhaseOneMarketChartTimeFocusCompletionV1,
  } from "../public/market-chart-lifecycle";
  import {
    DEFAULT_CHARTX_VISUAL_THEME,
    applyChartxMarketPolarity,
    resolveChartxMessages,
    resolveChartxVisualTheme,
    resolveChartxVisualThemeFromElement,
    serializeChartxVisualThemeStyle,
    type ChartxLocale,
    type ChartxMarketPolarity,
    type ChartxMessages,
    type ChartxThemeInput,
    type ChartxThemeRevision,
    type ChartxVisualTheme,
  } from "../visual-theme";

  const EMPTY_MODEL: PhaseOneMarketChartSurfaceModel = {
    symbol: "Symbol",
    timeframeLabel: "1D",
    bars: [],
    volume: [],
    emptyLabel: "No market bars available.",
    statusLabel: "No chart data",
  };

  type Props = {
    model?: PhaseOneMarketChartSurfaceModel;
    chrome?: PhaseOneMarketChartSurfaceChrome;
    density?: PhaseOneMarketChartSurfaceDensity;
    readoutPosition?: PhaseOneMarketChartSurfaceReadoutPosition;
    readoutDisplay?: PhaseOneMarketChartSurfaceReadoutDisplay;
    rightDockMode?: PhaseOneMarketChartSurfaceRightDockMode;
    rightDockOpen?: boolean;
    rightDockWidth?: string;
    onVirtualRangeChange?: (range: PhaseOneMarketChartSurfaceVirtualRange) => void;
    /** Host-created identity for the exact axis data supplied through model. */
    dataIdentity?: PhaseOneMarketChartDataIdentityV1;
    /** Declarative command accepted only by the matching ready generation. */
    timeFocusCommand?: PhaseOneMarketChartTimeFocusCommandV1 | null;
    onMountLifecycleReceipt?: (receipt: PhaseOneMarketChartMountLifecycleReceiptV1) => void;
    onTimeFocusCompletion?: (completion: PhaseOneMarketChartTimeFocusCompletionV1) => void;
    onMarkerActivate?: (event: PhaseOneMarketChartMarkerActivationEventV1) => void;
    onChartClick?: (event: PhaseOneMarketChartClickEvent) => void;
    onCrosshairMove?: (event: PhaseOneMarketChartCrosshairEvent) => void;
    onPriceAction?: (event: PhaseOneMarketChartPriceActionEvent) => void;
    onPriceScaleStateChange?: (state: PhaseOneMarketChartPriceScaleState) => void;
    onDisplayOptionToggle?: (option: "sessionBreaks" | "countdown", value: boolean) => void;
    onDrawingChange?: (drawing: PhaseOneMarketChartDrawing) => void;
    onDrawingRemove?: (drawingId: string) => void;
    onDrawingCreate?: (drawing: PhaseOneMarketChartDrawing) => void;
    selectedDrawingId?: string | null;
    onDrawingSelect?: (drawingId: string | null) => void;
    onIndicatorPaneReorder?: (orderedPaneIds: readonly string[]) => void;
    onIndicatorPaneRemove?: (paneId: string) => void;
    onIndicatorPaneSettings?: (paneId: string) => void;
    showPriceAxisQuickControls?: boolean;
    showPriceAxisPlusButton?: boolean;
    showDrawingToolbar?: boolean;
    showPaneControls?: boolean;
    hideFooterBar?: boolean;
    enableContextMenu?: boolean;
    readoutActions?: Snippet;
    rightDock?: Snippet;
    theme?: ChartxThemeInput;
    marketPolarity?: ChartxMarketPolarity;
    themeRevision?: ChartxThemeRevision;
    locale?: ChartxLocale;
    messages?: Partial<ChartxMessages>;
  };

  let {
    model = EMPTY_MODEL,
    chrome = "card",
    density = "default",
    readoutPosition = "bottom",
    readoutDisplay = "inline",
    rightDockMode = "none",
    rightDockOpen = false,
    rightDockWidth = "260px",
    onVirtualRangeChange,
    dataIdentity,
    timeFocusCommand = null,
    onMountLifecycleReceipt,
    onTimeFocusCompletion,
    onMarkerActivate,
    onChartClick,
    onCrosshairMove,
    onPriceAction,
    onPriceScaleStateChange,
    onDisplayOptionToggle,
    onDrawingChange,
    onDrawingRemove,
    onDrawingCreate,
    selectedDrawingId,
    onDrawingSelect,
    onIndicatorPaneReorder,
    onIndicatorPaneRemove,
    onIndicatorPaneSettings,
    showPriceAxisQuickControls = true,
    showPriceAxisPlusButton = true,
    showDrawingToolbar = true,
    showPaneControls = true,
    hideFooterBar = false,
    enableContextMenu = true,
    readoutActions,
    rightDock,
    theme,
    marketPolarity,
    themeRevision = 0,
    locale,
    messages,
  }: Props = $props();

  let canvasHost = $state<HTMLDivElement | undefined>(undefined);
  let canvas = $state<HTMLCanvasElement | undefined>(undefined);
  let chart: PhaseOneChartApi | null = null;
  let candleSeries: PhaseOneMainSeriesApi | null = null;
  let overlaySeriesById = new Map<
    string,
    {
      series: PhaseOneLineSeriesApi;
      styleSig: string;
      lastData: readonly PhaseOneLineData[] | null;
    }
  >();
  let timesharePriceSeries: PhaseOneLineSeriesApi | null = null;
  let timeshareAverageSeries: PhaseOneLineSeriesApi | null = null;
  let timeshareBaselineSeries: PhaseOneLineSeriesApi | null = null;
  let volumeSeries: PhaseOneVolumeSeriesApi | null = null;
  let indicatorSeries = $state<Array<PhaseOneVolumeSeriesApi | PhaseOneHistogramSeriesApi | PhaseOneLineSeriesApi>>([]);
  let activePriceLineHandlesById = new Map<string, { handle: PhaseOnePriceLineApi; sig: string }>();
  let activePriceLineTarget: PhaseOneMainSeriesApi | PhaseOneLineSeriesApi | null = null;
  let activeDrawingHandlesById = new Map<
    string,
    {
      engineKind: "horizontal-line" | "trend-line";
      handle: PhaseOneHorizontalLineDrawingApi | PhaseOneTrendLineDrawingApi;
    }
  >();
  let pendingImperativeFocus: PhaseOneTimeFocusRequest | null = null;
  let teardownCrosshair: (() => void) | null = null;
  const DRAWING_PALETTE = [
    "#f59e0b",
    "#38bdf8",
    "#22c55e",
    "#ef4444",
    "#a855f7",
    "#e2e8f0",
  ] as const;
  const DRAWING_WIDTHS = [1, 2, 3, 4] as const;
  const DRAWING_STYLES: readonly PhaseOneDrawingLineStyle[] = ["solid", "dashed", "dotted"];
  let selectedDrawingExternalId = $state<string | null>(null);
  let lastAppliedSelectedDrawingProp: string | null | undefined = undefined;
  let lastAppliedMagnetMode: PhaseOneMagnetMode | undefined = undefined;
  let lastAppliedSyncedCrosshairTime: number | null | undefined = undefined;
  let lastEmittedCrosshairKey = "";
  let lastClickModifiers: { shiftKey: boolean; ctrlOrMetaKey: boolean } = {
    shiftKey: false,
    ctrlOrMetaKey: false,
  };
  let localIndicatorPaneOrder = $state<string[] | null>(null);
  let collapsedPaneKeys = $state<Record<string, boolean>>({});
  let maximizedPaneKey = $state<string | null>(null);
  let paneOverlayFrames = $state<
    Array<{
      key: string;
      kind: "primary" | "volume" | "indicator";
      title: string;
      top: number;
      height: number;
      indicatorIndex: number;
      indicatorCount: number;
      removable: boolean;
      configurable: boolean;
      reorderable: boolean;
    }>
  >([]);
  let mounted = false;
  let visualTheme = $state<ChartxVisualTheme>(DEFAULT_CHARTX_VISUAL_THEME);
  const visualMessages = $derived(resolveChartxMessages(locale, messages));
  const resolvedExplicitTheme = $derived(resolveChartxVisualTheme(theme, marketPolarity));
  const explicitThemeStyle = $derived(
    resolvedExplicitTheme === undefined ? "" : serializeChartxVisualThemeStyle(resolvedExplicitTheme),
  );
  function resolveSurfaceVisualTheme(): ChartxVisualTheme {
    if (resolvedExplicitTheme !== undefined) {
      return resolvedExplicitTheme;
    }
    const base = canvasHost === undefined
      ? DEFAULT_CHARTX_VISUAL_THEME
      : resolveChartxVisualThemeFromElement(canvasHost, themeRevision);
    return marketPolarity !== undefined ? applyChartxMarketPolarity(base, marketPolarity) : base;
  }
  let appliedThemeRevision: ChartxThemeRevision | undefined;
  let lastDisplayMode: ReturnType<typeof resolvePhaseOneMarketChartDisplayMode> | null = null;
  let lastAppliedChartType: PhaseOneMainChartType = "candlestick";
  let lastTimeshareBaselineMode: boolean | null = null;
  let lastVolumeMode: boolean | null = null;
  let lastIndicatorSignature: string | null = null;
  let lastAutoRangeModelKey: string | null = null;
  let lastRebuildSeriesKey: string | null = null;
  let lastVirtualRangeSignature: string | null = null;
  let virtualRangeMonitorFrame: number | null = null;
  let virtualRangeMonitorRemaining = 0;
  let activeMountLifecycleReceipt = $state<PhaseOneMarketChartMountLifecycleReceiptV1 | null>(null);
  let activeGenerationAxisReady = $state(false);
  let mountGeneration = $state(0);
  let markerGeometrySnapshot = $state<PhaseOneMarkerGeometrySnapshot>({ revision: 0, markers: [] });
  let lastDataIdentityKey: string | undefined;
  let lastMainSeriesTitle = "";
  let lastAppliedBars: readonly { time: number; open: number; high: number; low: number; close: number }[] | null = null;
  let lastAppliedVolume: readonly PhaseOneVolumeData[] | null = null;
  let lastAppliedIndicatorData: Array<readonly { time: number; value: number }[] | null> = [];
  let lastAppliedMarkersRef: readonly unknown[] | null = null;
  let lastAppliedMarkersSignature: string | null = null;
  let lastAppliedPriceLinesRef: readonly unknown[] | null = null;
  let lastAppliedPriceLinesSignature: string | null = null;
  let lastAppliedDrawingsRef: readonly unknown[] | null = null;
  let lastAppliedDrawingsSignature: string | null = null;
  let lastAppliedPriceFormatter: ((value: number) => string) | null | undefined = undefined;
  let lastAppliedVisiblePriceRangeKey: string | null = null;
  let lastAppliedTimeFormatter: ((time: number) => string) | null | undefined = undefined;
  let lastAppliedDisplaySignature: string | null = null;
  let lastAppliedBandFillsRef: readonly unknown[] | null = null;
  let lastAppliedBgBandsRef: readonly unknown[] | null = null;
  let lastAppliedBarColorsRef: readonly unknown[] | null = null;
  let lastAppliedTradeConnectorsRef: readonly unknown[] | null = null;
  let lastAppliedVolumeProfileRef: unknown = undefined;
  let lastAppliedFootprintBarsRef: readonly unknown[] | null = null;
  let lastAppliedBandFillsSig = "";
  let lastAppliedBgBandsSig = "";
  let lastAppliedBarColorsSig = "";
  let lastAppliedTradeConnectorsSig = "";
  let lastAppliedVolumeProfileSig = "";
  let lastAppliedFootprintBarsSig = "";
  let lastAppliedStrategyDecorSignature: string | null = null;
  let lastAppliedChartTypeOptionsSignature: string | null = null;
  let lastCountdownSent: string | null = null;
  let lastAppliedPropScaleMode: PhaseOnePriceScaleMode | undefined = undefined;
  let lastAppliedPropInvertScale: boolean | undefined = undefined;
  let priceScaleState = $state<PhaseOnePriceScaleState>({
    mode: "normal",
    invertScale: false,
    autoScale: true,
    scaleSeriesOnly: false,
  });
  let localSessionBreaksOverride = $state<boolean | null>(null);
  let localCountdownOverride = $state<boolean | null>(null);
  let lastHoverPrice = $state<{
    price: number;
    formattedPrice: string;
    time: number | null;
    paneIndex: number | null;
    plotY: number;
  } | null>(null);
  let plusMenuOpen = $state(false);
  let plusMenuFrozenPrice = $state<{
    price: number;
    formattedPrice: string;
    time: number | null;
    paneIndex: number | null;
    topPx: number;
  } | null>(null);
  let contextMenu = $state<{
    open: boolean;
    x: number;
    y: number;
    price: number | null;
    formattedPrice: string;
    time: number | null;
    paneIndex: number | null;
  }>({
    open: false,
    x: 0,
    y: 0,
    price: null,
    formattedPrice: "--",
    time: null,
    paneIndex: null,
  });
  let activeKeyboardMarkerId = $state<string | null>(null);
  let pointerCycle: MarkerPointerCycle | null = null;
  let markerPointerDown: Readonly<{ markerId: string; pointerId: number; x: number; y: number }> | null = null;

  const effectiveSessionBreaks = $derived(localSessionBreaksOverride ?? (model.showSessionBreaks ?? false));
  const effectiveCountdown = $derived(localCountdownOverride ?? (model.showCountdown ?? false));
  const effectiveLastPriceLine = $derived(model.showLastPriceLine ?? true);
  const selectedDrawing = $derived.by(() => {
    if (selectedDrawingExternalId === null) {
      return null;
    }
    const found = (model.drawings ?? []).find((drawing) => drawing.id === selectedDrawingExternalId);
    if (found === undefined || found.visible === false) {
      return null;
    }
    return found;
  });
  const orderedIndicatorPanes = $derived.by(() => {
    const raw = resolvePhaseOneMarketChartIndicatorPanes(model);
    if (onIndicatorPaneReorder !== undefined || localIndicatorPaneOrder === null) {
      return raw;
    }
    const orderMap = new Map(localIndicatorPaneOrder.map((id, idx) => [id, idx]));
    return [...raw].sort((left, right) => {
      const a = orderMap.get(left.id) ?? 999;
      const b = orderMap.get(right.id) ?? 999;
      return a - b;
    });
  });
  const hasRawVolumePane = $derived.by(() => {
    const mode = resolvePhaseOneMarketChartDisplayMode(model);
    if (mode === "intraday-timeshare") {
      return (model.intradayTimeshare?.points ?? []).some((point) => point.volume !== undefined);
    }
    return (model.volume?.length ?? 0) > 0;
  });
  const totalConfiguredPaneCount = $derived(
    1 + (hasRawVolumePane ? 1 : 0) + orderedIndicatorPanes.length,
  );
  const collapsedPanesSummary = $derived.by(() => {
    const items: Array<{ key: string; title: string; kind: "volume" | "indicator" }> = [];
    if (hasRawVolumePane) {
      const hiddenByCollapse = Boolean(collapsedPaneKeys["__volume__"]);
      const hiddenByMaximize = maximizedPaneKey !== null && maximizedPaneKey !== "__volume__";
      if (hiddenByCollapse || hiddenByMaximize) {
        items.push({ key: "__volume__", title: "VOL", kind: "volume" });
      }
    }
    for (const pane of orderedIndicatorPanes) {
      const hiddenByCollapse = Boolean(collapsedPaneKeys[pane.id]);
      const hiddenByMaximize = maximizedPaneKey !== null && maximizedPaneKey !== pane.id;
      if (hiddenByCollapse || hiddenByMaximize) {
        items.push({ key: pane.id, title: pane.title || pane.id, kind: "indicator" });
      }
    }
    return items;
  });

  function resolveEffectiveVolumeVisible(): boolean {
    if (!hasRawVolumePane) {
      return false;
    }
    if (collapsedPaneKeys["__volume__"]) {
      return false;
    }
    if (maximizedPaneKey !== null && maximizedPaneKey !== "__volume__") {
      return false;
    }
    return true;
  }

  function resolveEffectiveIndicatorPanes() {
    const hostHeight = canvasHost?.clientHeight ?? 480;
    const maxPaneHeight = Math.max(220, Math.round(hostHeight - 190));
    return orderedIndicatorPanes
      .filter((pane) => {
        if (collapsedPaneKeys[pane.id]) {
          return false;
        }
        if (maximizedPaneKey !== null && maximizedPaneKey !== pane.id) {
          return false;
        }
        return true;
      })
      .map((pane) => ({
        ...pane,
        height: maximizedPaneKey === pane.id ? maxPaneHeight : pane.height,
      }));
  }

  function refreshPaneOverlayFrames(): void {
    if (chart === null) {
      paneOverlayFrames = [];
      return;
    }
    const panes = chart.panes();
    const plotTop = model.chartOptions?.layout?.plotInsets?.top ?? 12;
    const paneGap = model.chartOptions?.layout?.paneGap ?? 1;
    const volumeRendered = resolveEffectiveVolumeVisible();
    const renderedIndicators = resolveEffectiveIndicatorPanes();
    const allIndicators = orderedIndicatorPanes;
    const nextFrames: typeof paneOverlayFrames = [];
    let currentTop = plotTop;
    for (let idx = 0; idx < panes.length; idx += 1) {
      const height = panes[idx]!.getHeight();
      if (idx === 0) {
        nextFrames.push({
          key: "primary",
          kind: "primary",
          title: model.symbol,
          top: currentTop,
          height,
          indicatorIndex: -1,
          indicatorCount: allIndicators.length,
          removable: false,
          configurable: false,
          reorderable: false,
        });
      } else if (volumeRendered && idx === 1) {
        nextFrames.push({
          key: "__volume__",
          kind: "volume",
          title: "VOL",
          top: currentTop,
          height,
          indicatorIndex: -1,
          indicatorCount: allIndicators.length,
          removable: false,
          configurable: false,
          reorderable: false,
        });
      } else {
        const indIdx = idx - (volumeRendered ? 2 : 1);
        const indPane = renderedIndicators[indIdx];
        if (indPane !== undefined) {
          const globalIndIndex = allIndicators.findIndex((candidate) => candidate.id === indPane.id);
          nextFrames.push({
            key: indPane.id,
            kind: "indicator",
            title: indPane.title || indPane.id,
            top: currentTop,
            height,
            indicatorIndex: globalIndIndex,
            indicatorCount: allIndicators.length,
            removable: indPane.removable !== false,
            configurable: indPane.configurable !== false,
            reorderable: indPane.reorderable !== false,
          });
        }
      }
      currentTop += height + paneGap;
    }
    paneOverlayFrames = nextFrames;
  }

  function togglePaneCollapse(paneKey: string): void {
    if (maximizedPaneKey === paneKey) {
      maximizedPaneKey = null;
    }
    const currentlyCollapsed = Boolean(collapsedPaneKeys[paneKey]);
    collapsedPaneKeys = {
      ...collapsedPaneKeys,
      [paneKey]: !currentlyCollapsed,
    };
  }

  function togglePaneMaximize(paneKey: string): void {
    if (maximizedPaneKey === paneKey) {
      maximizedPaneKey = null;
      return;
    }
    if (collapsedPaneKeys[paneKey]) {
      const next = { ...collapsedPaneKeys };
      delete next[paneKey];
      collapsedPaneKeys = next;
    }
    maximizedPaneKey = paneKey;
  }

  function restorePaneFromStrip(paneKey: string): void {
    if (maximizedPaneKey !== null) {
      maximizedPaneKey = null;
    }
    if (collapsedPaneKeys[paneKey]) {
      const next = { ...collapsedPaneKeys };
      delete next[paneKey];
      collapsedPaneKeys = next;
    }
  }

  function moveIndicatorPane(paneId: string, direction: -1 | 1): void {
    const ids = orderedIndicatorPanes.map((pane) => pane.id);
    const index = ids.indexOf(paneId);
    const targetIndex = index + direction;
    if (index === -1 || targetIndex < 0 || targetIndex >= ids.length) {
      return;
    }
    const nextIds = [...ids];
    const [moved] = nextIds.splice(index, 1);
    nextIds.splice(targetIndex, 0, moved!);
    if (onIndicatorPaneReorder !== undefined) {
      onIndicatorPaneReorder(nextIds);
    } else {
      localIndicatorPaneOrder = nextIds;
    }
  }

  function removeIndicatorPane(paneId: string): void {
    if (maximizedPaneKey === paneId) {
      maximizedPaneKey = null;
    }
    if (collapsedPaneKeys[paneId]) {
      const next = { ...collapsedPaneKeys };
      delete next[paneId];
      collapsedPaneKeys = next;
    }
    onIndicatorPaneRemove?.(paneId);
  }

  function mutateSelectedDrawing(
    patch: Partial<{
      color: string;
      lineWidth: number;
      lineStyle: PhaseOneDrawingLineStyle;
      locked: boolean;
      visible: boolean;
      text: string;
    }>,
  ): void {
    const current = selectedDrawing;
    if (current === null) {
      return;
    }
    const nextDrawing = {
      ...current,
      ...patch,
    } as PhaseOneMarketChartDrawing;
    const entry = activeDrawingHandlesById.get(current.id);
    if (entry !== undefined) {
      const fallbackPrice =
        model.bars.at(-1)?.close ?? model.intradayTimeshare?.points.at(-1)?.price ?? 0;
      const spec = buildEngineDrawingSpecFromSurface(nextDrawing, fallbackPrice, {
        primary: visualTheme.colors.primarySeries,
        secondary: visualTheme.colors.secondarySeries,
      });
      entry.handle.applyOptions(spec.options as never);
    }
    if (patch.visible === false) {
      selectedDrawingExternalId = null;
    }
    onDrawingChange?.(nextDrawing);
  }

  function cloneSelectedDrawing(): void {
    const current = selectedDrawing;
    if (current === null) {
      return;
    }
    const lastPrice = model.bars.at(-1)?.close ?? model.intradayTimeshare?.points.at(-1)?.price ?? 100;
    const offset = Math.max(0.5, Number((Math.abs(lastPrice) * 0.008).toFixed(2)));
    const nextId = `${current.id}-copy-${Date.now().toString(36)}`;
    const cloned = cloneSurfaceDrawing(current, nextId, offset);
    onDrawingCreate?.(cloned);
  }

  function deleteSelectedDrawing(): void {
    const current = selectedDrawing;
    if (current === null || current.locked) {
      return;
    }
    const entry = activeDrawingHandlesById.get(current.id);
    if (entry !== undefined) {
      entry.handle.remove();
      activeDrawingHandlesById.delete(current.id);
    }
    selectedDrawingExternalId = null;
    onDrawingRemove?.(current.id);
  }

  function isLineLikeChartType(chartType: PhaseOneMainChartType): boolean {
    return (
      chartType === "line"
      || chartType === "line-markers"
      || chartType === "stepline"
      || chartType === "kagi"
      || chartType === "area"
      || chartType === "baseline"
      || chartType === "histogram"
    );
  }

  function formatDisplayPrice(value: number): string {
    return formatPriceAxisLabel(value, model.priceFormatter ?? null);
  }

  function closeFloatingMenus(): void {
    if (plusMenuOpen) {
      plusMenuOpen = false;
      plusMenuFrozenPrice = null;
    }
    if (contextMenu.open) {
      contextMenu = { ...contextMenu, open: false };
    }
  }

  function emitPriceAction(
    kind: PhaseOneMarketChartPriceActionKind,
    target: { price: number; formattedPrice: string; time: number | null; paneIndex: number | null },
  ): void {
    closeFloatingMenus();
    if (kind === "copy-price") {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        void navigator.clipboard.writeText(target.formattedPrice).catch(() => {});
      }
    }
    onPriceAction?.(
      Object.freeze({
        kind,
        price: target.price,
        formattedPrice: target.formattedPrice,
        time: target.time,
        paneIndex: target.paneIndex,
      }),
    );
  }

  function setChartPriceScaleMode(nextMode: PhaseOnePriceScaleMode): void {
    if (chart === null) return;
    const current = chart.priceScale().getOptions?.()?.mode ?? priceScaleState.mode;
    const resolved: PhaseOnePriceScaleMode = current === nextMode ? "normal" : nextMode;
    chart.priceScale().applyOptions({ mode: resolved });
  }

  function toggleAutoScale(): void {
    if (chart === null) return;
    const currentAuto = chart.priceScale().getOptions?.()?.autoScale ?? priceScaleState.autoScale;
    chart.priceScale().applyOptions({ autoScale: !currentAuto });
  }

  function toggleInvertScale(): void {
    if (chart === null) return;
    const currentInv = chart.priceScale().getOptions?.()?.invertScale ?? priceScaleState.invertScale;
    chart.priceScale().applyOptions({ invertScale: !currentInv });
  }

  function resetChartViewport(): void {
    if (chart === null) return;
    closeFloatingMenus();
    chart.timeScale().resetView?.();
    const len = activeDataLength;
    if (len > 0) {
      const lastLogical = len - 1;
      const visibleBars = resolvePhaseOneMarketChartDisplayMode(model) === "intraday-timeshare"
        ? Math.max(42, Math.min(240, len))
        : Math.max(42, Math.min(84, len));
      setVisibleLogicalRange({
        from: Math.max(-0.5, lastLogical - visibleBars + 1 - 0.5),
        to: lastLogical + 6.5,
      });
    }
    chart.priceScale().applyOptions({ autoScale: true });
  }

  function toggleSessionBreaks(): void {
    const next = !effectiveSessionBreaks;
    if (onDisplayOptionToggle) {
      onDisplayOptionToggle("sessionBreaks", next);
    } else {
      localSessionBreaksOverride = next;
    }
  }

  function toggleCountdown(): void {
    const next = !effectiveCountdown;
    if (onDisplayOptionToggle) {
      onDisplayOptionToggle("countdown", next);
    } else {
      localCountdownOverride = next;
    }
  }

  function handleCanvasHostContextMenu(event: MouseEvent): void {
    if (!enableContextMenu || activeDataLength === 0 || canvasHost === undefined) {
      return;
    }
    event.preventDefault();
    plusMenuOpen = false;
    plusMenuFrozenPrice = null;
    const rect = canvasHost.getBoundingClientRect();
    const rawX = event.clientX - rect.left;
    const rawY = event.clientY - rect.top;
    const menuWidth = 224;
    const menuHeight = 310;
    const x = Math.max(6, Math.min(rawX, Math.max(6, rect.width - menuWidth - 6)));
    const y = Math.max(6, Math.min(rawY, Math.max(6, rect.height - menuHeight - 6)));
    const price = lastHoverPrice?.price ?? model.bars.at(-1)?.close ?? model.intradayTimeshare?.points.at(-1)?.price ?? null;
    contextMenu = {
      open: true,
      x,
      y,
      price,
      formattedPrice: price === null ? "--" : formatDisplayPrice(price),
      time: lastHoverPrice?.time ?? null,
      paneIndex: lastHoverPrice?.paneIndex ?? 0,
    };
  }

  function handlePlusButtonClick(event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();
    if (lastHoverPrice === null) {
      return;
    }
    contextMenu = { ...contextMenu, open: false };
    if (plusMenuOpen) {
      plusMenuOpen = false;
      plusMenuFrozenPrice = null;
      return;
    }
    const hostHeight = canvasHost?.clientHeight ?? 320;
    const topInset = model.chartOptions?.layout?.plotInsets?.top ?? 12;
    const topPx = Math.max(8, Math.min(lastHoverPrice.plotY + topInset - 14, Math.max(8, hostHeight - 136)));
    plusMenuFrozenPrice = {
      price: lastHoverPrice.price,
      formattedPrice: lastHoverPrice.formattedPrice,
      time: lastHoverPrice.time,
      paneIndex: lastHoverPrice.paneIndex,
      topPx,
    };
    plusMenuOpen = true;
  }

  type ReadoutState = {
    time: string;
    open: string;
    high: string;
    low: string;
    close: string;
    price: string;
    averagePrice: string;
    volume: string;
  };
  type MarkerTooltipState = {
    label: string;
    detail: string;
    color?: string;
  };

  function createEmptyReadout(): ReadoutState {
    return {
      time: "--",
      open: "--",
      high: "--",
      low: "--",
      close: "--",
      price: "--",
      averagePrice: "--",
      volume: "--",
    };
  }

  function createLatestBarReadout(): ReadoutState {
    const formatPrice = (v: number) =>
      formatPriceAxisLabel(v, model.priceFormatter ?? null);
    const formatTime = (t: number) =>
      formatTimeAxisLabel(t, model.timeFormatter ?? null);
    if (resolvePhaseOneMarketChartDisplayMode(model) === "intraday-timeshare") {
      const lastPt = model.intradayTimeshare?.points.at(-1);
      if (!lastPt) {
        return createEmptyReadout();
      }
      return {
        time: formatTime(lastPt.time),
        open: "--",
        high: "--",
        low: "--",
        close: "--",
        price: formatPrice(lastPt.price),
        averagePrice:
          lastPt.averagePrice === undefined ? "--" : formatPrice(lastPt.averagePrice),
        volume:
          lastPt.volume === undefined ? "--" : formatVolumeAxisLabel(lastPt.volume),
      };
    }
    const lastBar = model.bars.at(-1);
    if (!lastBar) {
      return createEmptyReadout();
    }
    const vol = findVolumeAtTime(model.volume ?? [], lastBar.time);
    return {
      time: formatTime(lastBar.time),
      open: formatPrice(lastBar.open),
      high: formatPrice(lastBar.high),
      low: formatPrice(lastBar.low),
      close: formatPrice(lastBar.close),
      price: formatPrice(lastBar.close),
      averagePrice: "--",
      volume: vol === null ? "--" : formatVolumeAxisLabel(vol),
    };
  }

  let readout = $state({
    ...createEmptyReadout(),
  });
  let readoutTooltip = $state({
    visible: false,
    x: 0,
    y: 0,
  });
  let markerTooltip = $state<MarkerTooltipState | null>(null);
  const layout = $derived(normalizePhaseOneMarketChartSurfaceLayout({ chrome, density, readoutPosition, rightDockMode }));
  const readoutMode = $derived(resolvePhaseOneMarketChartReadoutMode(model));
  const activeDataLength = $derived(resolvePhaseOneMarketChartActiveDataLength(model));
  const resolvedMarkers = $derived(resolvePhaseOneMarketChartSurfaceMarkers(model));
  const resolvedPriceLines = $derived(resolvePhaseOneMarketChartPriceLines(model));
  const primaryMarkerGeometryByKey = $derived.by(() => {
    const map = new Map<string, (typeof markerGeometrySnapshot.markers)[number]>();
    for (const geometry of markerGeometrySnapshot.markers) {
      if (geometry.paneId === "primary") {
        map.set(`${geometry.markerId}:${geometry.time}`, geometry);
      }
    }
    return map;
  });
  const visibleMarkers = $derived(
    resolvedMarkers.filter((marker) => primaryMarkerGeometryByKey.has(`${marker.markerId}:${marker.time}`)),
  );
  const keyboardMarkers = $derived(orderedKeyboardMarkerTargets(visibleMarkers));

  function destroyChart(): void {
    teardownCrosshair?.();
    teardownCrosshair = null;
    // A replacement chart owns a fresh geometry stream. Clear the old stream
    // synchronously because the new engine correctly keeps its initial empty
    // snapshot silent, and therefore cannot retract stale DOM on our behalf.
    markerGeometrySnapshot = Object.freeze({
      revision: markerGeometrySnapshot.revision + 1,
      markers: Object.freeze([]),
    });
    chart?.destroy();
    chart = null;
    candleSeries = null;
    overlaySeriesById.clear();
    timesharePriceSeries = null;
    timeshareAverageSeries = null;
    timeshareBaselineSeries = null;
    volumeSeries = null;
    indicatorSeries = [];
    activePriceLineHandlesById.clear();
    activePriceLineTarget = null;
    activeDrawingHandlesById.clear();
    selectedDrawingExternalId = null;
    lastAppliedSelectedDrawingProp = undefined;
    paneOverlayFrames = [];
    activeGenerationAxisReady = false;
    lastMainSeriesTitle = "";
    lastAppliedBars = null;
    lastAppliedVolume = null;
    lastAppliedIndicatorData = [];
    lastAppliedMarkersRef = null;
    lastAppliedMarkersSignature = null;
    lastAppliedPriceLinesRef = null;
    lastAppliedPriceLinesSignature = null;
    lastAppliedDrawingsRef = null;
    lastAppliedDrawingsSignature = null;
    lastAppliedMagnetMode = undefined;
    lastAppliedSyncedCrosshairTime = undefined;
    lastEmittedCrosshairKey = "";
    lastAppliedPriceFormatter = undefined;
    lastAppliedVisiblePriceRangeKey = null;
    lastAppliedTimeFormatter = undefined;
    lastAppliedDisplaySignature = null;
    lastAppliedBandFillsRef = null;
    lastAppliedBgBandsRef = null;
    lastAppliedBarColorsRef = null;
    lastAppliedTradeConnectorsRef = null;
    lastAppliedVolumeProfileRef = undefined;
    lastAppliedFootprintBarsRef = null;
    lastAppliedBandFillsSig = "";
    lastAppliedBgBandsSig = "";
    lastAppliedBarColorsSig = "";
    lastAppliedTradeConnectorsSig = "";
    lastAppliedVolumeProfileSig = "";
    lastAppliedFootprintBarsSig = "";
    lastAppliedStrategyDecorSignature = null;
    lastAppliedChartTypeOptionsSignature = null;
    lastCountdownSent = null;
    lastAppliedPropScaleMode = undefined;
    lastAppliedPropInvertScale = undefined;
  }

  function clearActiveDrawings(): void {
    for (const entry of activeDrawingHandlesById.values()) {
      entry.handle.remove();
    }
    activeDrawingHandlesById.clear();
  }

  function applyModelMagnetMode(): void {
    if (chart === null || model.magnetMode === undefined) {
      return;
    }
    if (model.magnetMode === lastAppliedMagnetMode) {
      return;
    }
    lastAppliedMagnetMode = model.magnetMode;
    chart.applyOptions({
      drawings: {
        magnetMode: model.magnetMode,
        magnetEnabled: model.magnetMode !== "off",
      },
    });
  }

  function applyModelSyncedCrosshair(): void {
    if (chart === null) {
      return;
    }
    const nextTime = model.syncedCrosshairTime ?? null;
    if (nextTime === lastAppliedSyncedCrosshairTime) {
      return;
    }
    lastAppliedSyncedCrosshairTime = nextTime;
    chart.applyOptions({
      display: {
        syncedCrosshairTime: nextTime,
      },
    });
  }

  function syncDrawings(): void {
    const rawDrawings = model.drawings ?? null;
    if (rawDrawings !== null && rawDrawings === lastAppliedDrawingsRef && chart !== null) {
      return;
    }
    const drawings = resolvePhaseOneMarketChartDrawings(model);
    const signature = computeSurfaceDrawingsSignature(drawings);
    lastAppliedDrawingsRef = rawDrawings;
    if (signature === lastAppliedDrawingsSignature) {
      return;
    }
    lastAppliedDrawingsSignature = signature;
    if (chart === null) {
      clearActiveDrawings();
      return;
    }
    const fallbackPrice =
      model.bars.at(-1)?.close ?? model.intradayTimeshare?.points.at(-1)?.price ?? 0;
    const nextIds = new Set(drawings.map((drawing) => drawing.id));
    for (const [id, entry] of [...activeDrawingHandlesById.entries()]) {
      if (!nextIds.has(id)) {
        entry.handle.remove();
        activeDrawingHandlesById.delete(id);
      }
    }
    for (const drawing of drawings) {
      const spec = buildEngineDrawingSpecFromSurface(drawing, fallbackPrice, {
        primary: visualTheme.colors.primarySeries,
        secondary: visualTheme.colors.secondarySeries,
      });
      const existing = activeDrawingHandlesById.get(drawing.id);
      if (existing !== undefined && existing.engineKind === spec.engineKind) {
        existing.handle.applyOptions(spec.options as never);
        continue;
      }
      if (existing !== undefined) {
        existing.handle.remove();
        activeDrawingHandlesById.delete(drawing.id);
      }
      if (spec.engineKind === "horizontal-line") {
        const handle = chart.addHorizontalLineDrawing(undefined, spec.options);
        activeDrawingHandlesById.set(drawing.id, { engineKind: "horizontal-line", handle });
      } else {
        const handle = chart.addTrendLineDrawing(undefined, spec.options);
        activeDrawingHandlesById.set(drawing.id, { engineKind: "trend-line", handle });
      }
    }
    if (selectedDrawingExternalId !== null && !activeDrawingHandlesById.has(selectedDrawingExternalId)) {
      selectedDrawingExternalId = null;
    }
  }

  function clearActivePriceLines(): void {
    for (const entry of activePriceLineHandlesById.values()) {
      entry.handle.remove();
    }
    activePriceLineHandlesById.clear();
    activePriceLineTarget = null;
  }

  function syncPriceLines(target: PhaseOneMainSeriesApi | PhaseOneLineSeriesApi | null): void {
    const rawLines = model.priceLines ?? null;
    if (
      rawLines !== null &&
      rawLines === lastAppliedPriceLinesRef &&
      target === activePriceLineTarget
    ) {
      return;
    }
    if (target !== activePriceLineTarget) {
      clearActivePriceLines();
      lastAppliedPriceLinesSignature = null;
    }
    const lines = resolvePhaseOneMarketChartPriceLines(model);
    const signature = lines
      .map(
        (line) =>
          `${line.id}:${line.price}:${line.title ?? ""}:${line.color ?? ""}:${line.lineWidth ?? ""}:${line.lineStyle ?? ""}:${line.kind ?? ""}`,
      )
      .join("|");
    lastAppliedPriceLinesRef = rawLines;
    if (signature === lastAppliedPriceLinesSignature && target === activePriceLineTarget) {
      return;
    }
    lastAppliedPriceLinesSignature = signature;
    if (target === null) {
      clearActivePriceLines();
      return;
    }
    activePriceLineTarget = target;
    const nextIds = new Set(lines.map((line) => line.id));
    for (const [id, entry] of [...activePriceLineHandlesById.entries()]) {
      if (!nextIds.has(id)) {
        entry.handle.remove();
        activePriceLineHandlesById.delete(id);
      }
    }
    for (const line of lines) {
      const defaultColor =
        line.kind === "position"
          ? visualTheme.colors.warning
          : line.kind === "order"
            ? visualTheme.colors.info
            : line.kind === "limit"
              ? visualTheme.colors.mutedText
              : visualTheme.colors.primarySeries;
      const color = line.color ?? defaultColor;
      const lineWidth = line.lineWidth ?? 1;
      const lineSig = `${line.price}:${line.title ?? ""}:${color}:${lineWidth}:${line.lineStyle ?? ""}`;
      const existing = activePriceLineHandlesById.get(line.id);
      if (existing !== undefined) {
        if (existing.sig !== lineSig) {
          existing.handle.applyOptions({
            price: line.price,
            color,
            lineWidth,
            lineStyle: line.lineStyle,
            title: line.title,
          });
          existing.sig = lineSig;
        }
        continue;
      }
      const handle = target.createPriceLine({
        price: line.price,
        color,
        lineWidth,
        lineStyle: line.lineStyle,
        title: line.title,
      });
      activePriceLineHandlesById.set(line.id, { handle, sig: lineSig });
    }
  }

  function syncOverlaySeries(forceFullPrecomputed: boolean): boolean {
    if (chart === null || resolvePhaseOneMarketChartDisplayMode(model) !== "candlestick") {
      return false;
    }
    let mutated = false;
    const overlayLines = resolvePhaseOneMarketChartOverlayLines(model);
    const nextIds = new Set(overlayLines.map((line) => line.id));
    for (const [id, entry] of [...overlaySeriesById.entries()]) {
      if (!nextIds.has(id)) {
        chart.removeSeries(entry.series);
        overlaySeriesById.delete(id);
        mutated = true;
      }
    }
    for (const line of overlayLines) {
      const title = line.label || line.id;
      const color = line.color ?? visualTheme.colors.primarySeries;
      const lineWidth = line.lineWidth ?? 1;
      const plotStyle = line.plotStyle ?? "line";
      const lineStyle = line.lineStyle ?? "solid";
      const styleSig = `${title}:${color}:${lineWidth}:${plotStyle}:${lineStyle}`;
      let entry = overlaySeriesById.get(line.id);
      if (entry === undefined) {
        const series = chart.addOverlaySeries();
        series.applyOptions({ title, color, lineWidth, plotStyle, lineStyle });
        entry = { series, styleSig, lastData: null };
        overlaySeriesById.set(line.id, entry);
        mutated = true;
      } else if (entry.styleSig !== styleSig) {
        entry.series.applyOptions({ title, color, lineWidth, plotStyle, lineStyle });
        entry.styleSig = styleSig;
      }
      if (entry.lastData !== line.data) {
        if (!forceFullPrecomputed && canTailUpdateSeries(entry.lastData, line.data)) {
          entry.series.update(line.data[line.data.length - 1]!);
        } else {
          entry.series.setData(line.data);
          mutated = true;
        }
        entry.lastData = line.data;
      }
    }
    return mutated;
  }

  function currentDataIdentityKey(): string | undefined {
    return typeof dataIdentity?.key === "string" && dataIdentity.key.trim() !== "" ? dataIdentity.key : undefined;
  }

  function invalidateMountLifecycleGeneration(): void {
    // The old opaque token remains minted so a late host command receives one
    // truthful superseded terminal fact instead of becoming valid after reuse.
    activeMountLifecycleReceipt = null;
    activeGenerationAxisReady = false;
    mountGeneration += 1;
    pointerCycle = null;
  }

  function markerPositionStyle(marker: (typeof resolvedMarkers)[number]): string {
    const geometry = primaryMarkerGeometryByKey.get(`${marker.markerId}:${marker.time}`);
    return geometry === undefined
      ? "display: none;"
      : `left: ${geometry.x - 12}px; top: ${geometry.y - 12}px;`;
  }

  function markerAccessibleLabel(marker: (typeof resolvedMarkers)[number]): string {
    const time = model.timeFormatter?.(marker.time) ?? String(marker.time);
    return [time, marker.text?.trim(), marker.tooltip?.trim()].filter(Boolean).join(" · ");
  }

  function emitMarkerActivation(marker: (typeof resolvedMarkers)[number], inputKind: "pointer" | "keyboard"): void {
    const current = visibleMarkers.find((candidate) => candidate.markerId === marker.markerId && candidate.time === marker.time);
    const identityKey = currentDataIdentityKey();
    const receipt = activeMountLifecycleReceipt;
    if (!current || !mounted || chart === null || !activeGenerationAxisReady || identityKey === undefined || receipt === null) return;
    const identity = Object.freeze({ key: identityKey });
    onMarkerActivate?.(Object.freeze({ markerId: current.markerId, time: current.time, dataIdentity: identity, mountLifecycleReceipt: receipt, inputKind }));
  }

  function markerElements(): readonly HTMLButtonElement[] {
    return canvasHost === undefined ? [] : [...canvasHost.querySelectorAll<HTMLButtonElement>("[data-phase-one-market-marker-target]")];
  }

  function focusMarker(markerId: string): void {
    activeKeyboardMarkerId = markerId;
    markerElements().find((element) => element.dataset.markerId === markerId)?.focus({ preventScroll: true });
  }

  function handleMarkerPointerDown(event: PointerEvent, markerId: string): void {
    if (event.button !== 0) { markerPointerDown = null; return; }
    markerPointerDown = { markerId, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function handleMarkerPointerClick(event: MouseEvent): void {
    const down = markerPointerDown;
    markerPointerDown = null;
    if (event.button !== 0 || !down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 4) return;
    const targets = markerElements().flatMap((element, inputIndex) => {
      const marker = resolvedMarkers.find((candidate) => candidate.markerId === element.dataset.markerId);
      if (!marker) return [];
      const rect = element.getBoundingClientRect();
      return [{ marker, inputIndex, centerX: rect.left + rect.width / 2, centerY: rect.top + rect.height / 2 }];
    });
    const modelSignature = visibleMarkers.map((marker) => `${marker.markerId}:${marker.time}`).join("|");
    const signature = `${event.clientX}:${event.clientY}:${modelSignature}:${currentDataIdentityKey() ?? ""}:${mountGeneration}:${markerGeometrySnapshot.revision}`;
    const resolved = resolvePointerMarkerActivation(targets, { x: event.clientX, y: event.clientY }, signature, pointerCycle);
    pointerCycle = resolved.cycle;
    if (resolved.target) emitMarkerActivation(resolved.target.marker, "pointer");
  }

  function handleMarkerKeydown(event: KeyboardEvent, marker: (typeof resolvedMarkers)[number]): void {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); emitMarkerActivation(marker, "keyboard"); return; }
    if (event.key === "Escape") { event.preventDefault(); canvasHost?.focus({ preventScroll: true }); return; }
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = moveKeyboardMarker(keyboardMarkers, marker.markerId, event.key as "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End");
    if (next) focusMarker(next.markerId);
  }

  function publishReadyMountLifecycleGeneration(): void {
    if (!mounted || chart === null || activeGenerationAxisReady || currentDataIdentityKey() === undefined) {
      return;
    }
    const receipt = mintPhaseOneMarketChartMountLifecycleReceipt();
    activeMountLifecycleReceipt = receipt;
    activeGenerationAxisReady = true;
    // Axis data and the ordinary auto-fit decision have completed before this
    // callback. The host can now safely issue a command for this generation.
    onMountLifecycleReceipt?.(receipt);
  }

  function consumeTimeFocusCommand(): void {
    if (timeFocusCommand === null) return;
    const completion = consumePhaseOneMarketChartTimeFocusCommand(timeFocusCommand, {
      mounted,
      receipt: activeMountLifecycleReceipt,
      dataIdentity,
      chart,
      axisReady: activeGenerationAxisReady,
    });
    // The coordinator records terminal state before this callback. A host may
    // synchronously replace model, identity, or command without replaying it.
    if (completion !== null) onTimeFocusCompletion?.(completion);
  }

  function resizeChart(): void {
    if (chart === null || canvasHost === undefined) {
      return;
    }
    const width = Math.max(0, Math.floor(canvasHost.clientWidth));
    const height = Math.max(0, Math.floor(canvasHost.clientHeight));
    if (width > 0 && height > 0) {
      chart.resize(width, height);
      refreshPaneOverlayFrames();
    }
  }

  function applyModelPriceFormatter(): void {
    const nextFormatter = model.priceFormatter ?? null;
    if (lastAppliedPriceFormatter === nextFormatter) {
      return;
    }
    lastAppliedPriceFormatter = nextFormatter;
    chart?.priceScale().applyOptions({
      priceFormatter: nextFormatter,
    });
  }

  function applyModelPriceRange(): void {
    const range = model.visiblePriceRange ?? null;
    const rangeKey = range === null ? "null" : `${range.minValue}:${range.maxValue}`;
    if (lastAppliedVisiblePriceRangeKey === rangeKey) {
      return;
    }
    lastAppliedVisiblePriceRangeKey = rangeKey;
    chart?.priceScale().setVisibleRange(range);
  }

  function applyModelTimeFormatter(): void {
    const nextFormatter = model.timeFormatter ?? null;
    if (lastAppliedTimeFormatter === nextFormatter) {
      return;
    }
    lastAppliedTimeFormatter = nextFormatter;
    chart?.timeScale().applyOptions({
      tickMarkFormatter: nextFormatter,
    });
  }

  const RSI_PANE_PATTERN = /\brsi\b|rsi\s*\(|^rsi\d/i;
  const DEFAULT_RSI_BANDS: readonly PhaseOnePaneReferenceBand[] = Object.freeze([
    Object.freeze({ upper: 70, lower: 30, midline: 50 }),
  ]);

  function buildPaneReferenceBandsMap(): Record<number, readonly PhaseOnePaneReferenceBand[]> {
    const map: Record<number, readonly PhaseOnePaneReferenceBand[]> = {};
    let paneIdx = resolveEffectiveVolumeVisible() ? 2 : 1;
    for (const pane of resolveEffectiveIndicatorPanes()) {
      if (pane.referenceBands !== undefined) {
        map[paneIdx] = pane.referenceBands;
      } else if (
        RSI_PANE_PATTERN.test(pane.id) ||
        RSI_PANE_PATTERN.test(pane.title) ||
        pane.series.some((s) => RSI_PANE_PATTERN.test(s.label) || RSI_PANE_PATTERN.test(s.id))
      ) {
        map[paneIdx] = DEFAULT_RSI_BANDS;
      }
      paneIdx += 1;
    }
    return map;
  }

  function applyModelDisplayOptions(): void {
    if (chart === null) {
      return;
    }
    const lastBar = model.bars.at(-1);
    const computedCountdown = effectiveCountdown && lastBar !== undefined
      ? formatBarCountdown(lastBar.time, model.timeframeSeconds ?? null)
      : null;
    const paneReferenceBands = buildPaneReferenceBandsMap();
    const bandsSig = Object.entries(paneReferenceBands)
      .map(([idx, bands]) => `${idx}:${bands.map((b) => `${b.upper}/${b.lower}/${b.midline ?? ""}`).join(",")}`)
      .join(";");
    const sig = [
      effectiveSessionBreaks ? "1" : "0",
      effectiveLastPriceLine ? "1" : "0",
      effectiveCountdown ? "1" : "0",
      model.timeframeSeconds ?? "null",
      computedCountdown ?? "",
      bandsSig,
    ].join("|");
    if (sig === lastAppliedDisplaySignature) {
      return;
    }
    lastAppliedDisplaySignature = sig;
    lastCountdownSent = computedCountdown;
    chart.applyOptions({
      display: {
        showSessionBreaks: effectiveSessionBreaks,
        showLastPriceLine: effectiveLastPriceLine,
        showCountdown: effectiveCountdown,
        timeframeSeconds: model.timeframeSeconds ?? null,
        countdownText: computedCountdown,
        paneReferenceBands,
      },
    });
  }

  function applyModelStrategyDecorations(): void {
    if (chart === null) {
      return;
    }
    const bandFills = model.bandFills ?? [];
    const bgBands = model.bgBands ?? [];
    const barColors = model.barColors ?? [];
    const tradeConnectors = model.tradeConnectors ?? [];
    const volumeProfile = model.volumeProfile ?? null;
    const footprintBars = model.footprintBars ?? [];

    if (
      lastAppliedStrategyDecorSignature !== null &&
      bandFills === lastAppliedBandFillsRef &&
      bgBands === lastAppliedBgBandsRef &&
      barColors === lastAppliedBarColorsRef &&
      tradeConnectors === lastAppliedTradeConnectorsRef &&
      volumeProfile === lastAppliedVolumeProfileRef &&
      footprintBars === lastAppliedFootprintBarsRef
    ) {
      return;
    }

    if (bandFills !== lastAppliedBandFillsRef) {
      lastAppliedBandFillsRef = bandFills;
      lastAppliedBandFillsSig = bandFills
        .map(
          (b) =>
            `${b.id}:${b.upperColor ?? ""}:${b.lowerColor ?? ""}:${b.opacity ?? ""}:${b.data.length}:${b.data.at(-1)?.time ?? ""}:${b.data.at(-1)?.upper ?? ""}`,
        )
        .join(",");
    }
    if (bgBands !== lastAppliedBgBandsRef) {
      lastAppliedBgBandsRef = bgBands;
      lastAppliedBgBandsSig = bgBands
        .map((b) => `${b.id}:${b.startTime}:${b.endTime}:${b.color}:${b.opacity ?? ""}`)
        .join(",");
    }
    if (barColors !== lastAppliedBarColorsRef) {
      lastAppliedBarColorsRef = barColors;
      lastAppliedBarColorsSig =
        barColors.length > 0
          ? `${barColors.length}:${barColors[0]?.time}:${barColors[0]?.color}:${barColors.at(-1)?.time}:${barColors.at(-1)?.color}`
          : "";
    }
    if (tradeConnectors !== lastAppliedTradeConnectorsRef) {
      lastAppliedTradeConnectorsRef = tradeConnectors;
      lastAppliedTradeConnectorsSig = tradeConnectors
        .map((c) => `${c.id}:${c.entryTime}:${c.exitTime}:${c.pnl ?? ""}:${c.color ?? ""}`)
        .join(",");
    }
    if (volumeProfile !== lastAppliedVolumeProfileRef) {
      lastAppliedVolumeProfileRef = volumeProfile;
      lastAppliedVolumeProfileSig = computeVolumeProfileDecorationSignature(volumeProfile);
    }
    if (footprintBars !== lastAppliedFootprintBarsRef) {
      lastAppliedFootprintBarsRef = footprintBars;
      // N-18: Hash full IEEE-754 float64 bits for bar + per-level prices/bid/ask/delta/imbalance/POC
      // so sub-0.01 ticks, delta sign flips, and live forming-bar updates always invalidate Canvas cache.
      lastAppliedFootprintBarsSig = computeFootprintDecorationSignature(footprintBars);
    }

    const sig = [
      lastAppliedBandFillsSig,
      lastAppliedBgBandsSig,
      lastAppliedBarColorsSig,
      lastAppliedTradeConnectorsSig,
      lastAppliedVolumeProfileSig,
      lastAppliedFootprintBarsSig,
    ].join("||");
    if (sig === lastAppliedStrategyDecorSignature) {
      return;
    }
    lastAppliedStrategyDecorSignature = sig;
    chart.applyOptions({
      display: {
        bandFills,
        bgBands,
        barColors,
        tradeConnectors,
        volumeProfile,
        footprintBars,
      },
    });
  }

  function applyModelChartTypeOptions(): void {
    if (candleSeries === null) {
      return;
    }
    const opts = model.chartTypeOptions;
    const precomputed = Boolean(model.precomputedMainSeries);
    const sig = `${precomputed ? "pre" : "raw"}|${opts ? JSON.stringify(opts) : ""}`;
    if (sig === lastAppliedChartTypeOptionsSignature) {
      return;
    }
    lastAppliedChartTypeOptionsSignature = sig;
    candleSeries.applyOptions({
      ...(opts ?? {}),
      precomputedData: precomputed,
    } as never);
  }

  function applyModelScaleProps(): void {
    if (chart === null) {
      return;
    }
    const patch: { mode?: PhaseOnePriceScaleMode; invertScale?: boolean } = {};
    if (model.priceScaleMode !== undefined && model.priceScaleMode !== lastAppliedPropScaleMode) {
      lastAppliedPropScaleMode = model.priceScaleMode;
      patch.mode = model.priceScaleMode;
    }
    if (model.invertScale !== undefined && model.invertScale !== lastAppliedPropInvertScale) {
      lastAppliedPropInvertScale = model.invertScale;
      patch.invertScale = model.invertScale;
    }
    if (patch.mode !== undefined || patch.invertScale !== undefined) {
      chart.priceScale().applyOptions(patch);
    }
  }

  function applyModelPriceScale(): void {
    applyModelPriceFormatter();
    applyModelPriceRange();
    applyModelScaleProps();
  }

  function resolveModelRangeKey(): string {
    return [
      resolvePhaseOneMarketChartDisplayMode(model),
      model.symbol,
      model.timeframeLabel,
      model.virtualRange?.enabled === true ? "vr:1" : "vr:0",
    ].join("|");
  }

  function shouldAutoFitData(): boolean {
    const modelRangeKey = resolveModelRangeKey();
    if (model.virtualRange?.preserveVisibleRangeOnDataUpdate !== true) {
      lastAutoRangeModelKey = modelRangeKey;
      return true;
    }
    if (lastAutoRangeModelKey !== modelRangeKey) {
      lastAutoRangeModelKey = modelRangeKey;
      return true;
    }
    return chart?.timeScale().getVisibleLogicalRange() === null;
  }

  export function setVisibleLogicalRange(range: PhaseOneMarketChartSurfaceLogicalRange): void {
    chart?.timeScale().setVisibleLogicalRange(range);
    scheduleVirtualRangeReport();
  }

  export function getVisibleLogicalRange(): PhaseOneMarketChartSurfaceLogicalRange | null {
    return chart?.timeScale().getVisibleLogicalRange() ?? null;
  }

  export function resetViewport(): void {
    resetChartViewport();
  }

  export function focusTime(time: number, options: MarketChartFocusOptions = {}): boolean {
    if (!Number.isFinite(time)) {
      return false;
    }
    const sec = Math.abs(time) > 1e11 ? Math.floor(time / 1000) : time;
    const maxDistance = options?.maxDistance ?? 86_400 * 30;
    const visibleBars = Math.max(4, options?.visibleBars ?? 40);
    const anchorRatio = Math.min(0.95, Math.max(0.05, options?.anchorRatio ?? 0.5));
    const paddingBeforeBars =
      options?.paddingBeforeBars ?? Math.max(1, Math.round(visibleBars * anchorRatio));
    const paddingAfterBars =
      options?.paddingAfterBars ?? Math.max(1, Math.round(visibleBars * (1 - anchorRatio)));
    const request: PhaseOneTimeFocusRequest = {
      time: sec,
      maxDistance,
      paddingBeforeBars,
      paddingAfterBars,
    };
    if (chart === null || activeDataLength <= 0) {
      pendingImperativeFocus = request;
      return false;
    }
    pendingImperativeFocus = null;
    const result = chart.timeScale().focusTime(request);
    scheduleVirtualRangeReport();
    return result.kind === "exact" || result.kind === "nearest";
  }

  function flushPendingImperativeFocus(): void {
    if (pendingImperativeFocus === null || chart === null || activeDataLength <= 0) {
      return;
    }
    const request = pendingImperativeFocus;
    pendingImperativeFocus = null;
    chart.timeScale().focusTime(request);
    scheduleVirtualRangeReport();
  }

  function reportVirtualRangeIfChanged(): void {
    if (chart === null || onVirtualRangeChange === undefined) {
      return;
    }
    const virtualRange = resolvePhaseOneMarketChartVirtualRange(
      chart.timeScale().getVisibleLogicalRange(),
      activeDataLength,
      model.virtualRange,
    );
    if (virtualRange === null) {
      return;
    }
    const signature = [
      virtualRange.from.toFixed(3),
      virtualRange.to.toFixed(3),
      virtualRange.dataLength,
      virtualRange.nearStart ? "start" : "",
      virtualRange.nearEnd ? "end" : "",
    ].join("|");
    if (signature === lastVirtualRangeSignature) {
      return;
    }
    lastVirtualRangeSignature = signature;
    onVirtualRangeChange(virtualRange);
  }

  function scheduleVirtualRangeReport(): void {
    if (typeof requestAnimationFrame !== "function") {
      reportVirtualRangeIfChanged();
      return;
    }
    requestAnimationFrame(() => {
      reportVirtualRangeIfChanged();
    });
  }

  function startVirtualRangeMonitor(frameCount = 16): void {
    virtualRangeMonitorRemaining = Math.max(virtualRangeMonitorRemaining, frameCount);
    if (virtualRangeMonitorFrame !== null || typeof requestAnimationFrame !== "function") {
      return;
    }
    const tick = () => {
      virtualRangeMonitorFrame = null;
      reportVirtualRangeIfChanged();
      virtualRangeMonitorRemaining -= 1;
      if (virtualRangeMonitorRemaining > 0) {
        virtualRangeMonitorFrame = requestAnimationFrame(tick);
      }
    };
    virtualRangeMonitorFrame = requestAnimationFrame(tick);
  }

  function panLogicalRange(deltaBars: number): void {
    const range = chart?.timeScale().getVisibleLogicalRange();
    if (range === undefined || range === null || !Number.isFinite(deltaBars) || deltaBars === 0) {
      return;
    }
    setVisibleLogicalRange({
      from: range.from + deltaBars,
      to: range.to + deltaBars,
    });
  }

  function zoomLogicalRange(direction: "in" | "out"): void {
    const range = chart?.timeScale().getVisibleLogicalRange();
    if (range === undefined || range === null) {
      return;
    }
    const width = Math.max(6, range.to - range.from);
    const nextWidth = direction === "in" ? Math.max(6, width / 1.18) : width * 1.18;
    const center = (range.from + range.to) / 2;
    setVisibleLogicalRange({
      from: center - nextWidth / 2,
      to: center + nextWidth / 2,
    });
  }

  function handleCanvasHostPointerDown(): void {
    closeFloatingMenus();
    canvasHost?.focus({ preventScroll: true });
    startVirtualRangeMonitor();
  }

  function handleCanvasHostPointerUp(): void {
    refreshPaneOverlayFrames();
  }

  function handleCanvasHostClickCapture(event: MouseEvent): void {
    lastClickModifiers = {
      shiftKey: Boolean(event.shiftKey),
      ctrlOrMetaKey: Boolean(event.ctrlKey || event.metaKey),
    };
  }

  function handleCanvasHostWheel(event: WheelEvent): void {
    if (model.virtualRange?.enabled !== true) {
      return;
    }
    // Horizontal trackpad scroll pans the viewport; vertical wheel zooms naturally via chart canvas.
    const isHorizontalPan = Math.abs(event.deltaX) > Math.abs(event.deltaY) && Math.abs(event.deltaX) > 0;
    if (isHorizontalPan) {
      event.preventDefault();
      event.stopPropagation();
      const range = chart?.timeScale().getVisibleLogicalRange();
      if (range === undefined || range === null) {
        return;
      }
      const width = Math.max(1, range.to - range.from + 1);
      const deltaBars = Math.sign(event.deltaX) * Math.max(1, Math.round(width * 0.08));
      panLogicalRange(deltaBars);
      startVirtualRangeMonitor(10);
      return;
    }
    // Let the chart canvas perform cursor-anchored zoom, then monitor virtual-range edges.
    startVirtualRangeMonitor(10);
  }

  function handleCanvasHostKeydown(event: KeyboardEvent): void {
    const hasFloatingMenu = contextMenu.open || plusMenuOpen;
    if (event.key === "Escape" && hasFloatingMenu) {
      event.preventDefault();
      closeFloatingMenus();
      return;
    }
    if (event.key === "Tab" && !event.shiftKey && keyboardMarkers.length > 0) {
      event.preventDefault();
      focusMarker(activeKeyboardMarkerId ?? keyboardMarkers[0]!.markerId);
      return;
    }
    if (model.virtualRange?.enabled !== true) {
      return;
    }
    const range = chart?.timeScale().getVisibleLogicalRange();
    if (range === undefined || range === null) {
      return;
    }
    const width = Math.max(1, range.to - range.from + 1);
    const step = Math.max(1, Math.round(width * 0.12));
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      panLogicalRange(-step);
      startVirtualRangeMonitor();
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      panLogicalRange(step);
      startVirtualRangeMonitor();
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      zoomLogicalRange("in");
      startVirtualRangeMonitor();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      zoomLogicalRange("out");
      startVirtualRangeMonitor();
    }
  }

  function applyReadout(event: PhaseOneCrosshairMoveEvent): void {
    if (!event.active) {
      readout = createLatestBarReadout();
      if (readoutTooltip.visible) {
        readoutTooltip = { visible: false, x: 0, y: 0 };
      }
      if (markerTooltip !== null) {
        markerTooltip = null;
      }
      if (!plusMenuOpen) {
        lastHoverPrice = null;
      }
      return;
    }
    if (event.point !== null && event.price !== null && Number.isFinite(event.price) && event.paneIndex === 0) {
      lastHoverPrice = {
        price: event.price,
        formattedPrice: formatDisplayPrice(event.price),
        time: event.time,
        paneIndex: event.paneIndex,
        plotY: event.point.y,
      };
    } else if (!plusMenuOpen) {
      lastHoverPrice = null;
    }
    const avgPt = event.time === null
      ? undefined
      : model.intradayTimeshare?.points.find((point) => point.time === event.time)?.averagePrice;
    readout = {
      time: event.formatted.time,
      open: event.formatted.open,
      high: event.formatted.high,
      low: event.formatted.low,
      close: event.formatted.close,
      price: event.formatted.price,
      averagePrice:
        avgPt === undefined
          ? "--"
          : (model.priceFormatter ? model.priceFormatter(avgPt) : avgPt.toFixed(2)),
      volume: resolveReadoutVolume(event),
    };
    readoutTooltip = event.point === null
      ? { visible: false, x: 0, y: 0 }
      : { visible: true, x: event.point.x, y: event.point.y };
    markerTooltip = resolveMarkerTooltip(event);
  }

  function resolveMarkerTooltip(event: PhaseOneCrosshairMoveEvent): MarkerTooltipState | null {
    if (event.time === null || event.point === null) {
      return null;
    }
    const matched = resolvePhaseOneMarketChartSurfaceMarkers(model).find((marker) =>
      marker.time === event.time && typeof marker.tooltip === "string" && marker.tooltip.trim() !== "",
    );
    if (matched === undefined) {
      return null;
    }
    return {
      label: matched.text?.trim() || "标记",
      detail: matched.tooltip?.trim() ?? "",
      color: matched.color,
    };
  }

  function resolveReadoutVolume(event: PhaseOneCrosshairMoveEvent): string {
    const seriesVolume = event.series.find((entry) => entry.kind === "volume");
    if (seriesVolume !== undefined) {
      return seriesVolume.formattedValue;
    }

    if (event.time === null) {
      return "--";
    }

    const modelVolume = findVolumeAtTime(model.volume ?? [], event.time);
    if (modelVolume !== null) {
      return formatVolumeAxisLabel(modelVolume);
    }

    const timeshareVolume = model.intradayTimeshare?.points.find((point) => point.time === event.time)?.volume;
    return timeshareVolume === undefined ? "--" : formatVolumeAxisLabel(timeshareVolume);
  }

  function findVolumeAtTime(volume: readonly PhaseOneVolumeData[], time: number): number | null {
    const count = volume.length;
    if (count === 0) {
      return null;
    }
    const last = volume[count - 1]!;
    if (last.time === time) {
      return last.value;
    }
    let low = 0;
    let high = count - 1;
    while (low <= high) {
      const mid = (low + high) >>> 1;
      const item = volume[mid]!;
      if (item.time === time) {
        return item.value;
      }
      if (item.time < time) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return null;
  }

  function canTailUpdateSeries<T extends { time: number }>(
    prev: readonly T[] | null,
    next: readonly T[],
  ): boolean {
    if (prev === null || prev.length < 2 || next.length < 2) {
      return false;
    }
    const prevLen = prev.length;
    const nextLen = next.length;
    if (nextLen !== prevLen && nextLen !== prevLen + 1) {
      return false;
    }
    if (prev[0]!.time !== next[0]!.time) {
      return false;
    }
    const prefixEnd = nextLen === prevLen ? prevLen - 2 : prevLen - 1;
    if (prev[prefixEnd]!.time !== next[prefixEnd]!.time) {
      return false;
    }
    const prevTailTime = prev[prevLen - 1]!.time;
    const nextTailTime = next[nextLen - 1]!.time;
    if (nextLen === prevLen && nextTailTime !== prevTailTime) {
      return false;
    }
    if (nextLen === prevLen + 1 && nextTailTime <= prevTailTime) {
      return false;
    }
    if (nextLen <= 64) {
      for (let i = 0; i <= prefixEnd; i += 1) {
        if (prev[i] !== next[i]) {
          const a = prev[i] as Record<string, unknown>;
          const b = next[i] as Record<string, unknown>;
          if (a.time !== b.time || a.close !== b.close || a.value !== b.value) {
            return false;
          }
        }
      }
      return true;
    }
    const mid = prefixEnd >>> 1;
    const checkIndices = [0, mid, prefixEnd];
    for (const idx of checkIndices) {
      if (prev[idx] === next[idx]) continue;
      const a = prev[idx] as Record<string, unknown>;
      const b = next[idx] as Record<string, unknown>;
      if (a.time !== b.time || a.close !== b.close || a.value !== b.value) {
        return false;
      }
    }
    return true;
  }

  function computeMarkersSignature(markers: ReturnType<typeof resolvePhaseOneMarketChartSurfaceMarkers>): string {
    if (markers.length === 0) return "";
    const parts = new Array<string>(markers.length);
    for (let i = 0; i < markers.length; i += 1) {
      const m = markers[i]!;
      parts[i] = `${m.markerId}:${m.time}:${m.position ?? ""}:${m.shape ?? ""}:${m.color ?? ""}:${m.text ?? ""}`;
    }
    return parts.join("|");
  }

  function readoutTooltipStyle(): string {
    const left = Math.max(0, Math.round(readoutTooltip.x + 12));
    const top = Math.max(0, Math.round(readoutTooltip.y + 12));
    return `left: clamp(8px, ${left}px, calc(100% - 132px)); top: clamp(8px, ${top}px, calc(100% - 168px));`;
  }

  function applyChartData(): void {
    if (chart === null) {
      return;
    }

    if (resolvePhaseOneMarketChartDisplayMode(model) === "intraday-timeshare") {
      if (timesharePriceSeries === null) {
        return;
      }
      const points = model.intradayTimeshare?.points ?? [];
      const previousClose = model.intradayTimeshare?.previousClose;

      const nextTitle = `${model.symbol} 分时`.trim();
      if (nextTitle !== lastMainSeriesTitle) {
        lastMainSeriesTitle = nextTitle;
        timesharePriceSeries.applyOptions({ title: nextTitle });
      }
      timesharePriceSeries.setData(points.map(({ time, price }) => ({ time, value: price })));
      timesharePriceSeries.setMarkers(resolvePhaseOneMarketChartSurfaceMarkers(model));
      syncPriceLines(timesharePriceSeries);
      syncDrawings();
      timeshareAverageSeries?.setData(
        points.flatMap((point) =>
          point.averagePrice === undefined ? [] : [{ time: point.time, value: point.averagePrice }],
        ),
      );
      timeshareBaselineSeries?.setData(
        previousClose === undefined ? [] : points.map(({ time }) => ({ time, value: previousClose })),
      );
      volumeSeries?.setData(
        points.flatMap((point) =>
          point.volume === undefined ? [] : [{ time: point.time, value: point.volume, up: true }],
        ),
      );

      if (points.length > 0) {
        const lastLogical = points.length - 1;
        const visibleBars = Math.max(42, Math.min(240, points.length));
        if (shouldAutoFitData()) {
          setVisibleLogicalRange({
            from: Math.max(-0.5, lastLogical - visibleBars + 1 - 0.5),
            to: lastLogical + 6.5,
          });
        } else {
          scheduleVirtualRangeReport();
        }
      }
      untrack(() => {
        if (!readoutTooltip.visible) {
          readout = createLatestBarReadout();
        }
      });
      flushPendingImperativeFocus();
      return;
    }

    if (candleSeries === null) {
      return;
    }
    const requestedChartType = resolvePhaseOneMarketChartChartType(model);
    let chartTypeSwitched = false;
    if (lastAppliedChartType !== requestedChartType) {
      const wasLineLike = isLineLikeChartType(lastAppliedChartType);
      candleSeries = chart.setChartType(requestedChartType);
      lastAppliedChartType = requestedChartType;
      chartTypeSwitched = true;
      lastMainSeriesTitle = "";
      lastAppliedChartTypeOptionsSignature = null;
      if (wasLineLike && !isLineLikeChartType(requestedChartType)) {
        // Reload full OHLC bars when transitioning from single-value line back to OHLC candles/bars.
        lastAppliedBars = null;
      }
    }
    applyModelChartTypeOptions();
    const nextTitle = `${model.symbol} ${model.timeframeLabel}`.trim();
    if (nextTitle !== lastMainSeriesTitle) {
      lastMainSeriesTitle = nextTitle;
      candleSeries.applyOptions({ title: nextTitle } as never);
    }
    const nextBars = model.bars;
    const isLineSeries = isLineLikeChartType(lastAppliedChartType);
    const keepFullOhlcForPrecomputed = Boolean(model.precomputedMainSeries) && lastAppliedChartType === "kagi";
    if (lastAppliedChartType === "baseline" && nextBars.length > 0) {
      const baseAnchor = nextBars[0]!.close;
      candleSeries.applyOptions({ baseValue: baseAnchor } as never);
    }
    const forceFullPrecomputed = Boolean(model.precomputedMainSeries);
    const didTailUpdateBars =
      !chartTypeSwitched && !forceFullPrecomputed && canTailUpdateSeries(lastAppliedBars, nextBars);
    let mainBarsReplaced = false;
    if (didTailUpdateBars) {
      const tail = nextBars[nextBars.length - 1]!;
      if (isLineSeries && !keepFullOhlcForPrecomputed) {
        (candleSeries as PhaseOneLineSeriesApi).update({ time: tail.time, value: tail.close });
      } else {
        (candleSeries as PhaseOneCandlestickSeriesApi).update(tail);
      }
    } else if (lastAppliedBars !== nextBars || chartTypeSwitched) {
      mainBarsReplaced = true;
      if (isLineSeries && !keepFullOhlcForPrecomputed) {
        (candleSeries as PhaseOneLineSeriesApi).setData(
          nextBars.map((bar) => ({ time: bar.time, value: bar.close })),
        );
      } else {
        (candleSeries as PhaseOneCandlestickSeriesApi).setData(nextBars);
      }
    }
    lastAppliedBars = nextBars;

    const rangeBeforeSecondary = !mainBarsReplaced ? chart.timeScale().getVisibleLogicalRange() : null;
    const rawMarkers = model.markers ?? null;
    if (rawMarkers === null || rawMarkers !== lastAppliedMarkersRef || lastAppliedMarkersSignature === null) {
      const nextMarkers = resolvePhaseOneMarketChartSurfaceMarkers(model);
      const nextMarkersSig = computeMarkersSignature(nextMarkers);
      lastAppliedMarkersRef = rawMarkers;
      if (nextMarkersSig !== lastAppliedMarkersSignature) {
        lastAppliedMarkersSignature = nextMarkersSig;
        candleSeries.setMarkers(nextMarkers);
      }
    }
    syncPriceLines(candleSeries);
    syncDrawings();
    let secondaryResetViewport = syncOverlaySeries(forceFullPrecomputed);

    const nextVolume = model.volume ?? [];
    if (volumeSeries !== null) {
      if (!forceFullPrecomputed && canTailUpdateSeries(lastAppliedVolume, nextVolume)) {
        volumeSeries.update(nextVolume[nextVolume.length - 1]!);
      } else if (lastAppliedVolume !== nextVolume) {
        volumeSeries.setData(nextVolume);
        secondaryResetViewport = true;
      }
      lastAppliedVolume = nextVolume;
    }

    const indicatorPanes = resolveEffectiveIndicatorPanes();
    let nextSeriesIndex = 0;
    for (const pane of indicatorPanes) {
      for (const series of pane.series) {
        const targetSeries = indicatorSeries[nextSeriesIndex];
        if (targetSeries !== undefined) {
          const prevData = lastAppliedIndicatorData[nextSeriesIndex] ?? null;
          const nextData = series.data as readonly { time: number; value: number }[];
          if (prevData !== nextData) {
            if (!forceFullPrecomputed && canTailUpdateSeries(prevData, nextData)) {
              targetSeries.update(nextData[nextData.length - 1]! as never);
            } else {
              targetSeries.setData(nextData as never);
              secondaryResetViewport = true;
            }
            lastAppliedIndicatorData[nextSeriesIndex] = nextData;
          }
        }
        nextSeriesIndex += 1;
      }
    }

    if (nextBars.length > 0) {
      const lastLogical = nextBars.length - 1;
      const visibleBars = Math.max(42, Math.min(84, nextBars.length));
      if (!didTailUpdateBars && shouldAutoFitData()) {
        setVisibleLogicalRange({
          from: Math.max(-0.5, lastLogical - visibleBars + 1 - 0.5),
          to: lastLogical + 6.5,
        });
      } else {
        if (
          secondaryResetViewport &&
          rangeBeforeSecondary !== null &&
          Number.isFinite(rangeBeforeSecondary.from) &&
          Number.isFinite(rangeBeforeSecondary.to) &&
          rangeBeforeSecondary.to > rangeBeforeSecondary.from
        ) {
          chart.timeScale().setVisibleLogicalRange(rangeBeforeSecondary);
        }
        scheduleVirtualRangeReport();
      }
      untrack(() => {
        if (!readoutTooltip.visible) {
          readout = createLatestBarReadout();
        }
      });
      flushPendingImperativeFocus();
    }
  }

  function rebuildChart(): void {
    if (!mounted || canvas === undefined) {
      return;
    }

    const nextSeriesKey = resolveModelRangeKey();
    const shouldPreserveViewport = chart !== null && lastRebuildSeriesKey === nextSeriesKey;
    const preservedLogicalRange = shouldPreserveViewport
      ? chart?.timeScale().getVisibleLogicalRange() ?? null
      : null;
    const preservedScaleOpts = shouldPreserveViewport
      ? chart?.priceScale().getOptions?.() ?? null
      : null;
    const preservedManualPriceRange = shouldPreserveViewport && preservedScaleOpts?.autoScale === false
      ? chart?.priceScale().getVisibleRange() ?? null
      : null;
    const preservedPaneHeights = shouldPreserveViewport
      ? (chart?.panes().map((pane) => pane.getHeight()) ?? [])
      : [];

    // Replacing the chart instance is a lifecycle boundary even when the host
    // data identity is unchanged: the old chart can no longer receive focus.
    invalidateMountLifecycleGeneration();
    destroyChart();

    if (resolvePhaseOneMarketChartActiveDataLength(model) === 0) {
      lastRebuildSeriesKey = null;
      return;
    }
    lastRebuildSeriesKey = nextSeriesKey;

    visualTheme = resolveSurfaceVisualTheme();
    appliedThemeRevision = visualTheme.revision;
    chart = createChartxPhaseOneChart(canvas);
    chart.applyVisualTheme(visualTheme);
    chart.applyOptions({
      ...model.chartOptions,
      layout: {
        paneGap: 1,
        plotInsets: {
          top: 12,
          right: 78,
          bottom: 30,
          left: 12,
          ...(model.chartOptions?.layout?.plotInsets ?? {}),
        },
        ...(model.chartOptions?.layout ?? {}),
      },
      crosshair: model.chartOptions?.crosshair,
    });
    applyModelPriceScale();
    applyModelTimeFormatter();
    applyModelDisplayOptions();
    applyModelMagnetMode();
    applyModelSyncedCrosshair();

    const effectiveVolumeVisible = resolveEffectiveVolumeVisible();
    const volumePaneHeight = maximizedPaneKey === "__volume__"
      ? Math.max(220, Math.round((canvasHost?.clientHeight ?? 480) - 190))
      : 112;

    if (resolvePhaseOneMarketChartDisplayMode(model) === "intraday-timeshare") {
      lastAppliedChartType = "candlestick";
      const points = model.intradayTimeshare?.points ?? [];
      timesharePriceSeries = chart.addLineSeries();
      timesharePriceSeries.applyOptions({
        title: `${model.symbol} 分时`.trim(),
        color: visualTheme.colors.primarySeries,
        lineWidth: 2,
      });

      if (points.some((point) => point.averagePrice !== undefined)) {
        timeshareAverageSeries = chart.addOverlaySeries();
        timeshareAverageSeries.applyOptions({
          title: "均价",
          color: visualTheme.colors.secondarySeries,
          lineWidth: 1,
        });
      }

      if (model.intradayTimeshare?.previousClose !== undefined) {
        timeshareBaselineSeries = chart.addOverlaySeries();
        timeshareBaselineSeries.applyOptions({
          title: "昨结",
          color: visualTheme.colors.mutedText,
          lineWidth: 1,
        });
      }

      if (effectiveVolumeVisible) {
        const volumePane = chart.addPane({ height: volumePaneHeight });
        volumeSeries = chart.addVolumeSeries({ pane: volumePane });
        volumeSeries.applyOptions({ title: "VOL" });
      }
    } else {
      const requestedChartType = resolvePhaseOneMarketChartChartType(model);
      candleSeries = chart.addCandlestickSeries();
      lastAppliedChartType = "candlestick";
      if (requestedChartType !== "candlestick") {
        candleSeries = chart.setChartType(requestedChartType);
        lastAppliedChartType = requestedChartType;
      }
      candleSeries.applyOptions({
        title: `${model.symbol} ${model.timeframeLabel}`.trim(),
      } as never);

      // Overlays are synced incrementally via `syncOverlaySeries` inside `applyChartData()`.
      if (effectiveVolumeVisible) {
        const volumePane = chart.addPane({ height: volumePaneHeight });
        volumeSeries = chart.addVolumeSeries({ pane: volumePane });
        volumeSeries.applyOptions({ title: "VOL" });
      }

      const nextIndicatorSeries: Array<PhaseOneVolumeSeriesApi | PhaseOneHistogramSeriesApi | PhaseOneLineSeriesApi> = [];
      for (const pane of resolveEffectiveIndicatorPanes()) {
        const chartPane = chart.addPane({ height: pane.height });
        for (const series of pane.series) {
          if (series.kind === "volume") {
            const nextSeries = chart.addVolumeSeries({ pane: chartPane });
            nextSeries.applyOptions({
              title: series.label || series.id,
              upColor: series.color ?? visualTheme.colors.mutedText,
              downColor: series.color ?? visualTheme.colors.mutedText,
            });
            nextIndicatorSeries.push(nextSeries);
            continue;
          }
          if (series.kind === "histogram") {
            const nextSeries = chart.addHistogramSeries({ pane: chartPane });
            nextSeries.applyOptions({
              title: series.label || series.id,
              upColor: series.color ?? visualTheme.colors.positive,
              downColor: series.color ?? visualTheme.colors.negative,
            });
            nextIndicatorSeries.push(nextSeries);
            continue;
          }
          const nextSeries = chart.addLineSeries({ pane: chartPane });
          nextSeries.applyOptions({
            title: series.label || series.id,
            color: series.color ?? visualTheme.colors.primarySeries,
            lineWidth: 1,
          });
          nextIndicatorSeries.push(nextSeries);
        }
      }
      indicatorSeries = nextIndicatorSeries;
    }
    const handleCrosshair = (event: PhaseOneCrosshairMoveEvent) => {
      applyReadout(event);
      if (onCrosshairMove !== undefined) {
        const key = `${event.active ? "1" : "0"}:${event.time ?? "null"}:${event.paneIndex ?? "null"}`;
        if (key !== lastEmittedCrosshairKey) {
          lastEmittedCrosshairKey = key;
          onCrosshairMove(
            Object.freeze({
              active: event.active,
              time: event.time,
              price: event.price,
              paneIndex: event.paneIndex,
            }),
          );
        }
      }
    };
    const handleClick = (event: PhaseOneClickEvent) => {
      closeFloatingMenus();
      const modifiers = lastClickModifiers;
      lastClickModifiers = { shiftKey: false, ctrlOrMetaKey: false };
      onChartClick?.(
        Object.freeze({
          time: event.time,
          price: event.price,
          close: event.close,
          paneIndex: event.paneIndex,
          shiftKey: modifiers.shiftKey,
          ctrlOrMetaKey: modifiers.ctrlOrMetaKey,
        }),
      );
    };
    const handleMarkerGeometry = (snapshot: PhaseOneMarkerGeometrySnapshot) => {
      markerGeometrySnapshot = snapshot;
    };
    const handlePriceScaleChange = (nextState: PhaseOnePriceScaleState) => {
      priceScaleState = nextState;
      onPriceScaleStateChange?.(nextState);
    };
    const handleDrawingSelectionChange = (selection: PhaseOneSelectedDrawing) => {
      const nextId = selection?.externalId ?? null;
      selectedDrawingExternalId = nextId;
      lastAppliedSelectedDrawingProp = nextId;
      onDrawingSelect?.(nextId);
    };
    const handleDrawingMutation = (event: PhaseOneDrawingMutationEvent) => {
      const extId = event.externalId;
      if (!extId) {
        return;
      }
      if (event.type === "removed") {
        activeDrawingHandlesById.delete(extId);
        if (selectedDrawingExternalId === extId) {
          selectedDrawingExternalId = null;
        }
        onDrawingRemove?.(extId);
        return;
      }
      if (event.type === "updated" && event.snapshot !== null) {
        const existing = (model.drawings ?? []).find((candidate) => candidate.id === extId);
        if (existing === undefined) {
          return;
        }
        const updated = applyDrawingSnapshotToSurfaceDrawing(existing, event.snapshot);
        onDrawingChange?.(updated);
      }
    };
    const handlePaneEvent = (_event: PhaseOnePaneEvent) => {
      refreshPaneOverlayFrames();
    };
    chart.subscribeCrosshairMove(handleCrosshair);
    chart.subscribeClick(handleClick);
    chart.subscribeMarkerGeometry(handleMarkerGeometry);
    chart.subscribeDrawingSelectionChange(handleDrawingSelectionChange);
    chart.subscribeDrawingMutation?.(handleDrawingMutation);
    chart.subscribePaneEvents(handlePaneEvent);
    chart.priceScale().subscribeChange?.(handlePriceScaleChange);
    teardownCrosshair = () => {
      chart?.unsubscribeCrosshairMove(handleCrosshair);
      chart?.unsubscribeClick(handleClick);
      chart?.unsubscribeMarkerGeometry(handleMarkerGeometry);
      chart?.unsubscribeDrawingSelectionChange(handleDrawingSelectionChange);
      chart?.unsubscribeDrawingMutation?.(handleDrawingMutation);
      chart?.unsubscribePaneEvents(handlePaneEvent);
      chart?.priceScale().unsubscribeChange?.(handlePriceScaleChange);
      teardownCrosshair = null;
    };

    applyChartData();
    applyModelStrategyDecorations();
    if (shouldPreserveViewport) {
      if (preservedScaleOpts !== null) {
        chart.priceScale().applyOptions({
          mode: model.priceScaleMode ?? preservedScaleOpts.mode,
          invertScale: model.invertScale ?? preservedScaleOpts.invertScale,
        });
      }
      if (preservedManualPriceRange !== null) {
        chart.priceScale().setVisibleRange(preservedManualPriceRange);
      }
      if (preservedLogicalRange !== null && Number.isFinite(preservedLogicalRange.from) && Number.isFinite(preservedLogicalRange.to) && preservedLogicalRange.to > preservedLogicalRange.from) {
        try {
          setVisibleLogicalRange(preservedLogicalRange);
        } catch {
          // Ignore if new dataset has zero points.
        }
      }
      const nextPanes = chart.panes();
      if (nextPanes.length === preservedPaneHeights.length) {
        for (let i = 1; i < nextPanes.length; i += 1) {
          const h = preservedPaneHeights[i];
          if (h !== undefined && Number.isFinite(h) && h > 24) {
            nextPanes[i]!.setHeight(h);
          }
        }
      }
    }
    const currentScale = chart.priceScale().getOptions?.();
    if (currentScale !== undefined) {
      priceScaleState = currentScale;
    }
    resizeChart();
    refreshPaneOverlayFrames();
    publishReadyMountLifecycleGeneration();
  }

  $effect(() => {
    const requestedId = selectedDrawingId;
    if (!mounted || chart === null || requestedId === undefined) {
      return;
    }
    if (requestedId === lastAppliedSelectedDrawingProp) {
      return;
    }
    lastAppliedSelectedDrawingProp = requestedId;
    if (requestedId === untrack(() => selectedDrawingExternalId)) {
      return;
    }
    if (requestedId === null) {
      chart.clearSelectedDrawing();
      selectedDrawingExternalId = null;
      return;
    }
    const entry = activeDrawingHandlesById.get(requestedId);
    if (entry !== undefined) {
      entry.handle.select();
    }
  });

  $effect(() => {
    const nextExplicit = resolvedExplicitTheme;
    const nextRevision =
      nextExplicit?.revision ??
      (marketPolarity !== undefined ? `${String(themeRevision)}:${marketPolarity}` : themeRevision);
    if (mounted && chart !== null && appliedThemeRevision !== nextRevision) {
      visualTheme = resolveSurfaceVisualTheme();
      appliedThemeRevision = nextRevision;
      chart.applyVisualTheme(visualTheme);
    }
  });

  $effect(() => {
    const nextDisplayMode = resolvePhaseOneMarketChartDisplayMode(model);
    const timesharePoints = model.intradayTimeshare?.points ?? [];
    const nextVolumeMode = resolveEffectiveVolumeVisible();
    const nextTimeshareAverageMode =
      nextDisplayMode === "intraday-timeshare" && timesharePoints.some((point) => point.averagePrice !== undefined);
    const nextBaselineMode =
      nextDisplayMode === "intraday-timeshare" && model.intradayTimeshare?.previousClose !== undefined;
    const nextIndicatorSignature = resolveEffectiveIndicatorPanes()
      .map((pane) => `${pane.id}:${pane.height}:${pane.series.map((series) => `${series.kind}:${series.id}:${series.color ?? ""}`).join(",")}`)
      .join("|") + `|max:${maximizedPaneKey ?? ""}`;
    const nextDataIdentityKey = currentDataIdentityKey();
    const dataIdentityChanged = lastDataIdentityKey !== nextDataIdentityKey;

    if (!mounted) {
      return;
    }

    if (dataIdentityChanged) {
      // A host key change announces that the axis may resolve times differently.
      // Do this before setData so a command cannot target half-applied new data.
      invalidateMountLifecycleGeneration();
      lastDataIdentityKey = nextDataIdentityKey;
    }

    if (
      chart === null ||
      lastDisplayMode !== nextDisplayMode ||
      lastVolumeMode !== nextVolumeMode ||
      nextTimeshareAverageMode !== (timeshareAverageSeries !== null) ||
      lastTimeshareBaselineMode !== nextBaselineMode ||
      lastIndicatorSignature !== nextIndicatorSignature
    ) {
      lastDisplayMode = nextDisplayMode;
      lastVolumeMode = nextVolumeMode;
      lastTimeshareBaselineMode = nextBaselineMode;
      lastIndicatorSignature = nextIndicatorSignature;
      rebuildChart();
      return;
    }

    applyModelPriceScale();
    applyModelTimeFormatter();
    applyModelDisplayOptions();
    applyModelStrategyDecorations();
    applyModelMagnetMode();
    applyModelSyncedCrosshair();
    applyChartData();
    if (dataIdentityChanged) publishReadyMountLifecycleGeneration();
  });

  $effect(() => {
    void effectiveSessionBreaks;
    void effectiveLastPriceLine;
    void effectiveCountdown;
    void model.timeframeSeconds;
    if (mounted && chart !== null) {
      applyModelDisplayOptions();
    }
  });

  $effect(() => {
    if (!effectiveCountdown || !mounted) {
      return;
    }
    const timer = window.setInterval(() => {
      if (chart === null) return;
      const lastBar = model.bars.at(-1);
      if (lastBar === undefined) return;
      const nextCountdown = formatBarCountdown(lastBar.time, model.timeframeSeconds ?? null);
      if (nextCountdown !== lastCountdownSent) {
        lastCountdownSent = nextCountdown;
        chart.applyOptions({
          display: {
            showCountdown: true,
            countdownText: nextCountdown,
          },
        });
      }
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  });

  $effect(() => {
    // This is intentionally separate from model application: receipt issuance
    // happens only after axis data/auto-fit, while command reactivity may be
    // driven by a receipt callback in the same host turn.
    void activeMountLifecycleReceipt;
    void activeGenerationAxisReady;
    void dataIdentity?.key;
    consumeTimeFocusCommand();
  });

  $effect(() => {
    const markers = keyboardMarkers;
    const nextKeyboardMarkerId = markers.some((marker) => marker.markerId === activeKeyboardMarkerId)
      ? activeKeyboardMarkerId
      : (markers[0]?.markerId ?? null);
    if (nextKeyboardMarkerId !== activeKeyboardMarkerId) {
      activeKeyboardMarkerId = nextKeyboardMarkerId;
    }
    // Any model mutation invalidates repeat-pointer cycling, even when a host
    // reuses marker identities and dataIdentity by mistake.
    void markers.map((marker) => `${marker.markerId}:${marker.time}`).join("|");
    void markerGeometrySnapshot.revision;
    pointerCycle = null;
  });

  $effect(() => {
    const host = canvasHost;
    if (host === undefined) {
      return;
    }
    const observer = new ResizeObserver(() => {
      resizeChart();
    });
    observer.observe(host);
    const handleWindowResize = () => {
      resizeChart();
    };
    window.addEventListener("resize", handleWindowResize);
    resizeChart();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", handleWindowResize);
    };
  });

  onMount(() => {
    mounted = true;
    lastDataIdentityKey = currentDataIdentityKey();
    const nextDisplayMode = resolvePhaseOneMarketChartDisplayMode(model);
    const timesharePoints = model.intradayTimeshare?.points ?? [];
    lastDisplayMode = nextDisplayMode;
    lastVolumeMode = resolveEffectiveVolumeVisible();
    lastTimeshareBaselineMode =
      nextDisplayMode === "intraday-timeshare" && model.intradayTimeshare?.previousClose !== undefined;
    lastIndicatorSignature = resolveEffectiveIndicatorPanes()
      .map((pane) => `${pane.id}:${pane.height}:${pane.series.map((series) => `${series.kind}:${series.id}:${series.color ?? ""}`).join(",")}`)
      .join("|") + `|max:${maximizedPaneKey ?? ""}`;
    rebuildChart();

    return () => {
      mounted = false;
      // A command can be present in the same host turn that tears the surface
      // down. Give its owning receipt the required disposed terminal fact
      // before the chart/axis references are released.
      consumeTimeFocusCommand();
      if (virtualRangeMonitorFrame !== null) {
        cancelAnimationFrame(virtualRangeMonitorFrame);
        virtualRangeMonitorFrame = null;
      }
      destroyChart();
      invalidateMountLifecycleGeneration();
    };
  });
</script>

<section
  class="market-chart-surface"
  class:integrated={layout.chrome === "integrated"}
  class:compact={layout.density === "compact"}
  class:readout-top={layout.readoutPosition === "top"}
  class:hide-footer={hideFooterBar}
  data-phase-one-market-chart-surface
  data-phase-one-market-chart-surface-chrome={layout.chrome}
  data-phase-one-market-chart-surface-density={layout.density}
  data-phase-one-market-chart-surface-readout-position={layout.readoutPosition}
  data-phase-one-market-chart-surface-right-dock-mode={layout.rightDockMode}
  data-band-fill-count={model.bandFills?.length ?? 0}
  data-bg-band-count={model.bgBands?.length ?? 0}
  data-bar-color-count={model.barColors?.length ?? 0}
  data-trade-connector-count={model.tradeConnectors?.length ?? 0}
  data-vp-bin-count={model.volumeProfile?.bins.length ?? 0}
  data-footprint-bar-count={model.footprintBars?.length ?? 0}
  data-price-line-count={resolvedPriceLines.length}
  data-drawing-count={resolvePhaseOneMarketChartDrawings(model).length}
  data-display-mode={resolvePhaseOneMarketChartDisplayMode(model)}
  data-chart-type={resolvePhaseOneMarketChartChartType(model)}
  data-price-scale-mode={priceScaleState.mode}
  data-price-scale-auto={priceScaleState.autoScale ? "true" : "false"}
  data-price-scale-inverted={priceScaleState.invertScale ? "true" : "false"}
  data-selected-drawing-id={selectedDrawingExternalId ?? ""}
  data-maximized-pane={maximizedPaneKey ?? ""}
  data-chartx-theme-revision={visualTheme.revision}
  style={explicitThemeStyle}
>
  {#if !hideFooterBar}
    <div class="readout" aria-label="Chart readout" data-phase-one-market-chart-readout>
      <strong>{model.symbol}</strong>
      <span>{model.timeframeLabel}</span>
      {#if readoutDisplay === "inline"}
        <span class="readout-time">{readout.time}</span>
        {#if readoutMode === "timeshare"}
          <span>{visualMessages.priceShort} {readout.price}</span>
          <span>{visualMessages.averagePriceShort} {readout.averagePrice}</span>
          <span>{visualMessages.volumeShort} {readout.volume}</span>
        {:else}
          <span>{visualMessages.open} {readout.open}</span>
          <span>{visualMessages.high} {readout.high}</span>
          <span>{visualMessages.low} {readout.low}</span>
          <span>{visualMessages.close} {readout.close}</span>
          <span>{visualMessages.volumeShort} {readout.volume}</span>
        {/if}
      {/if}
      <span class="status">
        {model.statusLabel ?? (activeDataLength === 0 ? visualMessages.noChartData : `${model.symbol} · ${model.timeframeLabel}`)}
      </span>
      {#if readoutActions}
        <span class="readout-actions" data-phase-one-market-chart-readout-actions>
          {@render readoutActions()}
        </span>
      {/if}
    </div>
  {/if}

  <div
    class="surface-body"
    class:dock-inline-open={rightDock && rightDockOpen && layout.rightDockMode === "inline"}
    data-phase-one-market-chart-body
    style={`--chartx2-right-dock-width: ${rightDockWidth}`}
    data-chartx-theme-revision={visualTheme.revision}
  >
    {#if activeDataLength === 0}
      <div class="empty-state">{model.emptyLabel ?? visualMessages.noChartData}</div>
    {:else}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div
        class="canvas-host"
        bind:this={canvasHost}
        tabindex="0"
        role="application"
        aria-label={`${model.symbol} ${model.timeframeLabel} chart viewport`}
        onpointerdown={handleCanvasHostPointerDown}
        onpointerup={handleCanvasHostPointerUp}
        onclickcapture={handleCanvasHostClickCapture}
        onwheelcapture={handleCanvasHostWheel}
        onkeydown={handleCanvasHostKeydown}
        oncontextmenu={handleCanvasHostContextMenu}
      >
        <canvas bind:this={canvas} aria-label={`${model.symbol} ${model.timeframeLabel} market chart`}></canvas>
        {#if showDrawingToolbar && selectedDrawing !== null}
          <div
            class="drawing-floating-toolbar"
            role="toolbar"
            tabindex="-1"
            aria-label="Drawing style toolbar"
            data-phase-one-market-chart-drawing-toolbar
            data-drawing-id={selectedDrawing.id}
            data-drawing-kind={selectedDrawing.kind}
            onpointerdown={(event) => event.stopPropagation()}
          >
            <div class="drawing-toolbar-group">
              {#each DRAWING_PALETTE as swatchColor (swatchColor)}
                <button
                  type="button"
                  class="drawing-color-swatch"
                  class:active={(selectedDrawing.color ?? "").toLowerCase() === swatchColor}
                  data-drawing-color={swatchColor}
                  title={swatchColor}
                  aria-label={swatchColor}
                  style={`background: ${swatchColor};`}
                  onclick={() => mutateSelectedDrawing({ color: swatchColor })}
                ></button>
              {/each}
            </div>
            <span class="drawing-toolbar-sep" aria-hidden="true"></span>
            <div class="drawing-toolbar-group">
              {#each DRAWING_WIDTHS as widthPx (widthPx)}
                <button
                  type="button"
                  class="drawing-tool-chip"
                  class:active={(selectedDrawing.lineWidth ?? 1) === widthPx}
                  data-drawing-width={widthPx}
                  title={`${widthPx}px`}
                  onclick={() => mutateSelectedDrawing({ lineWidth: widthPx })}
                >{widthPx}px</button>
              {/each}
            </div>
            <span class="drawing-toolbar-sep" aria-hidden="true"></span>
            <div class="drawing-toolbar-group">
              {#each DRAWING_STYLES as styleKind (styleKind)}
                <button
                  type="button"
                  class="drawing-tool-chip"
                  class:active={(selectedDrawing.lineStyle ?? "solid") === styleKind}
                  data-drawing-style={styleKind}
                  title={styleKind === "solid" ? visualMessages.drawingSolid : styleKind === "dashed" ? visualMessages.drawingDashed : visualMessages.drawingDotted}
                  onclick={() => mutateSelectedDrawing({ lineStyle: styleKind })}
                >{styleKind === "solid" ? "—" : styleKind === "dashed" ? "---" : "···"}</button>
              {/each}
            </div>
            {#if selectedDrawing.kind === "text-annotation"}
              <span class="drawing-toolbar-sep" aria-hidden="true"></span>
              <input
                type="text"
                class="drawing-text-input"
                data-drawing-text-input
                value={selectedDrawing.text}
                placeholder={visualMessages.drawingTextPlaceholder}
                aria-label={visualMessages.drawingTextPlaceholder}
                oninput={(event) => mutateSelectedDrawing({ text: (event.currentTarget as HTMLInputElement).value })}
              />
            {/if}
            <span class="drawing-toolbar-sep" aria-hidden="true"></span>
            <div class="drawing-toolbar-group">
              <button
                type="button"
                class="drawing-tool-chip drawing-icon-chip"
                class:active={Boolean(selectedDrawing.locked)}
                data-drawing-action="lock"
                title={selectedDrawing.locked ? visualMessages.drawingUnlock : visualMessages.drawingLock}
                onclick={() => mutateSelectedDrawing({ locked: !selectedDrawing.locked })}
              >
                {#if selectedDrawing.locked}
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3.5" y="7" width="9" height="6.5" rx="1.2" />
                    <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
                  </svg>
                {:else}
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3.5" y="7" width="9" height="6.5" rx="1.2" />
                    <path d="M5.5 7V5a2.5 2.5 0 0 1 4.8-1" />
                  </svg>
                {/if}
              </button>
              <button
                type="button"
                class="drawing-tool-chip drawing-icon-chip"
                data-drawing-action="hide"
                title={visualMessages.drawingHide}
                onclick={() => mutateSelectedDrawing({ visible: false })}
              >
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M1.5 8s2.5-4 6.5-4 6.5 4 6.5 4-2.5 4-6.5 4-6.5-4-6.5-4Z" />
                  <circle cx="8" cy="8" r="1.8" />
                </svg>
              </button>
              {#if onDrawingCreate}
                <button
                  type="button"
                  class="drawing-tool-chip drawing-icon-chip"
                  data-drawing-action="clone"
                  title={visualMessages.drawingClone}
                  onclick={cloneSelectedDrawing}
                >
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1" />
                    <path d="M10.5 5.5V3.8A.8.8 0 0 0 9.7 3H3.8a.8.8 0 0 0-.8.8v5.9a.8.8 0 0 0 .8.8h1.7" />
                  </svg>
                </button>
              {/if}
              <button
                type="button"
                class="drawing-tool-chip drawing-icon-chip danger"
                data-drawing-action="delete"
                disabled={Boolean(selectedDrawing.locked)}
                title={visualMessages.drawingDelete}
                onclick={deleteSelectedDrawing}
              >
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2.5 4.5h11" />
                  <path d="M6 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5" />
                  <path d="M4 4.5l.7 8.5a1 1 0 0 0 1 .9h4.6a1 1 0 0 0 1-.9l.7-8.5" />
                </svg>
              </button>
            </div>
          </div>
        {/if}
        {#if showPaneControls && totalConfiguredPaneCount > 1}
          {#each paneOverlayFrames as frame (frame.key)}
            <div
              class="pane-header-controls"
              role="group"
              aria-label={`${frame.title} pane controls`}
              data-phase-one-market-chart-pane-controls={frame.key}
              style={`top: ${Math.round(frame.top + 4)}px;`}
              onpointerdown={(event) => event.stopPropagation()}
            >
              {#if frame.kind === "indicator" && frame.reorderable && frame.indicatorCount > 1}
                <button
                  type="button"
                  data-pane-action="move-up"
                  data-pane-key={frame.key}
                  disabled={frame.indicatorIndex <= 0}
                  title={visualMessages.paneMoveUp}
                  onclick={() => moveIndicatorPane(frame.key, -1)}
                >↑</button>
                <button
                  type="button"
                  data-pane-action="move-down"
                  data-pane-key={frame.key}
                  disabled={frame.indicatorIndex < 0 || frame.indicatorIndex >= frame.indicatorCount - 1}
                  title={visualMessages.paneMoveDown}
                  onclick={() => moveIndicatorPane(frame.key, 1)}
                >↓</button>
              {/if}
              {#if frame.kind !== "primary"}
                <button
                  type="button"
                  data-pane-action="collapse"
                  data-pane-key={frame.key}
                  title={visualMessages.paneCollapse}
                  onclick={() => togglePaneCollapse(frame.key)}
                >▾</button>
              {/if}
              <button
                type="button"
                class:active={maximizedPaneKey === frame.key}
                data-pane-action="maximize"
                data-pane-key={frame.key}
                title={maximizedPaneKey === frame.key ? visualMessages.paneRestore : visualMessages.paneMaximize}
                onclick={() => togglePaneMaximize(frame.key)}
              >{maximizedPaneKey === frame.key ? "⤡" : "⤢"}</button>
              {#if frame.kind === "indicator" && frame.configurable && onIndicatorPaneSettings}
                <button
                  type="button"
                  data-pane-action="settings"
                  data-pane-key={frame.key}
                  title={visualMessages.paneSettings}
                  onclick={() => onIndicatorPaneSettings(frame.key)}
                >⚙</button>
              {/if}
              {#if frame.kind === "indicator" && frame.removable && onIndicatorPaneRemove}
                <button
                  type="button"
                  class="danger"
                  data-pane-action="remove"
                  data-pane-key={frame.key}
                  title={visualMessages.paneRemove}
                  onclick={() => removeIndicatorPane(frame.key)}
                >×</button>
              {/if}
            </div>
          {/each}
          {#if collapsedPanesSummary.length > 0}
            <div
              class="collapsed-panes-strip"
              role="group"
              aria-label="Collapsed panes"
              data-phase-one-market-chart-collapsed-panes
              onpointerdown={(event) => event.stopPropagation()}
            >
              {#each collapsedPanesSummary as item (item.key)}
                <button
                  type="button"
                  class="collapsed-pane-chip"
                  data-restore-pane-key={item.key}
                  title={visualMessages.paneExpand}
                  onclick={() => restorePaneFromStrip(item.key)}
                >
                  <span>▸ {item.title}</span>
                </button>
              {/each}
            </div>
          {/if}
        {/if}
        {#if showPriceAxisPlusButton && onPriceAction && lastHoverPrice !== null}
          <button
            type="button"
            class="price-axis-plus-btn"
            class:open={plusMenuOpen}
            data-phase-one-market-chart-plus-btn
            style={`top: ${Math.max(8, Math.round(lastHoverPrice.plotY + (model.chartOptions?.layout?.plotInsets?.top ?? 12) - 9))}px;`}
            title={`${visualMessages.addHorizontalLineAt} @ ${lastHoverPrice.formattedPrice}`}
            aria-label={`${visualMessages.addHorizontalLineAt} ${lastHoverPrice.formattedPrice}`}
            onpointerdown={(event) => event.stopPropagation()}
            onclick={handlePlusButtonClick}
          >+</button>
        {/if}
        {#if plusMenuOpen && plusMenuFrozenPrice !== null}
          <div
            class="chart-action-menu plus-action-menu"
            role="menu"
            tabindex="-1"
            data-phase-one-market-chart-plus-menu
            style={`top: ${plusMenuFrozenPrice.topPx}px;`}
            onpointerdown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              data-price-action="add-horizontal-line"
              onclick={() => emitPriceAction("add-horizontal-line", plusMenuFrozenPrice!)}
            >
              <span>{visualMessages.addHorizontalLineAt}</span>
              <span class="menu-price">{plusMenuFrozenPrice.formattedPrice}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              data-price-action="add-alert"
              onclick={() => emitPriceAction("add-alert", plusMenuFrozenPrice!)}
            >
              <span>{visualMessages.addPriceAlertAt}</span>
              <span class="menu-price">{plusMenuFrozenPrice.formattedPrice}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              data-price-action="quick-order"
              onclick={() => emitPriceAction("quick-order", plusMenuFrozenPrice!)}
            >
              <span>{visualMessages.quickOrderAt}</span>
              <span class="menu-price">{plusMenuFrozenPrice.formattedPrice}</span>
            </button>
          </div>
        {/if}
        {#if showPriceAxisQuickControls}
          <div
            class="price-scale-quick-controls"
            role="group"
            aria-label="Price scale controls"
            data-phase-one-market-chart-scale-controls
            onpointerdown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              class:active={priceScaleState.autoScale}
              data-scale-toggle="auto"
              title={visualMessages.scaleAutoTitle}
              onclick={toggleAutoScale}
            >A</button>
            <button
              type="button"
              class:active={priceScaleState.mode === "logarithmic"}
              data-scale-toggle="log"
              title={visualMessages.scaleLogTitle}
              onclick={() => setChartPriceScaleMode("logarithmic")}
            >L</button>
            <button
              type="button"
              class:active={priceScaleState.mode === "percentage"}
              data-scale-toggle="percent"
              title={visualMessages.scalePercentTitle}
              onclick={() => setChartPriceScaleMode("percentage")}
            >%</button>
          </div>
        {/if}
        {#if contextMenu.open}
          <div
            class="chart-action-menu chart-context-menu"
            role="menu"
            tabindex="-1"
            data-phase-one-market-chart-context-menu
            style={`left: ${Math.round(contextMenu.x)}px; top: ${Math.round(contextMenu.y)}px;`}
            onpointerdown={(event) => event.stopPropagation()}
          >
            <button type="button" role="menuitem" data-context-action="reset-view" onclick={resetChartViewport}>
              <span>{visualMessages.resetChartView}</span>
              <span class="menu-shortcut">Alt+R</span>
            </button>
            {#if contextMenu.price !== null}
              <button
                type="button"
                role="menuitem"
                data-context-action="copy-price"
                onclick={() =>
                  emitPriceAction("copy-price", {
                    price: contextMenu.price!,
                    formattedPrice: contextMenu.formattedPrice,
                    time: contextMenu.time,
                    paneIndex: contextMenu.paneIndex,
                  })}
              >
                <span>{visualMessages.copyPrice}</span>
                <span class="menu-price">{contextMenu.formattedPrice}</span>
              </button>
              {#if onPriceAction}
                <button
                  type="button"
                  role="menuitem"
                  data-context-action="add-horizontal-line"
                  onclick={() =>
                    emitPriceAction("add-horizontal-line", {
                      price: contextMenu.price!,
                      formattedPrice: contextMenu.formattedPrice,
                      time: contextMenu.time,
                      paneIndex: contextMenu.paneIndex,
                    })}
                >
                  <span>{visualMessages.addHorizontalLineAt}</span>
                  <span class="menu-price">{contextMenu.formattedPrice}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-context-action="add-alert"
                  onclick={() =>
                    emitPriceAction("add-alert", {
                      price: contextMenu.price!,
                      formattedPrice: contextMenu.formattedPrice,
                      time: contextMenu.time,
                      paneIndex: contextMenu.paneIndex,
                    })}
                >
                  <span>{visualMessages.addPriceAlertAt}</span>
                  <span class="menu-price">{contextMenu.formattedPrice}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-context-action="quick-order"
                  onclick={() =>
                    emitPriceAction("quick-order", {
                      price: contextMenu.price!,
                      formattedPrice: contextMenu.formattedPrice,
                      time: contextMenu.time,
                      paneIndex: contextMenu.paneIndex,
                    })}
                >
                  <span>{visualMessages.quickOrderAt}</span>
                  <span class="menu-price">{contextMenu.formattedPrice}</span>
                </button>
              {/if}
            {/if}
            <div class="menu-divider"></div>
            <button type="button" role="menuitem" data-context-action="toggle-auto" onclick={() => { toggleAutoScale(); closeFloatingMenus(); }}>
              <span>{visualMessages.scaleAutoTitle.split(" ")[0]}</span>
              <span class="menu-check">{priceScaleState.autoScale ? "✓" : ""}</span>
            </button>
            <button type="button" role="menuitem" data-context-action="toggle-log" onclick={() => { setChartPriceScaleMode("logarithmic"); closeFloatingMenus(); }}>
              <span>{visualMessages.scaleLogTitle.split(" ")[0]}</span>
              <span class="menu-check">{priceScaleState.mode === "logarithmic" ? "✓" : "Alt+L"}</span>
            </button>
            <button type="button" role="menuitem" data-context-action="toggle-percent" onclick={() => { setChartPriceScaleMode("percentage"); closeFloatingMenus(); }}>
              <span>{visualMessages.scalePercentTitle.split(" ")[0]}</span>
              <span class="menu-check">{priceScaleState.mode === "percentage" ? "✓" : "Alt+P"}</span>
            </button>
            <button type="button" role="menuitem" data-context-action="toggle-invert" onclick={() => { toggleInvertScale(); closeFloatingMenus(); }}>
              <span>{visualMessages.scaleInvertLabel}</span>
              <span class="menu-check">{priceScaleState.invertScale ? "✓" : "Alt+I"}</span>
            </button>
            <div class="menu-divider"></div>
            <button type="button" role="menuitem" data-context-action="toggle-session-breaks" onclick={() => { toggleSessionBreaks(); closeFloatingMenus(); }}>
              <span>{visualMessages.sessionBreaksLabel}</span>
              <span class="menu-check">{effectiveSessionBreaks ? "✓" : ""}</span>
            </button>
            <button type="button" role="menuitem" data-context-action="toggle-countdown" onclick={() => { toggleCountdown(); closeFloatingMenus(); }}>
              <span>{visualMessages.countdownLabel}</span>
              <span class="menu-check">{effectiveCountdown ? "✓" : ""}</span>
            </button>
          </div>
        {/if}
        <div
          class="marker-hit-layer"
          data-phase-one-market-marker-layer
          data-marker-geometry-revision={markerGeometrySnapshot.revision}
        >
          {#each visibleMarkers as marker (marker.markerId)}
            <button
              type="button"
              class="marker-hit-target"
              data-phase-one-market-marker-target
              data-marker-id={marker.markerId}
              style={markerPositionStyle(marker)}
              tabindex={activeKeyboardMarkerId === marker.markerId ? 0 : -1}
              aria-label={markerAccessibleLabel(marker)}
              onfocus={() => activeKeyboardMarkerId = marker.markerId}
              onpointerdown={(event) => handleMarkerPointerDown(event, marker.markerId)}
              onclick={handleMarkerPointerClick}
              oncontextmenu={(event) => event.preventDefault()}
              onkeydown={(event) => handleMarkerKeydown(event, marker)}
            ></button>
          {/each}
        </div>
        {#if readoutDisplay === "tooltip" && readoutTooltip.visible}
          <div
            class="readout-tooltip"
            aria-label="Chart hover readout"
            data-phase-one-market-chart-readout-tooltip
            style={readoutTooltipStyle()}
          >
            <div><span>{visualMessages.time}</span><strong>{readout.time}</strong></div>
            {#if readoutMode === "timeshare"}
              <div><span>{visualMessages.price}</span><strong>{readout.price}</strong></div>
              <div><span>{visualMessages.averagePrice}</span><strong>{readout.averagePrice}</strong></div>
              <div><span>{visualMessages.volume}</span><strong>{readout.volume}</strong></div>
            {:else}
              <div><span>{visualMessages.open}</span><strong>{readout.open}</strong></div>
              <div><span>{visualMessages.high}</span><strong>{readout.high}</strong></div>
              <div><span>{visualMessages.low}</span><strong>{readout.low}</strong></div>
              <div><span>{visualMessages.close}</span><strong>{readout.close}</strong></div>
              <div><span>{visualMessages.volume}</span><strong>{readout.volume}</strong></div>
            {/if}
            {#if markerTooltip}
              <div class="marker-tooltip-row">
                <span style={`color: ${markerTooltip.color ?? "#607279"}`}>{markerTooltip.label}</span>
                <strong>{markerTooltip.detail}</strong>
              </div>
            {/if}
          </div>
        {/if}
      </div>
    {/if}

    {#if rightDock && rightDockOpen && layout.rightDockMode !== "none"}
      <aside
        class="right-dock"
        class:inline={layout.rightDockMode === "inline"}
        aria-label="Chart right dock"
        data-phase-one-market-chart-right-dock
        style:width={rightDockWidth}
      >
        {@render rightDock()}
      </aside>
    {/if}
  </div>
</section>

<style>
  .market-chart-surface {
    min-width: 0;
    min-height: 0;
    height: 100%;
    display: grid;
    grid-template-rows: minmax(0, 1fr) 26px;
    border: 1px solid var(--chartx-border, rgba(16, 16, 16, 0.18));
    border-radius: var(--chartx-radius, 4px);
    background: var(--chartx-surface-canvas, #fffdf7);
    color: var(--chartx-text-primary, #101010);
    font-family: var(--chartx-font-ui, Inter, ui-sans-serif, system-ui, sans-serif);
    overflow: hidden;
  }

  .market-chart-surface > .readout {
    grid-row: 2;
  }

  .surface-body {
    position: relative;
    grid-row: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .surface-body.dock-inline-open {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, var(--chartx2-right-dock-width, 260px));
  }

  .surface-body.dock-inline-open .canvas-host,
  .surface-body.dock-inline-open .empty-state {
    grid-column: 1;
    grid-row: 1;
  }

  .marker-hit-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .marker-hit-target {
    position: absolute;
    z-index: 4;
    width: 24px;
    height: 24px;
    min-width: 24px;
    min-height: 24px;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: transparent;
    pointer-events: auto;
  }

  .marker-hit-target:focus-visible {
    outline: 2px solid var(--chartx-accent, #246bce);
    outline-offset: 1px;
    background: color-mix(in srgb, var(--chartx-accent, #246bce) 12%, transparent);
  }

  .market-chart-surface.readout-top {
    grid-template-rows: 26px minmax(0, 1fr);
  }

  .market-chart-surface.integrated {
    border: 0;
    border-radius: 0;
  }

  .market-chart-surface.compact {
    grid-template-rows: minmax(0, 1fr) 24px;
  }

  .market-chart-surface.integrated.compact.readout-top {
    grid-template-rows: 24px minmax(0, 1fr);
  }

  .market-chart-surface.hide-footer,
  .market-chart-surface.compact.hide-footer,
  .market-chart-surface.readout-top.hide-footer,
  .market-chart-surface.integrated.compact.readout-top.hide-footer {
    grid-template-rows: minmax(0, 1fr);
  }

  .market-chart-surface.hide-footer .surface-body {
    grid-row: 1;
  }

  .canvas-host {
    min-width: 0;
    min-height: 0;
    height: 100%;
    position: relative;
    overflow: hidden;
  }

  .market-chart-surface.readout-top .surface-body {
    grid-row: 2;
  }

  canvas {
    width: 100%;
    height: 100%;
    display: block;
  }

  .readout-tooltip {
    position: absolute;
    z-index: 12;
    width: max-content;
    min-width: 112px;
    max-width: 210px;
    display: grid;
    gap: 2px;
    padding: 6px 7px;
    border: 1px solid var(--chartx-border, rgba(16, 16, 16, 0.18));
    background: var(--chartx-surface-elevated, #ffffff);
    box-shadow: 0 2px 8px rgba(15, 28, 34, 0.16);
    color: var(--chartx-text-primary, #101010);
    font-size: 11px;
    line-height: 1.25;
    pointer-events: none;
  }

  .readout-tooltip div {
    display: grid;
    grid-template-columns: 42px minmax(0, 1fr);
    align-items: baseline;
    column-gap: 6px;
  }

  .readout-tooltip span {
    color: var(--chartx-text-muted, #607279);
  }

  .readout-tooltip strong {
    min-width: 0;
    overflow: hidden;
    color: var(--chartx-text-primary, #17252b);
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    text-align: right;
    text-overflow: ellipsis;
  }

  .readout-tooltip .marker-tooltip-row {
    grid-template-columns: minmax(0, 1fr);
    margin-top: 2px;
    border-top: 1px solid var(--chartx-border, rgba(96, 114, 121, 0.18));
    padding-top: 4px;
  }

  .readout-tooltip .marker-tooltip-row strong {
    white-space: normal;
    text-align: left;
  }

  .empty-state {
    display: grid;
    place-items: center;
    padding: 16px;
    color: var(--chartx-text-muted, #607279);
    font-size: 12px;
    background:
      linear-gradient(var(--chartx-grid-major, #eef2f4) 1px, transparent 1px),
      linear-gradient(90deg, var(--chartx-grid-major, #eef2f4) 1px, transparent 1px),
      var(--chartx-surface-canvas, #fbfdfd);
    background-size: 42px 34px;
  }

  .readout {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    padding: 0 8px;
    border-top: 1px solid var(--chartx-border, #d9e2e6);
    background: var(--chartx-surface-pane, #f8faf9);
    color: var(--chartx-text-primary, #33434b);
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
    font-size: 11px;
    white-space: nowrap;
    overflow: hidden;
  }

  .readout-time {
    color: var(--chartx-text-muted, #607279);
  }

  .market-chart-surface.readout-top .readout {
    grid-row: 1;
    border-top: 0;
    border-bottom: 1px solid var(--chartx-border, #d9e2e6);
  }

  .market-chart-surface.compact .readout {
    gap: 8px;
    min-height: 0;
    padding: 0 0 0 8px;
    font-size: 11px;
  }

  .readout strong,
  .status {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .status {
    margin-left: auto;
    color: var(--chartx-text-muted, #607279);
    font-family: var(--chartx-font-ui, Inter, ui-sans-serif, system-ui, sans-serif);
  }

  .readout-actions {
    flex: 0 0 auto;
    align-self: stretch;
    display: flex;
    align-items: stretch;
    margin-left: 4px;
  }

  :global([data-phase-one-market-chart-readout-actions] button) {
    min-width: 24px;
    height: 100%;
    display: grid;
    place-items: center;
    padding: 0 5px;
    border: 0;
    border-left: 1px solid var(--chartx-border, #d9e2e6);
    background: transparent;
    color: var(--chartx-text-muted, #607279);
    font: inherit;
    cursor: pointer;
  }

  :global([data-phase-one-market-chart-readout-actions] button:hover) {
    background: var(--chartx-surface-elevated, #e7f2f4);
    color: var(--chartx-text-primary, #0f5964);
  }

  .right-dock {
    position: absolute;
    z-index: 5;
    top: 0;
    right: 0;
    bottom: 0;
    min-width: 0;
    max-width: min(42%, 320px);
    border-left: 1px solid var(--chartx-border, #9faeb5);
    background: var(--chartx-surface-pane, #f8fafb);
    box-shadow: none;
    overflow: hidden;
  }

  .right-dock.inline {
    position: relative;
    z-index: 1;
    top: auto;
    right: auto;
    bottom: auto;
    width: auto !important;
    max-width: none;
    height: 100%;
    box-shadow: none;
    grid-column: 2;
    grid-row: 1;
  }

  .price-scale-quick-controls {
    position: absolute;
    z-index: 9;
    right: 3px;
    bottom: 4px;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 1px;
    border-radius: 3px;
    background: var(--chartx-surface-canvas, #fffdf7);
  }

  .price-scale-quick-controls button {
    width: 21px;
    height: 19px;
    padding: 0;
    border: 1px solid var(--chartx-border, rgba(16, 16, 16, 0.18));
    border-radius: 2px;
    background: transparent;
    color: var(--chartx-text-muted, #607279);
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 10px;
    font-weight: 700;
    line-height: 1;
    cursor: pointer;
  }

  .price-scale-quick-controls button:hover {
    color: var(--chartx-text-primary, #101010);
    border-color: var(--chartx-focus, #2962ff);
  }

  .price-scale-quick-controls button.active {
    background: var(--chartx-focus, #2962ff);
    border-color: var(--chartx-focus, #2962ff);
    color: var(--chartx-axis-active-text, #ffffff);
  }

  .price-axis-plus-btn {
    position: absolute;
    z-index: 10;
    right: 76px;
    width: 18px;
    height: 18px;
    padding: 0;
    border: 1px solid var(--chartx-focus, #2962ff);
    border-radius: 3px;
    background: var(--chartx-surface-elevated, #ffffff);
    color: var(--chartx-focus, #2962ff);
    font-size: 13px;
    font-weight: 700;
    line-height: 16px;
    text-align: center;
    cursor: pointer;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
  }

  .price-axis-plus-btn:hover,
  .price-axis-plus-btn.open {
    background: var(--chartx-focus, #2962ff);
    color: var(--chartx-axis-active-text, #ffffff);
  }

  .chart-action-menu {
    position: absolute;
    z-index: 20;
    min-width: 210px;
    display: flex;
    flex-direction: column;
    gap: 1px;
    padding: 4px;
    border: 1px solid var(--chartx-border, rgba(16, 16, 16, 0.18));
    border-radius: 4px;
    background: var(--chartx-surface-elevated, #ffffff);
    color: var(--chartx-text-primary, #101010);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
    font-size: 11px;
  }

  .plus-action-menu {
    right: 98px;
  }

  .chart-action-menu button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    padding: 5px 8px;
    border: 0;
    border-radius: 3px;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    white-space: nowrap;
  }

  .chart-action-menu button:hover {
    background: var(--chartx-selection, rgba(41, 98, 255, 0.18));
  }

  .menu-price,
  .menu-shortcut,
  .menu-check {
    color: var(--chartx-text-muted, #607279);
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
    font-size: 10px;
  }

  .menu-divider {
    height: 1px;
    margin: 3px 4px;
    background: var(--chartx-border, rgba(16, 16, 16, 0.14));
  }

  .drawing-floating-toolbar {
    position: absolute;
    z-index: 16;
    top: 10px;
    left: 50%;
    transform: translateX(-50%);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 7px;
    border: 1px solid var(--chartx-border, rgba(16, 16, 16, 0.18));
    border-radius: 5px;
    background: var(--chartx-surface-elevated, #ffffff);
    color: var(--chartx-text-primary, #101010);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.24);
    font-size: 11px;
    max-width: calc(100% - 104px);
    overflow-x: auto;
  }

  .drawing-toolbar-group {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }

  .drawing-toolbar-sep {
    width: 1px;
    height: 15px;
    background: var(--chartx-border, rgba(16, 16, 16, 0.18));
    flex: 0 0 auto;
  }

  .drawing-color-swatch {
    width: 14px;
    height: 14px;
    padding: 0;
    border: 1.5px solid transparent;
    border-radius: 50%;
    cursor: pointer;
    flex: 0 0 auto;
  }

  .drawing-color-swatch.active {
    border-color: var(--chartx-text-primary, #ffffff);
    box-shadow: 0 0 0 1.5px var(--chartx-focus, #2962ff);
  }

  .drawing-tool-chip {
    height: 21px;
    min-width: 22px;
    padding: 0 5px;
    border: 1px solid transparent;
    border-radius: 3px;
    background: transparent;
    color: var(--chartx-text-muted, #607279);
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 10px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    white-space: nowrap;
  }

  .drawing-icon-chip {
    display: inline-grid;
    place-items: center;
    padding: 0 4px;
  }

  .drawing-tool-chip:hover:not(:disabled) {
    background: var(--chartx-selection, rgba(41, 98, 255, 0.18));
    color: var(--chartx-text-primary, #101010);
  }

  .drawing-tool-chip.active {
    background: var(--chartx-focus, #2962ff);
    border-color: var(--chartx-focus, #2962ff);
    color: var(--chartx-axis-active-text, #ffffff);
  }

  .drawing-tool-chip.danger:hover:not(:disabled) {
    color: var(--chartx-state-error, #ef4444);
  }

  .drawing-tool-chip:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .drawing-text-input {
    width: 112px;
    height: 21px;
    padding: 0 6px;
    border: 1px solid var(--chartx-border, rgba(16, 16, 16, 0.22));
    border-radius: 3px;
    background: var(--chartx-surface-pane, #f8faf9);
    color: var(--chartx-text-primary, #101010);
    font-size: 11px;
  }

  .pane-header-controls {
    position: absolute;
    z-index: 9;
    right: 84px;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 1px 2px;
    border: 1px solid var(--chartx-border, rgba(16, 16, 16, 0.14));
    border-radius: 3px;
    background: color-mix(in srgb, var(--chartx-surface-elevated, #ffffff) 88%, transparent);
    opacity: 0.72;
    transition: opacity 0.12s ease;
  }

  .pane-header-controls:hover,
  .pane-header-controls:focus-within {
    opacity: 1;
  }

  .pane-header-controls button {
    width: 18px;
    height: 17px;
    padding: 0;
    border: 0;
    border-radius: 2px;
    background: transparent;
    color: var(--chartx-text-muted, #607279);
    font-size: 11px;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  .pane-header-controls button:hover:not(:disabled) {
    background: var(--chartx-selection, rgba(41, 98, 255, 0.18));
    color: var(--chartx-text-primary, #101010);
  }

  .pane-header-controls button.active {
    background: var(--chartx-focus, #2962ff);
    color: var(--chartx-axis-active-text, #ffffff);
  }

  .pane-header-controls button.danger:hover:not(:disabled) {
    color: var(--chartx-state-error, #ef4444);
  }

  .pane-header-controls button:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  .collapsed-panes-strip {
    position: absolute;
    z-index: 9;
    left: 14px;
    bottom: 33px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
    max-width: calc(100% - 120px);
  }

  .collapsed-pane-chip {
    height: 20px;
    padding: 0 7px;
    border: 1px solid var(--chartx-border, rgba(16, 16, 16, 0.2));
    border-radius: 3px;
    background: var(--chartx-surface-elevated, #ffffff);
    color: var(--chartx-text-primary, #101010);
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 10px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  }

  .collapsed-pane-chip:hover {
    border-color: var(--chartx-focus, #2962ff);
    color: var(--chartx-focus, #2962ff);
  }
</style>
