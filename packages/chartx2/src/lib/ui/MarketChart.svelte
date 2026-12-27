<script lang="ts">
  import type { Snippet } from "svelte";
  import PhaseOneMarketChartSurface from "./PhaseOneMarketChartSurface.svelte";
  import {
    DARK_TERMINAL_CHARTX_VISUAL_THEME,
    resolveChartxVisualTheme,
    type ChartxLocale,
    type ChartxMarketPolarity,
    type ChartxMessages,
    type ChartxThemeInput,
    type ChartxThemeRevision,
  } from "../visual-theme";
  import type { PhaseOneChartOptions } from "../public/market";
  import type {
    PhaseOneMarketChartDataIdentityV1,
    PhaseOneMarketChartMountLifecycleReceiptV1,
    PhaseOneMarketChartTimeFocusCommandV1,
    PhaseOneMarketChartTimeFocusCompletionV1,
  } from "../public/market-chart-lifecycle";
  import type {
    MarketBar,
    MarketChartBandFill,
    MarketChartBarColor,
    MarketChartBgBand,
    MarketChartClickEvent,
    MarketChartCrosshairEvent,
    MarketChartDrawing,
    MarketChartFocusOptions,
    MarketChartFootprintBar,
    MarketChartHandle,
    MarketChartIndicatorPane,
    MarketChartMagnetMode,
    MarketChartMarker,
    MarketChartOverlayLine,
    MarketChartPriceActionEvent,
    MarketChartPriceLine,
    MarketChartPriceScaleMode,
    MarketChartPriceScaleState,
    MarketChartTimeUnit,
    MarketChartTradeConnector,
    MarketChartType,
    MarketChartTypeOptions,
    MarketChartVirtualRange,
    MarketChartVirtualRangePolicy,
    MarketChartVolumeProfile,
    MarketDisplayMode,
    MarketIntradayTimeshareModel,
    MarketVolumePoint,
    PhaseOneMarketChartMarkerActivationEventV1,
    PhaseOneMarketChartSurfaceChrome,
    PhaseOneMarketChartSurfaceDensity,
    PhaseOneMarketChartSurfaceLogicalRange,
    PhaseOneMarketChartSurfaceModel,
    PhaseOneMarketChartSurfaceReadoutDisplay,
    PhaseOneMarketChartSurfaceReadoutPosition,
    PhaseOneMarketChartSurfaceRightDockMode,
  } from "../public/market-chart-surface";

  export type MarketChartInputBar =
    | MarketBar
    | {
        timestamp_ms: number;
        open: number;
        high: number;
        low: number;
        close: number;
        volume?: number;
      };

  type Props = {
    symbol: string;
    timeframeLabel: string;
    bars: readonly MarketChartInputBar[];
    /** Timestamp unit of `bars` (`"s"` for Unix seconds, `"ms"` for Unix milliseconds; default `"s"`). */
    timeUnit?: MarketChartTimeUnit;
    /** Explicit volume series; when omitted and `showVolume` is true, volume is derived directly from `bars[].volume`. */
    volume?: readonly MarketVolumePoint[];
    /** When true (default) and `volume` is omitted, derives a theme-colored volume pane directly from `bars[].volume`. */
    showVolume?: boolean;
    displayMode?: MarketDisplayMode;
    chartType?: MarketChartType;
    chartTypeOptions?: MarketChartTypeOptions;
    precomputedMainSeries?: boolean;
    intradayTimeshare?: MarketIntradayTimeshareModel;
    overlays?: readonly MarketChartOverlayLine[];
    bandFills?: readonly MarketChartBandFill[];
    bgBands?: readonly MarketChartBgBand[];
    barColors?: readonly MarketChartBarColor[];
    tradeConnectors?: readonly MarketChartTradeConnector[];
    volumeProfile?: MarketChartVolumeProfile | null;
    footprintBars?: readonly MarketChartFootprintBar[];
    priceLines?: readonly MarketChartPriceLine[];
    drawings?: readonly MarketChartDrawing[];
    indicatorPanes?: readonly MarketChartIndicatorPane[];
    markers?: readonly MarketChartMarker[];
    statusLabel?: string;
    emptyLabel?: string;
    chartOptions?: PhaseOneChartOptions;
    priceFormatter?: ((value: number) => string) | null;
    timeFormatter?: ((time: number) => string) | null;
    priceScaleMode?: MarketChartPriceScaleMode;
    invertScale?: boolean;
    showSessionBreaks?: boolean;
    showLastPriceLine?: boolean;
    showCountdown?: boolean;
    timeframeSeconds?: number | null;
    magnetMode?: MarketChartMagnetMode;
    syncedCrosshairTime?: number | null;
    visiblePriceRange?: { minValue: number; maxValue: number } | null;
    virtualRange?: MarketChartVirtualRangePolicy;
    chrome?: PhaseOneMarketChartSurfaceChrome;
    density?: PhaseOneMarketChartSurfaceDensity;
    readoutPosition?: PhaseOneMarketChartSurfaceReadoutPosition;
    readoutDisplay?: PhaseOneMarketChartSurfaceReadoutDisplay;
    rightDockMode?: PhaseOneMarketChartSurfaceRightDockMode;
    rightDockOpen?: boolean;
    rightDockWidth?: string;
    showPriceAxisQuickControls?: boolean;
    showPriceAxisPlusButton?: boolean;
    showDrawingToolbar?: boolean;
    showPaneControls?: boolean;
    hideFooterBar?: boolean;
    enableContextMenu?: boolean;
    theme?: ChartxThemeInput;
    marketPolarity?: ChartxMarketPolarity;
    themeRevision?: ChartxThemeRevision;
    locale?: ChartxLocale;
    messages?: Partial<ChartxMessages>;
    selectedDrawingId?: string | null;
    readoutActions?: Snippet;
    rightDock?: Snippet;
    onVirtualRangeChange?: (range: MarketChartVirtualRange) => void;
    onMarkerActivate?: (event: PhaseOneMarketChartMarkerActivationEventV1) => void;
    onChartClick?: (event: MarketChartClickEvent) => void;
    onCrosshairMove?: (event: MarketChartCrosshairEvent) => void;
    onPriceAction?: (event: MarketChartPriceActionEvent) => void;
    onPriceScaleStateChange?: (state: MarketChartPriceScaleState) => void;
    onDisplayOptionToggle?: (option: "sessionBreaks" | "countdown", value: boolean) => void;
    onDrawingChange?: (drawing: MarketChartDrawing) => void;
    onDrawingRemove?: (drawingId: string) => void;
    onDrawingCreate?: (drawing: MarketChartDrawing) => void;
    onDrawingSelect?: (drawingId: string | null) => void;
    onIndicatorPaneReorder?: (orderedPaneIds: readonly string[]) => void;
    onIndicatorPaneRemove?: (paneId: string) => void;
    onIndicatorPaneSettings?: (paneId: string) => void;
    /** Optional legacy focus-receipt props preserved for callers still using command receipts. */
    dataIdentity?: PhaseOneMarketChartDataIdentityV1;
    timeFocusCommand?: PhaseOneMarketChartTimeFocusCommandV1 | null;
    onMountLifecycleReceipt?: (receipt: PhaseOneMarketChartMountLifecycleReceiptV1) => void;
    onTimeFocusCompletion?: (completion: PhaseOneMarketChartTimeFocusCompletionV1) => void;
  };

  let {
    symbol,
    timeframeLabel,
    bars,
    timeUnit = "s",
    volume,
    showVolume = true,
    displayMode = "candlestick",
    chartType = "candlestick",
    chartTypeOptions,
    precomputedMainSeries = false,
    intradayTimeshare,
    overlays = [],
    bandFills = [],
    bgBands = [],
    barColors = [],
    tradeConnectors = [],
    volumeProfile = null,
    footprintBars = [],
    priceLines = [],
    drawings = [],
    indicatorPanes = [],
    markers = [],
    statusLabel = "",
    emptyLabel,
    chartOptions,
    priceFormatter,
    timeFormatter,
    priceScaleMode,
    invertScale,
    showSessionBreaks = false,
    showLastPriceLine = true,
    showCountdown = false,
    timeframeSeconds = null,
    magnetMode,
    syncedCrosshairTime = null,
    visiblePriceRange,
    virtualRange,
    chrome = "integrated",
    density = "compact",
    readoutPosition = "bottom",
    readoutDisplay = "inline",
    rightDockMode = "none",
    rightDockOpen = false,
    rightDockWidth = "260px",
    showPriceAxisQuickControls = true,
    showPriceAxisPlusButton = true,
    showDrawingToolbar = true,
    showPaneControls = true,
    hideFooterBar = false,
    enableContextMenu = true,
    theme = "dark",
    marketPolarity,
    themeRevision = 0,
    locale,
    messages,
    selectedDrawingId,
    readoutActions,
    rightDock,
    onVirtualRangeChange,
    onMarkerActivate,
    onChartClick,
    onCrosshairMove,
    onPriceAction,
    onPriceScaleStateChange,
    onDisplayOptionToggle,
    onDrawingChange,
    onDrawingRemove,
    onDrawingCreate,
    onDrawingSelect,
    onIndicatorPaneReorder,
    onIndicatorPaneRemove,
    onIndicatorPaneSettings,
    dataIdentity,
    timeFocusCommand = null,
    onMountLifecycleReceipt,
    onTimeFocusCompletion,
  }: Props = $props();

  let surfaceRef = $state<MarketChartHandle | undefined>(undefined);

  function extractRawTime(bar: MarketChartInputBar): number {
    return "timestamp_ms" in bar ? bar.timestamp_ms : bar.time;
  }

  function normalizeTime(bar: MarketChartInputBar, unit: MarketChartTimeUnit): number {
    if ("timestamp_ms" in bar) {
      return Math.floor(bar.timestamp_ms / 1_000);
    }
    return unit === "ms" ? Math.floor(bar.time / 1_000) : bar.time;
  }

  function convertOneBar(
    bar: MarketChartInputBar,
    unit: MarketChartTimeUnit,
    upColor: string,
    downColor: string,
    deriveVol: boolean,
  ): { candle: MarketBar; volume: MarketVolumePoint | null } {
    const time = normalizeTime(bar, unit);
    const vol = typeof bar.volume === "number" && Number.isFinite(bar.volume) ? bar.volume : 0;
    return {
      candle: {
        time,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume: bar.volume,
      },
      volume: deriveVol
        ? {
            time,
            value: vol,
            color: bar.close >= bar.open ? upColor : downColor,
          }
        : null,
    };
  }

  // Incremental bar & derived-volume conversion cache: preserves prefix object references
  // on live tick tail updates/appends so the underlying chart engine hits its O(1) update() path.
  let cachedBarsRef: readonly MarketChartInputBar[] | null = null;
  let cachedUnit: MarketChartTimeUnit | null = null;
  let cachedDeriveVol = false;
  let cachedColorsKey = "";
  let cachedCandles: MarketBar[] = [];
  let cachedVolumes: MarketVolumePoint[] = [];

  const resolvedTheme = $derived(
    resolveChartxVisualTheme(theme, marketPolarity) ?? DARK_TERMINAL_CHARTX_VISUAL_THEME,
  );

  const normalizedSeries = $derived.by(() => {
    const next = bars;
    const unit = timeUnit;
    const deriveVol = volume === undefined && showVolume;
    const activeTheme = resolvedTheme;
    const upColor = activeTheme.colors.positive;
    const downColor = activeTheme.colors.negative;
    const colorsKey = `${upColor}|${downColor}`;

    // Fast path: already normalized Unix-second MarketBar[] with explicit or hidden volume.
    if (unit === "s" && !deriveVol) {
      const firstBar = next[0];
      if (!firstBar || !("timestamp_ms" in firstBar)) {
        return {
          candlesticks: next as readonly MarketBar[],
          volumes: volume ?? [],
        };
      }
    }

    if (
      cachedBarsRef === next &&
      cachedUnit === unit &&
      cachedDeriveVol === deriveVol &&
      cachedColorsKey === colorsKey
    ) {
      return {
        candlesticks: cachedCandles,
        volumes: volume ?? (deriveVol ? cachedVolumes : []),
      };
    }

    const prev = cachedBarsRef;
    const prevLen = prev?.length ?? 0;
    const nextLen = next.length;
    const isSameLen = nextLen === prevLen;
    const isAppendOne = nextLen === prevLen + 1;
    const isValidTailLen = isSameLen || isAppendOne;
    const canCacheContext =
      prev !== null &&
      cachedUnit === unit &&
      cachedDeriveVol === deriveVol &&
      cachedColorsKey === colorsKey &&
      prevLen >= 2 &&
      isValidTailLen;

    let canTailPatch = false;
    if (canCacheContext) {
      const prefixEnd = isSameLen ? prevLen - 2 : prevLen - 1;
      if (prev[0] === next[0] && prev[prefixEnd] === next[prefixEnd]) {
        const prevTailT = extractRawTime(prev[prevLen - 1]!);
        const nextTailT = extractRawTime(next[nextLen - 1]!);
        canTailPatch = isSameLen ? nextTailT === prevTailT : nextTailT > prevTailT;
      }
    }

    if (canTailPatch) {
      const nextCandles = cachedCandles.slice();
      const nextVolumes = deriveVol ? cachedVolumes.slice() : [];
      const converted = convertOneBar(next[nextLen - 1]!, unit, upColor, downColor, deriveVol);
      if (isSameLen) {
        nextCandles[nextLen - 1] = converted.candle;
        if (deriveVol && converted.volume !== null) {
          nextVolumes[nextLen - 1] = converted.volume;
        }
      } else {
        nextCandles.push(converted.candle);
        if (deriveVol && converted.volume !== null) {
          nextVolumes.push(converted.volume);
        }
      }
      cachedBarsRef = next;
      cachedCandles = nextCandles;
      cachedVolumes = nextVolumes;
      return {
        candlesticks: nextCandles,
        volumes: volume ?? (deriveVol ? nextVolumes : []),
      };
    }

    const nextCandles = new Array<MarketBar>(nextLen);
    const nextVolumes = deriveVol ? new Array<MarketVolumePoint>(nextLen) : [];
    for (let i = 0; i < nextLen; i += 1) {
      const converted = convertOneBar(next[i]!, unit, upColor, downColor, deriveVol);
      nextCandles[i] = converted.candle;
      if (deriveVol && converted.volume !== null) {
        nextVolumes[i] = converted.volume;
      }
    }
    cachedBarsRef = next;
    cachedUnit = unit;
    cachedDeriveVol = deriveVol;
    cachedColorsKey = colorsKey;
    cachedCandles = nextCandles;
    cachedVolumes = nextVolumes;
    return {
      candlesticks: nextCandles,
      volumes: volume ?? (deriveVol ? nextVolumes : []),
    };
  });

  const surfaceModel = $derived.by((): PhaseOneMarketChartSurfaceModel => ({
    symbol,
    timeframeLabel,
    displayMode,
    chartType,
    chartTypeOptions,
    precomputedMainSeries,
    bars: normalizedSeries.candlesticks,
    intradayTimeshare,
    volume: normalizedSeries.volumes,
    overlayLines: overlays,
    bandFills,
    bgBands,
    barColors,
    tradeConnectors,
    volumeProfile,
    footprintBars,
    priceLines,
    drawings,
    indicatorPanes,
    markers,
    statusLabel,
    emptyLabel,
    chartOptions,
    priceFormatter,
    timeFormatter,
    priceScaleMode,
    invertScale,
    showSessionBreaks,
    showLastPriceLine,
    showCountdown,
    timeframeSeconds,
    magnetMode,
    syncedCrosshairTime,
    visiblePriceRange,
    virtualRange,
  }));

  export function focusTime(time: number, options: MarketChartFocusOptions = {}): boolean {
    return surfaceRef?.focusTime(time, options) ?? false;
  }

  export function resetViewport(): void {
    surfaceRef?.resetViewport();
  }

  export function getVisibleLogicalRange(): PhaseOneMarketChartSurfaceLogicalRange | null {
    return surfaceRef?.getVisibleLogicalRange() ?? null;
  }

  export function setVisibleLogicalRange(range: PhaseOneMarketChartSurfaceLogicalRange): void {
    surfaceRef?.setVisibleLogicalRange(range);
  }
</script>

<PhaseOneMarketChartSurface
  bind:this={surfaceRef}
  model={surfaceModel}
  {chrome}
  {density}
  {readoutPosition}
  {readoutDisplay}
  {rightDockMode}
  {rightDockOpen}
  {rightDockWidth}
  {showPriceAxisQuickControls}
  {showPriceAxisPlusButton}
  {showDrawingToolbar}
  {showPaneControls}
  {hideFooterBar}
  {enableContextMenu}
  theme={resolvedTheme}
  {marketPolarity}
  {themeRevision}
  {locale}
  {messages}
  {selectedDrawingId}
  {readoutActions}
  {rightDock}
  {dataIdentity}
  {timeFocusCommand}
  {onMountLifecycleReceipt}
  {onTimeFocusCompletion}
  {onVirtualRangeChange}
  {onMarkerActivate}
  {onChartClick}
  {onCrosshairMove}
  {onPriceAction}
  {onPriceScaleStateChange}
  {onDisplayOptionToggle}
  {onDrawingChange}
  {onDrawingRemove}
  {onDrawingCreate}
  {onDrawingSelect}
  {onIndicatorPaneReorder}
  {onIndicatorPaneRemove}
  {onIndicatorPaneSettings}
/>
