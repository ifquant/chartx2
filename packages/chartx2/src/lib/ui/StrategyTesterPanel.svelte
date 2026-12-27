<script lang="ts">
  import {
    buildStrategyTesterCurveGeometry,
    resolveStrategyTesterMessages,
    type StrategyTesterAction,
    type StrategyTesterComparisonCurve,
    type StrategyTesterDrawdownRow,
    type StrategyTesterEquityPoint,
    type StrategyTesterExcursionPoint,
    type StrategyTesterFilterOption,
    type StrategyTesterMessages,
    type StrategyTesterParameterField,
    type StrategyTesterPanelModel,
    type StrategyTesterRunMetric,
    type StrategyTesterRunOption,
    type StrategyTesterSummaryMetric,
    type StrategyTesterTradeDetail,
    type StrategyTesterTradeRow,
  } from "../public/strategy-tester";
  import type {
    PhaseOneCandlestickData,
    PhaseOneHistogramData,
    PhaseOneLineData,
    PhaseOneSeriesMarker,
  } from "../public/market";
  import type {
    PhaseOneMarketChartBgBand,
    PhaseOneMarketChartCrosshairEvent,
    PhaseOneMarketChartOverlayLine,
    PhaseOneMarketChartSurfaceModel,
  } from "../public/market-chart-surface";
  import type { TradeLocationIntent } from "../public/performance";
  import {
    DEFAULT_CHARTX_VISUAL_THEME,
    resolveChartxVisualThemeFromElement,
    serializeChartxVisualThemeStyle,
    type ChartxLocale,
    type ChartxVisualTheme,
  } from "../visual-theme";
  import {
    ExcursionDistributionCanvas,
    type ExcursionViewMode,
  } from "../internal/performance/views/excursion-distribution-canvas";
  import PhaseOneMarketChartSurface from "./PhaseOneMarketChartSurface.svelte";

  const EMPTY_PANEL: StrategyTesterPanelModel = {
    title: "Strategy Tester",
    runMetrics: [],
    runOptions: [],
    activeRunOptionId: "default",
    summaryMetrics: [],
    tabs: [],
    filterOptions: [],
    activeFilterId: "all",
    trades: [],
    equityCurve: [],
    state: {
      status: "empty",
      activeTabId: "overview",
      emptyLabel: "No strategy test selected.",
    },
  };

  type Props = {
    model?: StrategyTesterPanelModel;
    density?: "default" | "compact";
    locale?: ChartxLocale;
    messages?: Partial<StrategyTesterMessages>;
    theme?: ChartxVisualTheme;
    currencySymbol?: string;
    syncedCrosshairTime?: number | null;
    onCrosshairMove?: (event: PhaseOneMarketChartCrosshairEvent) => void;
    locateOnRowClick?: boolean;
    onLocateTrade?: (intent: TradeLocationIntent) => void | Promise<void>;
    onRunAction?: (
      action: StrategyTesterAction,
      context: {
        activeRunOptionId: string;
        activeFilterId: string;
        selectedTradeId: string | null;
        parameterDraft: Record<string, string>;
        parameterDraftDirty: boolean;
      },
    ) => void | Promise<void>;
  };

  let {
    model = EMPTY_PANEL,
    density = "default",
    locale = "en-US",
    messages = undefined,
    theme = undefined,
    currencySymbol = undefined,
    syncedCrosshairTime = null,
    onCrosshairMove = undefined,
    locateOnRowClick = false,
    onLocateTrade = () => {},
    onRunAction = () => {},
  }: Props = $props();

  function metricToneClass(metric: StrategyTesterSummaryMetric): string {
    if (metric.tone === "positive") {
      return "metric-card positive";
    }
    if (metric.tone === "negative") {
      return "metric-card negative";
    }
    return "metric-card";
  }

  function runMetricToneClass(metric: StrategyTesterRunMetric): string {
    return metric.valueLabel.length > 0 ? "run-metric" : "run-metric empty";
  }

  function tradeSideClass(trade: StrategyTesterTradeRow): string {
    return trade.side === "long" ? "trade-side long" : "trade-side short";
  }

  function pointStyle(
    point: StrategyTesterEquityPoint,
    index: number,
    count: number,
    minValue: number,
    maxValue: number,
  ): string {
    if (count <= 1) {
      return "left: 50%; top: 34%;";
    }
    const horizontal = (index / (count - 1)) * 100;
    const span = maxValue - minValue;
    const norm = span === 0 ? 0.5 : (point.value - minValue) / span;
    const topPct = 62 - norm * 57.5;
    return `left: ${horizontal.toFixed(2)}%; top: ${topPct.toFixed(2)}%;`;
  }

  let rootEl = $state<HTMLElement | null>(null);
  let activeTabId = $state("overview");
  let activeRunOptionId = $state("default");
  let activeFilterId = $state("all");
  let selectedTradeId = $state<string | null>(null);
  let parameterDraft = $state<Record<string, string>>({});
  let actionBanner = $state("");
  let overlaysMenuOpen = $state(false);
  let showGrossOverlay = $state(false);
  let showBenchmarkOverlay = $state(false);
  let showRegimeMarkers = $state(false);
  let showComparisonOverlay = $state(true);
  let excursionMode = $state<ExcursionViewMode>("split");
  let lastModelStateKey = "";
  let lastParameterDraftKey = "";

  function syncSelectionForTab(nextTabId: string): void {
    activeTabId = nextTabId;
    if (selectedTradeId === null) {
      return;
    }
    const stillPresent = effectiveTrades.some((trade) => trade.id === selectedTradeId);
    if (!stillPresent) {
      selectedTradeId = null;
    }
  }

  function selectTrade(tradeId: string | null): void {
    selectedTradeId = tradeId;
    if (locateOnRowClick && tradeId !== null) {
      const detail = effectiveTradeDetails.find((entry) => entry.tradeId === tradeId);
      if (detail?.locateIntent) {
        void onLocateTrade(detail.locateIntent);
      }
    }
  }

  function selectFilter(nextFilterId: string): void {
    activeFilterId = nextFilterId;
    if (selectedTradeId === null) {
      return;
    }
    if (!visibleTrades.some((trade) => trade.id === selectedTradeId)) {
      selectedTradeId = null;
    }
  }

  function selectRunOption(nextRunOptionId: string): void {
    const nextOption = model.runOptions?.find((option) => option.id === nextRunOptionId) ?? null;
    activeRunOptionId = nextRunOptionId;
    selectedTradeId = null;
    activeFilterId = nextOption?.activeFilterId ?? nextOption?.filterOptions?.[0]?.id ?? model.activeFilterId ?? "all";
  }

  function parameterDraftFromFields(fields: readonly StrategyTesterParameterField[]): Record<string, string> {
    return Object.fromEntries(fields.map((field) => [field.id, field.value]));
  }

  function updateParameterDraft(fieldId: string, value: string): void {
    parameterDraft = {
      ...parameterDraft,
      [fieldId]: value,
    };
  }

  function parameterDraftValue(field: StrategyTesterParameterField): string {
    return parameterDraft[field.id] ?? field.value;
  }

  function resetParameterDraft(): void {
    parameterDraft = parameterDraftFromFields(effectiveParameterFields);
  }

  function runActionShell(action: StrategyTesterAction): void {
    if (action.disabled) {
      return;
    }
    if (action.requiresDirtyDraft && !parameterDraftDirty) {
      actionBanner = `${t.editParametersFirst} ${action.label}.`;
      return;
    }
    actionBanner = action.resultLabel ?? `${action.label} ${t.actionRequestedSuffix}`;
    void onRunAction(action, {
      activeRunOptionId,
      activeFilterId,
      selectedTradeId,
      parameterDraft: { ...parameterDraft },
      parameterDraftDirty,
    });
  }

  function resolveVisibleTradeIds(filter: StrategyTesterFilterOption | null): Set<string> | null {
    if (!filter?.tradeIds) {
      return null;
    }
    return new Set(filter.tradeIds);
  }

  function pointIsActive(point: StrategyTesterEquityPoint): boolean {
    if (resolvedSelectedTradeId !== null) {
      return point.tradeId === resolvedSelectedTradeId;
    }
    return point.active ?? false;
  }

  function tradeIsActive(trade: StrategyTesterTradeRow): boolean {
    if (resolvedSelectedTradeId !== null) {
      return trade.id === resolvedSelectedTradeId;
    }
    return false;
  }

  const t = $derived(resolveStrategyTesterMessages(locale, messages));
  const panelState = $derived(model.state);
  const effectiveRunOption = $derived(
    model.runOptions?.find((option) => option.id === activeRunOptionId) ?? model.runOptions?.[0] ?? null,
  );
  const effectiveRunLabel = $derived(effectiveRunOption?.runLabel ?? model.runLabel);
  const effectiveRunMetrics = $derived(effectiveRunOption?.runMetrics ?? model.runMetrics ?? []);
  const effectiveParameterFields = $derived(effectiveRunOption?.parameterFields ?? []);
  const effectiveActions = $derived(effectiveRunOption?.actions ?? []);
  const effectiveSummaryMetrics = $derived(effectiveRunOption?.summaryMetrics ?? model.summaryMetrics);
  const effectiveFilterOptions = $derived(effectiveRunOption?.filterOptions ?? model.filterOptions ?? []);
  const effectiveTrades = $derived(effectiveRunOption?.trades ?? model.trades);
  const effectiveTradeDetails = $derived(effectiveRunOption?.tradeDetails ?? model.tradeDetails ?? []);
  const effectiveEquityCurve = $derived(effectiveRunOption?.equityCurve ?? model.equityCurve);
  const effectiveSideBreakdown = $derived(effectiveRunOption?.sideBreakdown ?? model.sideBreakdown ?? []);
  const effectiveMonthlyReturns = $derived(effectiveRunOption?.monthlyReturns ?? model.monthlyReturns ?? []);
  const effectiveExcursionPoints = $derived(
    effectiveRunOption?.excursionPoints ?? model.excursionPoints ?? [],
  );
  const effectiveTopDrawdowns = $derived(
    effectiveRunOption?.topDrawdowns ?? model.topDrawdowns ?? [],
  );
  const effectiveComparisonCurves = $derived(
    effectiveRunOption?.comparisonCurves ?? model.comparisonCurves ?? [],
  );
  const resolvedTheme = $derived(
    theme ??
      (rootEl
        ? resolveChartxVisualThemeFromElement(rootEl, "tester-auto")
        : DEFAULT_CHARTX_VISUAL_THEME),
  );
  const resolvedCurrency = $derived(
    currencySymbol ?? (locale === "en-US" ? "$" : "¥"),
  );
  const activeTab = $derived(model.tabs.find((tab) => tab.id === activeTabId) ?? model.tabs[0] ?? null);
  const activeFilter = $derived(
    effectiveFilterOptions.find((option) => option.id === activeFilterId) ?? effectiveFilterOptions[0] ?? null,
  );
  const visibleTradeIds = $derived(resolveVisibleTradeIds(activeFilter));
  const visibleTrades = $derived(
    visibleTradeIds ? effectiveTrades.filter((trade) => visibleTradeIds.has(trade.id)) : effectiveTrades,
  );
  const visibleEquityCurve = $derived(
    visibleTradeIds
      ? effectiveEquityCurve.filter((point) => point.tradeId === undefined || visibleTradeIds.has(point.tradeId))
      : effectiveEquityCurve,
  );
  const equityBounds = $derived.by(() => {
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = 0; i < visibleEquityCurve.length; i += 1) {
      const v = visibleEquityCurve[i]!.value;
      if (v < minVal) minVal = v;
      if (v > maxVal) maxVal = v;
    }
    return {
      min: Number.isFinite(minVal) ? minVal : 0,
      max: Number.isFinite(maxVal) ? maxVal : 0,
    };
  });
  const parameterDraftDirty = $derived(
    effectiveParameterFields.some((field) => (parameterDraft[field.id] ?? field.value) !== field.value),
  );
  const fallbackSelectedTradeId = $derived(
    visibleEquityCurve.find((point) => point.active && point.tradeId)?.tradeId ?? null,
  );
  const resolvedSelectedTradeId = $derived(selectedTradeId ?? fallbackSelectedTradeId);
  const selectedTradeDetail = $derived(
    effectiveTradeDetails.find((detail) => detail.tradeId === resolvedSelectedTradeId) ?? null,
  );
  const hasSummary = $derived(effectiveSummaryMetrics.length > 0);
  const hasTrades = $derived(visibleTrades.length > 0);
  const hasEquity = $derived(visibleEquityCurve.length > 0);
  const curveGeometry = $derived(buildStrategyTesterCurveGeometry(visibleEquityCurve));
  const showSummary = $derived(activeTabId === "overview" || activeTabId === "ratios" || activeTabId === "trades");
  const showEquity = $derived(activeTabId === "overview" || activeTabId === "trades");
  const showTrades = $derived(activeTabId === "trades" || activeTabId === "list");
  const isAnalyticsTab = $derived(
    activeTabId === "ratios" || activeTabId === "analytics" || activeTabId === "overview",
  );
  const hasAnalyticsData = $derived(
    effectiveSideBreakdown.length > 0 || effectiveMonthlyReturns.length > 0,
  );
  const showAnalytics = $derived(isAnalyticsTab && hasAnalyticsData);
  const showExcursions = $derived(activeTabId === "excursions");
  const hasExcursionsData = $derived(
    effectiveExcursionPoints.length > 0 || effectiveTopDrawdowns.length > 0,
  );
  const renderAnchorPointButtons = $derived(visibleEquityCurve.length <= 64);

  const hasGrossOverlay = $derived(
    visibleEquityCurve.some((pt) => typeof pt.grossValue === "number" && Number.isFinite(pt.grossValue)),
  );
  const hasBenchmarkOverlay = $derived(
    visibleEquityCurve.some(
      (pt) => typeof pt.benchmarkValue === "number" && Number.isFinite(pt.benchmarkValue),
    ),
  );
  const hasRollMarkers = $derived(
    visibleEquityCurve.some((pt) => typeof pt.rollLabel === "string" && pt.rollLabel.length > 0),
  );
  const hasRegimeOverlay = $derived(hasRollMarkers || effectiveTopDrawdowns.length > 0);
  const hasComparisonOverlay = $derived(effectiveComparisonCurves.length > 0);
  const hasAnyOverlayOption = $derived.by(() => {
    if (hasGrossOverlay) return true;
    if (hasBenchmarkOverlay) return true;
    if (hasRegimeOverlay) return true;
    return hasComparisonOverlay;
  });
  const activeOverlayCount = $derived(
    (hasGrossOverlay && showGrossOverlay ? 1 : 0) +
      (hasBenchmarkOverlay && showBenchmarkOverlay ? 1 : 0) +
      (hasRegimeOverlay && showRegimeMarkers ? 1 : 0) +
      (hasComparisonOverlay && showComparisonOverlay ? effectiveComparisonCurves.length : 0),
  );

  function sanitizeAscendingLineData(raw: readonly PhaseOneLineData[]): PhaseOneLineData[] {
    if (raw.length === 0) return [];
    const sorted = [...raw]
      .filter((pt) => Number.isFinite(pt.time) && Number.isFinite(pt.value))
      .sort((a, b) => a.time - b.time);
    const out: PhaseOneLineData[] = [];
    for (const pt of sorted) {
      const tSec = Math.floor(pt.time);
      const last = out[out.length - 1];
      if (last && last.time === tSec) {
        out[out.length - 1] = { time: tSec, value: pt.value };
      } else {
        out.push({ time: tSec, value: pt.value });
      }
    }
    return out;
  }

  const equitySurfaceModel = $derived.by((): PhaseOneMarketChartSurfaceModel => {
    const pts = visibleEquityCurve;
    if (pts.length === 0) {
      return {
        symbol: model.title || "Equity",
        timeframeLabel: "EQ",
        chartType: "area",
        bars: [],
        emptyLabel: t.noEquityPoints,
      };
    }

    const bars: PhaseOneCandlestickData[] = [];
    const ddData: PhaseOneHistogramData[] = [];
    const grossLine: PhaseOneLineData[] = [];
    const benchLine: PhaseOneLineData[] = [];
    const markers: PhaseOneSeriesMarker[] = [];

    let runningPeak = pts[0]!.value;
    let prevSec = -Infinity;
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i]!;
      const rawSec =
        typeof p.timeSec === "number" && Number.isFinite(p.timeSec)
          ? Math.floor(p.timeSec)
          : 1_700_000_000 + i * 3_600;
      const tSec = i === 0 ? rawSec : Math.max(prevSec + 1, rawSec);
      prevSec = tSec;

      if (p.value > runningPeak) runningPeak = p.value;
      const ddRatio =
        typeof p.drawdown === "number" && Number.isFinite(p.drawdown)
          ? Math.max(0, Math.abs(p.drawdown))
          : runningPeak > 0
            ? Math.max(0, (runningPeak - p.value) / runningPeak)
            : 0;
      const ddPct = -Number((ddRatio * 100).toFixed(3));

      bars.push({
        time: tSec,
        open: p.value,
        high: p.value,
        low: p.value,
        close: p.value,
      });
      ddData.push({
        time: tSec,
        value: ddPct,
        color: resolvedTheme.colors.negative,
      });

      if (typeof p.grossValue === "number" && Number.isFinite(p.grossValue)) {
        grossLine.push({ time: tSec, value: p.grossValue });
      }
      if (typeof p.benchmarkValue === "number" && Number.isFinite(p.benchmarkValue)) {
        benchLine.push({ time: tSec, value: p.benchmarkValue });
      }
      if (showRegimeMarkers && p.rollLabel) {
        markers.push({
          markerId: `roll-${i}-${tSec}`,
          time: tSec,
          position: "aboveBar",
          shape: "circle",
          color: resolvedTheme.colors.warning,
          text: p.rollLabel,
        });
      }
    }

    const overlayLines: PhaseOneMarketChartOverlayLine[] = [];
    if (showGrossOverlay && grossLine.length > 0) {
      overlayLines.push({
        id: "gross-equity",
        label: t.overlayGrossLabel ?? "Gross",
        color: resolvedTheme.colors.info,
        lineWidth: 1.5,
        lineStyle: "dashed",
        data: grossLine,
      });
    }
    if (showBenchmarkOverlay && benchLine.length > 0) {
      overlayLines.push({
        id: "benchmark-equity",
        label: t.overlayBenchmarkLabel ?? "Buy & Hold",
        color: resolvedTheme.colors.secondarySeries,
        lineWidth: 1.6,
        lineStyle: "dotted",
        data: benchLine,
      });
    }
    if (showComparisonOverlay && effectiveComparisonCurves.length > 0) {
      const fallbackColors = [
        resolvedTheme.colors.secondarySeries,
        resolvedTheme.colors.positive,
        resolvedTheme.colors.warning,
      ];
      effectiveComparisonCurves.forEach((curve: StrategyTesterComparisonCurve, idx: number) => {
        const cleaned = sanitizeAscendingLineData(
          curve.points.map((pt) => ({ time: pt.timeSec, value: pt.value })),
        );
        if (cleaned.length > 0) {
          overlayLines.push({
            id: `cmp-${curve.id}`,
            label: curve.label,
            color: curve.color ?? fallbackColors[idx % fallbackColors.length],
            lineWidth: 1.7,
            lineStyle: curve.lineStyle ?? "solid",
            data: cleaned,
          });
        }
      });
    }

    const bgBands: PhaseOneMarketChartBgBand[] = [];
    if (showRegimeMarkers && effectiveTopDrawdowns.length > 0) {
      for (const dd of effectiveTopDrawdowns.slice(0, 5)) {
        if (dd.peakTimeSec !== undefined && dd.troughTimeSec !== undefined) {
          bgBands.push({
            id: dd.id,
            startTime: dd.peakTimeSec,
            endTime: dd.recoveryTimeSec ?? dd.troughTimeSec,
            color: resolvedTheme.colors.selection,
          });
        }
      }
    }

    let minEquity = Infinity;
    let maxEquity = -Infinity;
    for (const bar of bars) {
      if (bar.close < minEquity) minEquity = bar.close;
      if (bar.close > maxEquity) maxEquity = bar.close;
    }
    for (const overlay of overlayLines) {
      for (const pt of overlay.data) {
        if (pt.value < minEquity) minEquity = pt.value;
        if (pt.value > maxEquity) maxEquity = pt.value;
      }
    }
    const equitySpan = Number.isFinite(minEquity) && Number.isFinite(maxEquity) ? maxEquity - minEquity : 0;
    const equityPad =
      equitySpan > 0
        ? equitySpan * 0.1
        : Math.max(1, Math.abs(Number.isFinite(maxEquity) ? maxEquity : 100) * 0.02);
    const paddedEquityRange =
      Number.isFinite(minEquity) && Number.isFinite(maxEquity)
        ? { minValue: minEquity - equityPad, maxValue: maxEquity + equityPad }
        : null;

    return {
      symbol: "NAV",
      timeframeLabel: "",
      statusLabel: "",
      chartType: "area",
      bars,
      overlayLines: overlayLines.length > 0 ? overlayLines : undefined,
      bgBands: bgBands.length > 0 ? bgBands : undefined,
      markers: markers.length > 0 ? markers : undefined,
      showSessionBreaks: false,
      showCountdown: false,
      showLastPriceLine: true,
      visiblePriceRange: paddedEquityRange,
      syncedCrosshairTime: syncedCrosshairTime ?? null,
      priceFormatter: (val: number) => {
        const abs = Math.abs(val);
        if (abs >= 1_000_000) return `${resolvedCurrency}${(val / 1_000_000).toFixed(2)}M`;
        if (abs >= 10_000) return `${resolvedCurrency}${(val / 1_000).toFixed(1)}k`;
        return `${resolvedCurrency}${Math.round(val).toLocaleString()}`;
      },
      indicatorPanes: [
        {
          id: "underwater-dd",
          title: `${t.maxDrawdownLabel} (%)`,
          height: density === "compact" ? 50 : 64,
          removable: false,
          configurable: false,
          reorderable: false,
          series: [
            {
              id: "underwater-dd-hist",
              kind: "histogram",
              label: "DD%",
              color: resolvedTheme.colors.negative,
              data: ddData,
            },
          ],
        },
      ],
    };
  });

  function selectExcursionPoint(pt: StrategyTesterExcursionPoint): void {
    selectedTradeId = pt.tradeId;
    if (locateOnRowClick && pt.locateIntent) {
      void onLocateTrade(pt.locateIntent);
    }
  }

  function selectDrawdownRow(dd: StrategyTesterDrawdownRow): void {
    if (dd.locateIntent) {
      void onLocateTrade(dd.locateIntent);
    }
  }

  function mountExcursionCanvas(node: HTMLCanvasElement) {
    const instance = new ExcursionDistributionCanvas(
      node,
      {
        mode: excursionMode,
        points: effectiveExcursionPoints,
        selectedTradeId: resolvedSelectedTradeId,
        theme: resolvedTheme,
        locale,
        currencySymbol: resolvedCurrency,
      },
      selectExcursionPoint,
    );

    $effect(() => {
      instance.update({
        mode: excursionMode,
        points: effectiveExcursionPoints,
        selectedTradeId: resolvedSelectedTradeId,
        theme: resolvedTheme,
        locale,
        currencySymbol: resolvedCurrency,
      });
    });

    return {
      destroy() {
        instance.destroy();
      },
    };
  }

  $effect(() => {
    const nextModelStateKey = `${model.title}:${model.runLabel ?? ""}:${model.state.activeTabId}:${model.activeRunOptionId ?? ""}:${model.activeFilterId ?? ""}`;
    if (nextModelStateKey !== lastModelStateKey) {
      lastModelStateKey = nextModelStateKey;
      selectedTradeId = null;
      activeTabId = model.state.activeTabId;
      activeRunOptionId = model.activeRunOptionId ?? model.runOptions?.[0]?.id ?? "default";
      activeFilterId = model.activeFilterId ?? model.filterOptions?.[0]?.id ?? "all";
    }
  });

  $effect(() => {
    if (model.tabs.length > 0 && model.tabs.every((tab) => tab.id !== activeTabId)) {
      activeTabId = model.state.activeTabId;
    }
  });

  $effect(() => {
    if ((model.runOptions?.length ?? 0) > 0 && model.runOptions?.every((option) => option.id !== activeRunOptionId)) {
      activeRunOptionId = model.activeRunOptionId ?? model.runOptions?.[0]?.id ?? "default";
    }
  });

  $effect(() => {
    if (effectiveFilterOptions.length > 0 && effectiveFilterOptions.every((option) => option.id !== activeFilterId)) {
      activeFilterId = effectiveRunOption?.activeFilterId ?? model.activeFilterId ?? effectiveFilterOptions[0]?.id ?? "all";
    }
  });

  $effect(() => {
    const nextParameterDraftKey = `${activeRunOptionId}:${effectiveParameterFields.map((field) => `${field.id}=${field.value}`).join("|")}`;
    if (lastParameterDraftKey !== nextParameterDraftKey) {
      lastParameterDraftKey = nextParameterDraftKey;
      parameterDraft = parameterDraftFromFields(effectiveParameterFields);
      actionBanner = "";
    }
  });

  function heatmapCellTone(value: number | null): string {
    if (value === null || !Number.isFinite(value) || Math.abs(value) < 1e-6) {
      return "heat-neutral";
    }
    if (value >= 3) return "heat-pos-strong";
    if (value > 0) return "heat-pos";
    if (value <= -3) return "heat-neg-strong";
    return "heat-neg";
  }
