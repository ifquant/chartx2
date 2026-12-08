<script lang="ts">
  import {
    buildStrategyTesterCurveGeometry,
    resolveStrategyTesterMessages,
    type StrategyTesterAction,
    type StrategyTesterEquityPoint,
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
  import type { TradeLocationIntent } from "../public/performance";
  import type { ChartxLocale } from "../visual-theme";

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

  let activeTabId = $state("overview");
  let activeRunOptionId = $state("default");
  let activeFilterId = $state("all");
  let selectedTradeId = $state<string | null>(null);
  let parameterDraft = $state<Record<string, string>>({});
  let actionBanner = $state("");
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
  class="strategy-tester-panel"
  class:compact={density === "compact"}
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
          <span class="section-detail">{visibleEquityCurve.length} {t.pointsUnit}</span>
        </div>
        {#if hasEquity}
          <div class="equity-viewport" data-strategy-tester-equity>
            <svg
              class="curve-svg"
              viewBox="0 0 1000 180"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-strategy-tester-equity-svg
            >
              <line x1="0" y1="118" x2="1000" y2="118" class="curve-divider" />
              {#if curveGeometry.equityAreaPath}
                <path d={curveGeometry.equityAreaPath} class="equity-area-path" />
                <path d={curveGeometry.equityPath} class="equity-line-path" />
              {/if}
              {#if curveGeometry.drawdownAreaPath}
                <path
                  d={curveGeometry.drawdownAreaPath}
                  class="drawdown-area-path"
                  data-strategy-tester-drawdown-svg
                />
                <path d={curveGeometry.drawdownLinePath} class="drawdown-line-path" />
              {/if}
            </svg>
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
    min-height: 116px;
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
    min-height: 10rem;
    margin-top: 0.8rem;
    border-radius: var(--chartx-radius, 0.7rem);
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.14));
    background:
      linear-gradient(to top, rgba(148, 163, 184, 0.06), rgba(148, 163, 184, 0)),
      linear-gradient(to right, rgba(148, 163, 184, 0.05) 1px, transparent 1px),
      var(--chartx-surface-canvas, #0b0e14);
    background-size: auto, 14% 100%, auto;
    overflow: hidden;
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