</script>

<section
  bind:this={rootEl}
  class="strategy-tester-panel"
  class:compact={density === "compact"}
  style={theme ? serializeChartxVisualThemeStyle(theme) : undefined}
  data-strategy-tester-panel
  data-strategy-tester-density={density}
  data-strategy-tester-locale={locale}
  data-strategy-tester-state={panelState.status}
  data-strategy-tester-active-tab={activeTabId}
>
  <header class="panel-header">
    <div>
      <p class="eyebrow">{t.eyebrow}</p>
      <h2>{model.title || t.defaultTitle}</h2>
    </div>
    {#if effectiveRunLabel}
      <p class="run-label" data-strategy-tester-run>{effectiveRunLabel}</p>
    {/if}
  </header>

  {#if (model.runOptions?.length ?? 0) > 0}
    <nav class="run-options" aria-label={t.runsAriaLabel} data-strategy-tester-run-options>
      {#each model.runOptions ?? [] as option}
        <button
          type="button"
          class:active={option.id === activeRunOptionId}
          class="run-option-chip"
          data-strategy-tester-run-option={option.id}
          data-strategy-tester-run-option-active={option.id === activeRunOptionId ? "true" : "false"}
          onclick={() => selectRunOption(option.id)}
        >
          <span>{option.label}</span>
          {#if option.badgeLabel}
            <span class="filter-badge">{option.badgeLabel}</span>
          {/if}
        </button>
      {/each}
    </nav>
  {/if}

  {#if model.tabs.length > 0}
    <nav class="tabs" aria-label={t.tabsAriaLabel} data-strategy-tester-tabs>
      {#each model.tabs as tab}
        <button
          type="button"
          class:active={tab.id === activeTabId}
          class:disabled={tab.disabled}
          class="tab-chip"
          data-strategy-tester-tab={tab.id}
          data-strategy-tester-tab-active={tab.id === activeTabId ? "true" : "false"}
          data-strategy-tester-tab-disabled={tab.disabled ? "true" : "false"}
          disabled={tab.disabled}
          aria-pressed={tab.id === activeTabId ? "true" : "false"}
          onclick={() => {
            if (tab.disabled) {
              return;
            }
            syncSelectionForTab(tab.id);
          }}
        >
          <span>{tab.label}</span>
          {#if tab.badgeLabel}
            <span class="tab-badge">{tab.badgeLabel}</span>
          {/if}
        </button>
      {/each}
    </nav>
  {/if}

  {#if effectiveFilterOptions.length > 0}
    <nav class="filters" aria-label={t.filtersAriaLabel} data-strategy-tester-filters>
      {#each effectiveFilterOptions as filter}
        <button
          type="button"
          class:active={filter.id === activeFilterId}
          class:disabled={filter.disabled}
          class="filter-chip"
          data-strategy-tester-filter={filter.id}
          data-strategy-tester-filter-active={filter.id === activeFilterId ? "true" : "false"}
          data-strategy-tester-filter-disabled={filter.disabled ? "true" : "false"}
          disabled={filter.disabled}
          onclick={() => {
            if (filter.disabled) {
              return;
            }
            selectFilter(filter.id);
          }}
        >
          <span>{filter.label}</span>
          {#if filter.badgeLabel}
            <span class="filter-badge">{filter.badgeLabel}</span>
          {/if}
        </button>
      {/each}
    </nav>
  {/if}

  {#if effectiveRunMetrics.length > 0}
    <section class="run-metrics" data-strategy-tester-run-metrics>
      {#each effectiveRunMetrics as metric}
        <article class={runMetricToneClass(metric)} data-strategy-tester-run-metric={metric.id}>
          <span>{metric.label}</span>
          <strong>{metric.valueLabel}</strong>
        </article>
      {/each}
    </section>
  {/if}

  {#if effectiveParameterFields.length > 0}
    <section
      class="parameter-shell-card"
      data-strategy-tester-parameter-shell
      data-strategy-tester-parameter-dirty={parameterDraftDirty ? "true" : "false"}
    >
      <div class="section-header">
        <div class="trade-detail-title-block">
          <h3>{t.parameterSetHeading}</h3>
          <span class="section-detail">
            {parameterDraftDirty ? t.draftDiverges : t.draftMatches}
          </span>
        </div>
        <button
          type="button"
          class="parameter-reset-button"
          data-strategy-tester-parameter-reset
          disabled={!parameterDraftDirty}
          onclick={resetParameterDraft}
        >
          {t.resetDraft}
        </button>
      </div>
      <div class="parameter-grid">
        {#key activeRunOptionId}
          {#each effectiveParameterFields as field (field.id)}
            <label class="parameter-field" data-strategy-tester-parameter-field={field.id}>
              <span>{field.label}</span>
              {#if field.kind === "select"}
                <select
                  data-strategy-tester-parameter-input={field.id}
                  value={parameterDraftValue(field)}
                  onchange={(event) => updateParameterDraft(field.id, (event.currentTarget as HTMLSelectElement).value)}
                >
                  {#each field.options ?? [] as option (option.value)}
                    <option value={option.value}>{option.label}</option>
                  {/each}
                </select>
              {:else}
                <div class="parameter-input-row">
                  <input
                    type="number"
                    step={field.step ?? 1}
                    data-strategy-tester-parameter-input={field.id}
                    value={parameterDraftValue(field)}
                    oninput={(event) => updateParameterDraft(field.id, (event.currentTarget as HTMLInputElement).value)}
                  />
                  {#if field.suffixLabel}
                    <span class="parameter-suffix">{field.suffixLabel}</span>
                  {/if}
                </div>
              {/if}
            </label>
          {/each}
        {/key}
      </div>
    </section>
  {/if}

  {#if effectiveActions.length > 0}
    <section class="action-shell-card" data-strategy-tester-action-shell>
      <div class="section-header">
        <div class="trade-detail-title-block">
          <h3>{t.runActionsHeading}</h3>
          <span class="section-detail">{t.runActionsDetail}</span>
        </div>
      </div>
      <div class="action-shell-row">
        {#each effectiveActions as action}
          <button
            type="button"
            class:primary={action.tone === "primary"}
            class="tester-action-button"
            data-strategy-tester-action={action.id}
            disabled={action.disabled ?? false}
            onclick={() => runActionShell(action)}
          >
            {action.label}
          </button>
        {/each}
      </div>
      {#if actionBanner}
        <p class="action-banner" data-strategy-tester-action-banner>{actionBanner}</p>
      {/if}
    </section>
  {/if}

  {#if selectedTradeDetail}
    <section class="trade-detail-card" data-strategy-tester-trade-detail={selectedTradeDetail.tradeId}>
      <div class="section-header">
        <div class="trade-detail-title-block">
          <h3>{selectedTradeDetail.title ?? t.selectedTradeFallback}</h3>
          {#if selectedTradeDetail.subtitle}
            <span class="section-detail">{selectedTradeDetail.subtitle}</span>
          {/if}
        </div>
        {#if selectedTradeDetail.statusLabel}
          <span class="trade-detail-status">{selectedTradeDetail.statusLabel}</span>
        {/if}
      </div>
      <div class="trade-detail-grid">
        {#each selectedTradeDetail.fields as field}
          <article data-strategy-tester-trade-detail-field={field.id}>
            <small>{field.label}</small>
            <strong>{field.valueLabel}</strong>
          </article>
        {/each}
      </div>
      {#if selectedTradeDetail.locateIntent}
        <button
          type="button"
          class="locate-trade-button"
          data-strategy-tester-locate-trade={selectedTradeDetail.tradeId}
          onclick={() => {
            void onLocateTrade(selectedTradeDetail.locateIntent!);
          }}
        >
          {selectedTradeDetail.locateLabel ?? t.locateOnChart}
        </button>
      {/if}
    </section>
  {/if}

  {#if panelState.status === "error"}
    <div class="state-banner error" data-strategy-tester-error>
      <strong>{t.errorHeading}</strong>
      <span>{panelState.errorLabel ?? t.errorFallback}</span>
    </div>
  {:else if panelState.status === "empty"}
    <div class="state-banner empty" data-strategy-tester-empty>
      <strong>{t.emptyHeading}</strong>
      <span>{panelState.emptyLabel ?? t.emptyFallback}</span>
    </div>
  {:else}
    {#if panelState.status === "loading"}
      <div class="state-banner loading" data-strategy-tester-loading>
        <strong>{t.loadingHeading}</strong>
        <span>{panelState.statusLabel ?? t.loadingFallback}</span>
      </div>
    {/if}

    <div class="panel-grid">
      {#if showSummary}
      <section class="summary-card" data-strategy-tester-section="summary">
        <div class="section-header">
          <h3>{t.summaryHeading}</h3>
          {#if activeTab}
            <span class="section-detail" data-strategy-tester-active-tab-label>{activeTab.label}</span>
          {/if}
        </div>
        {#if hasSummary}
          <div class="metric-grid">
            {#each effectiveSummaryMetrics as metric}
              <article
                class={metricToneClass(metric)}
                data-strategy-tester-metric={metric.id}
              >
                <p class="metric-label">{metric.label}</p>
                <strong class="metric-value">{metric.valueLabel}</strong>
                {#if metric.detailLabel}
                  <span class="metric-detail">{metric.detailLabel}</span>
                {/if}
              </article>
            {/each}
          </div>
        {:else}
          <p class="section-empty" data-strategy-tester-summary-empty>{t.noSummaryMetrics}</p>
        {/if}
      </section>
      {/if}

      {#if showEquity}
      <section class="equity-card" data-strategy-tester-section="equity">
        <div class="section-header">
          <h3>{t.equityCurveHeading}</h3>
          <div class="equity-header-controls">
            {#if hasAnyOverlayOption}
              <button
                type="button"
                class="overlays-toggle-btn"
                class:active={overlaysMenuOpen || activeOverlayCount > 0}
                data-strategy-tester-overlays-btn
                onclick={() => (overlaysMenuOpen = !overlaysMenuOpen)}
              >
                <span>{t.overlaysButtonLabel ?? "Overlays"}</span>
                {#if activeOverlayCount > 0}
                  <span class="overlay-count-badge">{activeOverlayCount}</span>
                {/if}
              </button>
            {/if}
            <span class="section-detail">{visibleEquityCurve.length} {t.pointsUnit}</span>
          </div>
        </div>
        {#if overlaysMenuOpen && hasAnyOverlayOption}
          <div class="overlays-popover" data-strategy-tester-overlays-menu>
            {#if hasGrossOverlay}
              <button
                type="button"
                class="overlay-chip"
                class:active={showGrossOverlay}
                data-strategy-tester-overlay-toggle="gross"
                data-strategy-tester-overlay-active={showGrossOverlay ? "true" : "false"}
                onclick={() => (showGrossOverlay = !showGrossOverlay)}
              >
                {t.overlayGrossLabel ?? "Gross (Zero Cost)"}
              </button>
            {/if}
            {#if hasBenchmarkOverlay}
              <button
                type="button"
                class="overlay-chip"
                class:active={showBenchmarkOverlay}
                data-strategy-tester-overlay-toggle="benchmark"
                data-strategy-tester-overlay-active={showBenchmarkOverlay ? "true" : "false"}
                onclick={() => (showBenchmarkOverlay = !showBenchmarkOverlay)}
              >
                {t.overlayBenchmarkLabel ?? "Benchmark (Buy & Hold)"}
              </button>
            {/if}
            {#if hasRegimeOverlay}
              <button
                type="button"
                class="overlay-chip"
                class:active={showRegimeMarkers}
                data-strategy-tester-overlay-toggle="markers"
                data-strategy-tester-overlay-active={showRegimeMarkers ? "true" : "false"}
                onclick={() => (showRegimeMarkers = !showRegimeMarkers)}
              >
                {t.overlayMarkersLabel ?? "Regimes & Drawdown Bands"}
              </button>
            {/if}
            {#if hasComparisonOverlay}
              <button
                type="button"
                class="overlay-chip"
                class:active={showComparisonOverlay}
                data-strategy-tester-overlay-toggle="compare"
                data-strategy-tester-overlay-active={showComparisonOverlay ? "true" : "false"}
                onclick={() => (showComparisonOverlay = !showComparisonOverlay)}
              >
                {t.overlayCompareLabel ?? "Comparison Runs"} ({effectiveComparisonCurves.length})
              </button>
            {/if}
          </div>
        {/if}
        {#if hasEquity}
          <div class="equity-viewport" data-strategy-tester-equity>
            <div
              class="equity-chart-host"
              data-strategy-tester-equity-chart
              data-strategy-tester-equity-svg
              data-strategy-tester-drawdown-svg
            >
              <PhaseOneMarketChartSurface
                model={equitySurfaceModel}
                chrome="integrated"
                density="compact"
                readoutDisplay="tooltip"
                showPriceAxisQuickControls={false}
                showPriceAxisPlusButton={false}
                showDrawingToolbar={false}
                showPaneControls={false}
                enableContextMenu={false}
                theme={resolvedTheme}
                {locale}
                {onCrosshairMove}
              />
            </div>
            {#if renderAnchorPointButtons}
              {#each visibleEquityCurve as point, index}
                <button
                  type="button"
                  class:active={pointIsActive(point)}
                  class="equity-point"
                  style={pointStyle(point, index, visibleEquityCurve.length, equityBounds.min, equityBounds.max)}
                  data-strategy-tester-equity-point={point.id}
                  data-strategy-tester-equity-active={pointIsActive(point) ? "true" : "false"}
                  aria-label={`${point.timeLabel} ${point.equityLabel}`}
                  onclick={() => selectTrade(point.tradeId ?? null)}
                ></button>
              {/each}
            {/if}
          </div>
          <div class="equity-footer">
            <div>
              <p class="section-detail">{t.firstLabel}</p>
              <strong>{visibleEquityCurve[0]?.equityLabel ?? "--"}</strong>
            </div>
            <div>
              <p class="section-detail">{t.maxDrawdownLabel}</p>
              <strong class="dd-val">-{(curveGeometry.maxDrawdownRatio * 100).toFixed(2)}%</strong>
            </div>
            <div class="equity-last" data-strategy-tester-equity-last={visibleEquityCurve[visibleEquityCurve.length - 1]?.id ?? ""}>
              <p class="section-detail">{t.latestLabel}</p>
              <strong>{visibleEquityCurve[visibleEquityCurve.length - 1]?.equityLabel ?? "--"}</strong>
            </div>
          </div>
        {:else}
          <p class="section-empty" data-strategy-tester-equity-empty>{t.noEquityPoints}</p>
        {/if}
      </section>
      {/if}

      {#if showTrades}
      <section class="trades-card" data-strategy-tester-section="trades">
        <div class="section-header">
          <h3>{t.tradesHeading}</h3>
          <span class="section-detail">{visibleTrades.length} {t.rowsUnit}</span>
        </div>
        {#if hasTrades}
          <div class="trade-table" role="table" aria-label={t.tradesAriaLabel}>
            <div class="trade-table-head" role="rowgroup">
              <div class="trade-row header" role="row">
                <span role="columnheader">{t.sideColumn}</span>
                <span role="columnheader">{t.entryColumn}</span>
                <span role="columnheader">{t.exitColumn}</span>
                <span role="columnheader">{t.pnlColumn}</span>
              </div>
            </div>
            <div class="trade-table-body" role="rowgroup" data-strategy-tester-trades>
              {#each visibleTrades as trade}
                <button
                  type="button"
                  class:active={tradeIsActive(trade)}
                  class="trade-row"
                  role="row"
                  data-strategy-tester-trade-row={trade.id}
                  data-strategy-tester-trade-active={tradeIsActive(trade) ? "true" : "false"}
                  onclick={() => selectTrade(trade.id)}
                >
                  <div class="trade-main" role="cell">
                    <span class={tradeSideClass(trade)}>
                      {trade.side === "long" ? t.sideLong : t.sideShort}
                    </span>
                    {#if trade.symbolLabel}
                      <span class="trade-symbol">{trade.symbolLabel}</span>
                    {/if}
                  </div>
                  <div role="cell">
                    <strong>{trade.entryTimeLabel}</strong>
                    {#if trade.entryPriceLabel}
                      <span>{trade.entryPriceLabel}</span>
                    {/if}
                  </div>
                  <div role="cell">
                    <strong>{trade.exitTimeLabel}</strong>
                    {#if trade.exitPriceLabel}
                      <span>{trade.exitPriceLabel}</span>
                    {/if}
                  </div>
                  <div role="cell" class="trade-pnl-cell">
                    <strong>{trade.pnlLabel}</strong>
                    {#if trade.maeLabel || trade.mfeLabel}
                      <span class="trade-excursion" data-strategy-tester-trade-excursion={trade.id}>
                        {trade.maeLabel ? `MAE ${trade.maeLabel}` : ""}{trade.maeLabel && trade.mfeLabel ? " · " : ""}{trade.mfeLabel ? `MFE ${trade.mfeLabel}` : ""}
                      </span>
                    {/if}
                    {#if trade.durationLabel || trade.quantityLabel || trade.statusLabel}
                      <span>
                        {trade.durationLabel ?? trade.quantityLabel ?? trade.statusLabel}
                      </span>
                    {/if}
                  </div>
                </button>
              {/each}
            </div>
          </div>
        {:else}
          <p class="section-empty" data-strategy-tester-trades-empty>
            {t.noMatchingTradesPrefix}{activeFilter?.label ?? t.currentFilterFallback}.
          </p>
        {/if}
      </section>
      {/if}

      {#if showAnalytics}
        {#if effectiveSideBreakdown.length > 0}
          <section class="analytics-card" data-strategy-tester-section="breakdown">
            <div class="section-header">
              <h3>{t.sideBreakdownHeading ?? "Long / Short Breakdown"}</h3>
            </div>
            <div class="breakdown-table" role="table">
              <div class="breakdown-row header" role="row">
                <span role="columnheader">{t.summaryHeading}</span>
                <span role="columnheader">{t.allColumn ?? "All"}</span>
                <span role="columnheader">{t.longColumn ?? "Long"}</span>
                <span role="columnheader">{t.shortColumn ?? "Short"}</span>
              </div>
              {#each effectiveSideBreakdown as row}
                <div class="breakdown-row" role="row" data-strategy-tester-breakdown-row={row.id}>
                  <span role="cell" class="breakdown-label">{row.label}</span>
                  <span role="cell" class="num num-strong">{row.allValue}</span>
                  <span role="cell" class="num">{row.longValue}</span>
                  <span role="cell" class="num">{row.shortValue}</span>
                </div>
              {/each}
            </div>
          </section>
        {/if}

        {#if effectiveMonthlyReturns.length > 0}
          <section class="analytics-card" data-strategy-tester-section="monthly-returns">
            <div class="section-header">
              <h3>{t.monthlyReturnsHeading ?? "Monthly Returns (%)"}</h3>
            </div>
            <div class="heatmap-scroll">
              <table class="heatmap-table" data-strategy-tester-monthly-heatmap>
                <thead>
                  <tr>
                    <th>{t.yearColumn ?? "Year"}</th>
                    {#each [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as m}
                      <th>{m}M</th>
                    {/each}
                    <th>{t.totalColumn ?? "Total"}</th>
                  </tr>
                </thead>
                <tbody>
                  {#each effectiveMonthlyReturns as row}
                    <tr data-strategy-tester-heatmap-year={row.year}>
                      <td class="heat-year">{row.year}</td>
                      {#each row.months as cell}
                        <td class={`heat-cell ${heatmapCellTone(cell.returnPct)}`}>
                          {cell.label}
                        </td>
                      {/each}
                      <td class={`heat-cell heat-total ${heatmapCellTone(row.yearReturnPct)}`}>
                        {row.yearLabel}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </section>
        {/if}
      {/if}

      {#if showExcursions}
        <section class="analytics-card excursions-card" data-strategy-tester-section="excursions">
          <div class="section-header">
            <h3>{t.excursionsHeading ?? "Excursion & Distribution"}</h3>
            <div class="excursion-mode-bar" data-strategy-tester-excursion-modes>
              <button
                type="button"
                class="overlay-chip"
                class:active={excursionMode === "split"}
                data-strategy-tester-excursion-mode="split"
                onclick={() => (excursionMode = "split")}
              >
                {t.splitExcursionLabel ?? "All Views"}
              </button>
              <button
                type="button"
                class="overlay-chip"
                class:active={excursionMode === "mae"}
                data-strategy-tester-excursion-mode="mae"
                onclick={() => (excursionMode = "mae")}
              >
                {t.maeScatterLabel ?? "MAE vs P&L"}
              </button>
              <button
                type="button"
                class="overlay-chip"
                class:active={excursionMode === "mfe"}
                data-strategy-tester-excursion-mode="mfe"
                onclick={() => (excursionMode = "mfe")}
              >
                {t.mfeScatterLabel ?? "MFE vs P&L"}
              </button>
              <button
                type="button"
                class="overlay-chip"
                class:active={excursionMode === "histogram"}
                data-strategy-tester-excursion-mode="histogram"
                onclick={() => (excursionMode = "histogram")}
              >
                {t.pnlHistogramLabel ?? "P&L Distribution"}
              </button>
            </div>
          </div>
          {#if effectiveExcursionPoints.length > 0}
            <div class="excursion-canvas-wrap" data-strategy-tester-excursion-canvas-wrap>
              <canvas
                class="excursion-canvas"
                data-strategy-tester-excursion-canvas
                use:mountExcursionCanvas
              ></canvas>
            </div>
          {:else if !hasExcursionsData}
            <p class="section-empty" data-strategy-tester-excursions-empty>
              {t.noExcursionsLabel ?? "No closed-trade excursions available."}
            </p>
          {/if}

          {#if effectiveTopDrawdowns.length > 0}
            <div class="top-drawdowns-block" data-strategy-tester-section="top-drawdowns">
              <h4 class="sub-heading">{t.topDrawdownsHeading ?? "Top Drawdown Episodes"}</h4>
              <div class="drawdowns-table" role="table">
                <div class="drawdown-row header" role="row">
                  <span role="columnheader">{t.drawdownRankColumn ?? "#"}</span>
                  <span role="columnheader">{t.drawdownDepthColumn ?? "Depth"}</span>
                  <span role="columnheader">{t.drawdownWindowColumn ?? "Peak → Trough"}</span>
                  <span role="columnheader">{t.drawdownDurationColumn ?? "Bars / Recovery"}</span>
                </div>
                {#each effectiveTopDrawdowns as dd}
                  <button
                    type="button"
                    class="drawdown-row"
                    role="row"
                    data-strategy-tester-drawdown-row={dd.id}
                    onclick={() => selectDrawdownRow(dd)}
                  >
                    <span role="cell" class="num">#{dd.rank}</span>
                    <span role="cell" class="num dd-val">{dd.depthLabel}</span>
                    <span role="cell">{dd.windowLabel}</span>
                    <span role="cell" class="num">{dd.durationLabel}</span>
                  </button>
                {/each}
              </div>
            </div>
          {/if}
        </section>
      {/if}
    </div>
  {/if}
</section>

<style>
  .strategy-tester-panel {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
    padding: 1rem;
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.18));
    border-radius: var(--chartx-radius, 0.9rem);
    background: var(--chartx-surface-pane, rgba(15, 23, 42, 0.78));
    color: var(--chartx-text-primary, #e2e8f0);
  }

  .strategy-tester-panel.compact {
    gap: 6px;
    padding: 8px;
    border-radius: 3px;
    font-size: 11px;
  }

  .strategy-tester-panel.compact .panel-header h2 {
    font-size: 12px;
  }

  .strategy-tester-panel.compact .eyebrow {
    display: none;
  }

  .strategy-tester-panel.compact .tab-chip {
    padding: 3px 8px;
    border-radius: 2px;
    font-size: 11px;
  }

  .strategy-tester-panel.compact .summary-card,
  .strategy-tester-panel.compact .equity-card,
  .strategy-tester-panel.compact .trades-card,
  .strategy-tester-panel.compact .trade-detail-card {
    padding: 6px 8px;
    border-radius: 3px;
  }

  .strategy-tester-panel.compact .metric-card {
    padding: 5px 7px;
    border-radius: 3px;
  }

  .strategy-tester-panel.compact .metric-value {
    font-size: 13px;
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
  }

  .strategy-tester-panel.compact .equity-viewport {
    height: 168px;
    min-height: 168px;
    margin-top: 4px;
  }

  .strategy-tester-panel.compact .trade-row {
    padding: 4px 2px;
    font-size: 11px;
  }

  .panel-header,
  .section-header,
  .equity-footer,
  .trade-main {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .eyebrow,
  .section-detail,
  .metric-label,
  .metric-detail,
  .trade-row span,
  .run-label {
    color: var(--chartx-text-muted, #94a3b8);
    font-size: 0.78rem;
  }

  h2,
  h3,
  p {
    margin: 0;
  }

  .tabs,
  .run-options,
  .filters,
  .run-metrics,
  .metric-grid,
  .panel-grid {
    display: grid;
    gap: 0.75rem;
  }

  .tabs {
    grid-template-columns: repeat(auto-fit, minmax(7rem, max-content));
  }

  .run-options {
    grid-template-columns: repeat(auto-fit, minmax(7rem, max-content));
  }

  .filters {
    grid-template-columns: repeat(auto-fit, minmax(7rem, max-content));
  }

  .run-metrics {
    grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
  }

  .tab-chip,
  .metric-card,
  .run-metric,
  .parameter-shell-card,
  .action-shell-card,
  .trade-detail-card,
  .summary-card,
  .equity-card,
  .trades-card,
  .state-banner {
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.18));
    border-radius: 0.8rem;
    background: var(--chartx-surface-pane, rgba(15, 23, 42, 0.55));
  }

  .tab-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.55rem 0.75rem;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .tab-chip.active {
    border-color: var(--chartx-focus, rgba(96, 165, 250, 0.65));
    background: var(--chartx-surface-elevated, rgba(30, 41, 59, 0.95));
  }

  .tab-chip.disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .filter-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.45rem 0.7rem;
    border: 1px solid rgba(148, 163, 184, 0.18);
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.55);
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .run-option-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.45rem 0.7rem;
    border: 1px solid rgba(148, 163, 184, 0.18);
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.55);
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .run-option-chip.active {
    border-color: rgba(34, 197, 94, 0.45);
    background: rgba(20, 83, 45, 0.45);
  }

  .filter-chip.active {
    border-color: rgba(96, 165, 250, 0.65);
    background: rgba(30, 41, 59, 0.95);
  }

  .filter-chip.disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .run-metric {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    padding: 0.7rem 0.8rem;
  }

  .run-metric strong {
    font-size: 0.95rem;
    color: var(--chartx-text-primary, #e2e8f0);
  }

  .parameter-shell-card {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    padding: 0.9rem;
  }

  .parameter-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    gap: 0.75rem;
  }

  .parameter-field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    color: #94a3b8;
    font-size: 0.78rem;
  }

  .parameter-field input,
  .parameter-field select {
    padding: 0.5rem 0.65rem;
    border: 1px solid rgba(148, 163, 184, 0.18);
    border-radius: 0.65rem;
    background: rgba(15, 23, 42, 0.8);
    color: #e2e8f0;
    font: inherit;
  }

  .parameter-input-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .parameter-input-row input {
    flex: 1 1 auto;
  }

  .parameter-suffix {
    color: #94a3b8;
    font-size: 0.78rem;
  }

  .parameter-reset-button {
    padding: 0.5rem 0.75rem;
    border: 1px solid rgba(148, 163, 184, 0.18);
    border-radius: 0.7rem;
    background: rgba(15, 23, 42, 0.8);
    color: #e2e8f0;
    font: inherit;
    cursor: pointer;
  }

  .parameter-reset-button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .action-shell-card {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    padding: 0.9rem;
  }

  .action-shell-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
  }

  .tester-action-button {
    padding: 0.55rem 0.8rem;
    border: 1px solid rgba(148, 163, 184, 0.18);
    border-radius: 0.7rem;
    background: rgba(15, 23, 42, 0.8);
    color: #e2e8f0;
    font: inherit;
    cursor: pointer;
  }

  .tester-action-button.primary {
    border-color: rgba(96, 165, 250, 0.45);
    background: rgba(30, 41, 59, 0.95);
  }

  .tester-action-button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .action-banner {
    color: #94a3b8;
    font-size: 0.82rem;
  }

  .trade-detail-card {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    padding: 0.9rem;
  }

  .trade-detail-title-block {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .trade-detail-status {
    padding: 0.2rem 0.5rem;
    border-radius: 999px;
    background: rgba(51, 65, 85, 0.9);
    color: #e2e8f0;
    font-size: 0.72rem;
    text-transform: uppercase;
  }

  .trade-detail-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
    gap: 0.75rem;
  }

  .trade-detail-grid article {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .trade-detail-grid small {
    color: var(--chartx-text-muted, #94a3b8);
    font-size: 0.78rem;
  }

  .locate-trade-button {
    align-self: flex-start;
    padding: 0.55rem 0.8rem;
    border: 1px solid var(--chartx-focus, rgba(96, 165, 250, 0.45));
    border-radius: 0.7rem;
    background: var(--chartx-surface-elevated, rgba(30, 41, 59, 0.9));
    color: var(--chartx-text-primary, #e2e8f0);
    font: inherit;
    cursor: pointer;
  }

  .tab-badge,
  .filter-badge,
  .trade-side {
    padding: 0.15rem 0.45rem;
    border-radius: 999px;
    background: var(--chartx-surface-elevated, rgba(51, 65, 85, 0.9));
    color: var(--chartx-text-primary, #e2e8f0);
    font-size: 0.72rem;
    text-transform: uppercase;
  }

  .panel-grid {
    grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  }

  .summary-card,
  .equity-card,
  .trades-card,
  .state-banner {
    padding: 0.9rem;
  }

  .metric-grid {
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  }

  .metric-card {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    padding: 0.75rem;
  }

  .metric-card.positive {
    border-color: color-mix(in srgb, var(--chartx-market-positive, #22c55e) 42%, transparent);
  }

  .metric-card.positive .metric-value {
    color: var(--chartx-market-positive, #22c55e);
  }

  .metric-card.negative {
    border-color: color-mix(in srgb, var(--chartx-market-negative, #f87171) 42%, transparent);
  }

  .metric-card.negative .metric-value {
    color: var(--chartx-market-negative, #f87171);
  }

  .metric-value {
    font-size: 1.05rem;
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
  }

  .state-banner {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .state-banner.error {
    border-color: rgba(248, 113, 113, 0.4);
  }

  .state-banner.loading {
    border-color: rgba(96, 165, 250, 0.45);
  }

  .equity-viewport {
    position: relative;
    height: 210px;
    min-height: 210px;
    margin-top: 0.55rem;
    border-radius: var(--chartx-radius, 0.5rem);
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.14));
    background: var(--chartx-surface-canvas, #0b0e14);
    overflow: hidden;
  }

  .equity-chart-host {
    width: 100%;
    height: 100%;
  }

  .equity-header-controls {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .overlays-toggle-btn,
  .overlay-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.22));
    border-radius: 3px;
    background: var(--chartx-surface-elevated, rgba(30, 41, 59, 0.72));
    color: var(--chartx-text-muted, #94a3b8);
    font-size: 10.5px;
    font-family: inherit;
    cursor: pointer;
  }

  .overlays-toggle-btn.active,
  .overlay-chip.active {
    border-color: var(--chartx-focus, #2962ff);
    color: var(--chartx-text-primary, #e2e8f0);
    background: color-mix(in srgb, var(--chartx-focus, #2962ff) 18%, var(--chartx-surface-elevated, #1e293b));
  }

  .overlay-count-badge {
    padding: 0 4px;
    border-radius: 999px;
    background: var(--chartx-focus, #2962ff);
    color: var(--chartx-axis-active-text, #ffffff);
    font-size: 9.5px;
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
  }

  .overlays-popover {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 4px;
    padding: 4px 6px;
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.16));
    border-radius: 3px;
    background: var(--chartx-surface-canvas, rgba(11, 14, 20, 0.65));
  }

  .excursions-card {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .excursion-mode-bar {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .excursion-canvas-wrap {
    width: 100%;
    height: 186px;
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.14));
    border-radius: 3px;
    overflow: hidden;
    background: var(--chartx-surface-canvas, #0b0e14);
  }

  .strategy-tester-panel.compact .excursion-canvas-wrap {
    height: 168px;
  }

  .excursion-canvas {
    width: 100%;
    height: 100%;
    display: block;
  }

  .top-drawdowns-block {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 2px;
  }

  .sub-heading {
    margin: 0;
    font-size: 0.74rem;
    color: var(--chartx-text-muted, #94a3b8);
  }

  .drawdowns-table {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .drawdown-row {
    display: grid;
    grid-template-columns: 2.2rem 5rem minmax(8rem, 1.4fr) minmax(6.5rem, 1fr);
    gap: 6px;
    align-items: center;
    width: 100%;
    padding: 3px 5px;
    border: 0;
    border-top: 1px solid rgba(148, 163, 184, 0.1);
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 0.73rem;
    text-align: left;
    cursor: pointer;
  }

  .drawdown-row.header {
    border-top: 0;
    color: var(--chartx-text-muted, #94a3b8);
    font-size: 0.7rem;
    cursor: default;
  }

  .drawdown-row:not(.header):hover {
    background: color-mix(in srgb, var(--chartx-focus, #2962ff) 12%, transparent);
  }

  .drawdown-row .num {
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
  }

  .curve-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .curve-divider {
    stroke: var(--chartx-border, rgba(148, 163, 184, 0.25));
    stroke-width: 1;
    stroke-dasharray: 4 4;
  }

  .equity-area-path {
    fill: rgba(56, 189, 248, 0.14);
  }

  .equity-line-path {
    fill: none;
    stroke: var(--chartx-series-primary, #38bdf8);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }

  .drawdown-area-path {
    fill: color-mix(in srgb, var(--chartx-market-negative, #ef4444) 20%, transparent);
  }

  .drawdown-line-path {
    fill: none;
    stroke: var(--chartx-market-negative, #ef4444);
    stroke-width: 1.4;
    vector-effect: non-scaling-stroke;
  }

  .dd-val {
    color: var(--chartx-market-negative, #ef4444);
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
  }

  .equity-point {
    position: absolute;
    width: 0.72rem;
    height: 0.72rem;
    transform: translate(-50%, -50%);
    border: 0;
    border-radius: 999px;
    background: transparent;
    box-shadow: none;
    cursor: pointer;
    padding: 0;
  }

  .equity-point::after {
    content: "";
    display: block;
    width: 0.4rem;
    height: 0.4rem;
    margin: auto;
    border-radius: 999px;
    background: transparent;
    transition: background-color 120ms ease, box-shadow 120ms ease;
  }

  .equity-point:hover::after,
  .equity-point:focus-visible::after {
    background: var(--chartx-series-primary, #38bdf8);
    box-shadow: 0 0 0 2px var(--chartx-surface-canvas, #0b0e14);
  }

  .equity-point.active::after {
    background: #f8fafc;
    box-shadow: 0 0 0 2px var(--chartx-focus, #2962ff);
  }

  .trade-table {
    margin-top: 0.8rem;
  }

  .trade-row {
    display: grid;
    grid-template-columns: minmax(7rem, 1fr) minmax(8rem, 1fr) minmax(8rem, 1fr) minmax(7rem, 1fr);
    gap: 0.75rem;
    width: 100%;
    padding: 0.65rem 0;
    border-right: 0;
    border-bottom: 0;
    border-left: 0;
    border-top: 1px solid rgba(148, 163, 184, 0.12);
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .trade-row.header {
    padding-top: 0;
    border-top: 0;
    cursor: default;
  }

  .trade-row.active {
    background: rgba(30, 41, 59, 0.75);
  }

  .trade-row > div,
  .trade-row > span {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .trade-side.long {
    background: color-mix(in srgb, var(--chartx-market-positive, #22c55e) 16%, transparent);
    color: var(--chartx-market-positive, #22c55e);
  }

  .trade-side.short {
    background: color-mix(in srgb, var(--chartx-market-negative, #f87171) 16%, transparent);
    color: var(--chartx-market-negative, #f87171);
  }

  .trade-symbol {
    font-size: 0.78rem;
  }

  .trade-pnl-cell {
    align-items: flex-end;
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
  }

  .trade-excursion {
    font-size: 0.72rem;
    color: var(--chartx-text-muted, #94a3b8);
    white-space: nowrap;
  }

  .analytics-card {
    padding: 0.75rem;
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.16));
    border-radius: 0.6rem;
    background: var(--chartx-surface-elevated, rgba(15, 23, 42, 0.45));
  }

  .strategy-tester-panel.compact .analytics-card {
    padding: 6px;
    border-radius: 4px;
  }

  .breakdown-table {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: 6px;
  }

  .breakdown-row {
    display: grid;
    grid-template-columns: minmax(6rem, 1.3fr) repeat(3, minmax(4.5rem, 1fr));
    gap: 6px;
    padding: 3px 4px;
    font-size: 0.76rem;
    border-top: 1px solid rgba(148, 163, 184, 0.1);
  }

  .breakdown-row.header {
    border-top: 0;
    color: var(--chartx-text-muted, #94a3b8);
    font-size: 0.72rem;
  }

  .breakdown-label {
    color: var(--chartx-text-secondary, #cbd5e1);
  }

  .breakdown-row .num {
    text-align: right;
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
  }

  .breakdown-row .num-strong {
    font-weight: 600;
  }

  .heatmap-scroll {
    overflow-x: auto;
    margin-top: 6px;
  }

  .heatmap-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.72rem;
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
  }

  .heatmap-table th,
  .heatmap-table td {
    padding: 3px 4px;
    text-align: right;
    border: 1px solid rgba(148, 163, 184, 0.12);
    white-space: nowrap;
  }

  .heatmap-table th {
    color: var(--chartx-text-muted, #94a3b8);
    font-weight: 500;
  }

  .heat-year {
    text-align: left;
    font-weight: 600;
    color: var(--chartx-text-primary, #e2e8f0);
  }

  .heat-cell.heat-neutral {
    color: var(--chartx-text-muted, #94a3b8);
  }

  .heat-cell.heat-pos {
    background: color-mix(in srgb, var(--chartx-market-positive, #22c55e) 14%, transparent);
    color: var(--chartx-market-positive, #22c55e);
  }

  .heat-cell.heat-pos-strong {
    background: color-mix(in srgb, var(--chartx-market-positive, #22c55e) 28%, transparent);
    color: var(--chartx-market-positive, #22c55e);
    font-weight: 600;
  }

  .heat-cell.heat-neg {
    background: color-mix(in srgb, var(--chartx-market-negative, #f87171) 14%, transparent);
    color: var(--chartx-market-negative, #f87171);
  }

  .heat-cell.heat-neg-strong {
    background: color-mix(in srgb, var(--chartx-market-negative, #f87171) 28%, transparent);
    color: var(--chartx-market-negative, #f87171);
    font-weight: 600;
  }

  .heat-cell.heat-total {
    font-weight: 700;
  }

  .section-empty {
    margin-top: 0.8rem;
    color: var(--chartx-text-muted, #94a3b8);
  }

  @media (max-width: 720px) {
    .trade-row {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
