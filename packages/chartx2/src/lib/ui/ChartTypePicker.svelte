<script lang="ts">
  import type { ChartxLocale } from "../visual-theme";
  import {
    CHART_TYPE_OPTIONS,
    getChartTypeOption,
    isPriceDrivenChartType,
    type ChartTypeOption,
  } from "../public/chart-type-catalog";
  import type { MarketChartType, MarketDisplayMode } from "../public/market-chart-surface";

  type Props = {
    chartType: MarketChartType;
    displayMode?: MarketDisplayMode;
    locale?: ChartxLocale;
    options?: readonly ChartTypeOption[];
    menuOpen?: boolean;
    settingsOpen?: boolean;
    showSettingsButton?: boolean;
    wrapEl?: HTMLDivElement | undefined;
    testIdPrefix?: string;
    onToggleMenu?: () => void;
    onToggleSettings?: () => void;
    onSelectChartType: (nextType: MarketChartType) => void;
  };

  let {
    chartType,
    displayMode = "candlestick",
    locale = "zh-CN",
    options = CHART_TYPE_OPTIONS,
    menuOpen,
    settingsOpen = false,
    showSettingsButton = true,
    wrapEl = $bindable(undefined),
    testIdPrefix = "chartx-chart-type",
    onToggleMenu,
    onToggleSettings,
    onSelectChartType,
  }: Props = $props();

  let internalMenuOpen = $state(false);
  const isMenuOpen = $derived(menuOpen !== undefined ? menuOpen : internalMenuOpen);
  const isEn = $derived(locale === "en-US");
  const activeOption = $derived(getChartTypeOption(chartType, options));
  const activeIsPriceDriven = $derived(isPriceDrivenChartType(chartType));
  const timeOptions = $derived(options.filter((o) => o.group === "time"));
  const lineOptions = $derived(options.filter((o) => o.group === "line"));
  const priceDrivenOptions = $derived(options.filter((o) => o.group === "price-driven"));

  function handleToggleMenu(): void {
    if (onToggleMenu) {
      onToggleMenu();
    } else {
      internalMenuOpen = !internalMenuOpen;
    }
  }

  function handleSelect(nextType: MarketChartType): void {
    onSelectChartType(nextType);
    if (menuOpen === undefined) {
      internalMenuOpen = false;
    }
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !isMenuOpen) {
      return;
    }
    event.preventDefault();
    if (onToggleMenu) {
      onToggleMenu();
    } else {
      internalMenuOpen = false;
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="chartx-type-picker" bind:this={wrapEl}>
  <button
    type="button"
    class="chartx-type-trigger"
    class:open={isMenuOpen}
    data-testid="{testIdPrefix}-btn"
    aria-expanded={isMenuOpen}
    title={isEn
      ? "Switch main chart style (Time OHLC / Line & Area / Renko · Range · Kagi · Line Break · P&F)"
      : "切换全部 19 种主图型（时间K线 / 折线面积 / Renko·Range·Kagi·新价线·点数图）"}
    onclick={handleToggleMenu}
  >
    {activeOption.glyph} {isEn ? activeOption.labelEn : activeOption.labelZh} ▾
  </button>

  {#if showSettingsButton && activeIsPriceDriven && onToggleSettings}
    <button
      type="button"
      class="chartx-type-trigger gear"
      class:open={settingsOpen}
      data-testid="{testIdPrefix}-settings-btn"
      title={isEn
        ? "Configure price-driven chart parameters (box / range / reversal size)"
        : "调整非时间图型参数（砖格/等幅跨度/反转幅度）"}
      onclick={onToggleSettings}
    >
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="8" cy="8" r="2.2" />
        <path d="M8 2.2v1.6M8 12.2v1.6M2.2 8h1.6M12.2 8h1.6M3.9 3.9l1.1 1.1M11 11l1.1 1.1M12.1 3.9 11 5M5 11l-1.1 1.1" />
      </svg>
    </button>
  {/if}

  {#if isMenuOpen}
    <div class="chartx-type-menu" data-testid="{testIdPrefix}-menu">
      {#if timeOptions.length > 0}
        <div class="chartx-type-group-label">
          {isEn ? `Time Charts (${timeOptions.length})` : `常用时间图 (${timeOptions.length})`}
        </div>
        {#each timeOptions as option (option.id)}
          {@const active = displayMode === "candlestick" && chartType === option.id}
          <button
            type="button"
            class="chartx-type-option"
            class:active
            data-testid="{testIdPrefix}-{option.id}"
            aria-pressed={active}
            onclick={() => handleSelect(option.id)}
          >
            <span class="chartx-type-glyph">{option.glyph}</span>
            <span class="chartx-type-name">{isEn ? option.labelEn : option.labelZh}</span>
            <span class="chartx-type-check">{active ? "✓" : ""}</span>
          </button>
        {/each}
      {/if}

      {#if lineOptions.length > 0}
        <div class="chartx-type-group-label">
          {isEn ? `Line & Area (${lineOptions.length})` : `折线与面积 (${lineOptions.length})`}
        </div>
        {#each lineOptions as option (option.id)}
          {@const active = displayMode === "candlestick" && chartType === option.id}
          <button
            type="button"
            class="chartx-type-option"
            class:active
            data-testid="{testIdPrefix}-{option.id}"
            aria-pressed={active}
            onclick={() => handleSelect(option.id)}
          >
            <span class="chartx-type-glyph">{option.glyph}</span>
            <span class="chartx-type-name">{isEn ? option.labelEn : option.labelZh}</span>
            <span class="chartx-type-check">{active ? "✓" : ""}</span>
          </button>
        {/each}
      {/if}

      {#if priceDrivenOptions.length > 0}
        <div class="chartx-type-group-label">
          {isEn
            ? `Price-Driven Non-Time (${priceDrivenOptions.length})`
            : `价格驱动非时间图 (${priceDrivenOptions.length})`}
        </div>
        {#each priceDrivenOptions as option (option.id)}
          {@const active = displayMode === "candlestick" && chartType === option.id}
          <button
            type="button"
            class="chartx-type-option"
            class:active
            data-testid="{testIdPrefix}-{option.id}"
            aria-pressed={active}
            onclick={() => handleSelect(option.id)}
          >
            <span class="chartx-type-glyph">{option.glyph}</span>
            <span class="chartx-type-name">{isEn ? option.labelEn : option.labelZh}</span>
            <span class="chartx-type-check">{active ? "✓" : ""}</span>
          </button>
        {/each}
      {/if}
    </div>
  {/if}
</div>

<style>
  .chartx-type-picker {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-family: var(--chartx-font-ui, inherit);
  }

  .chartx-type-trigger {
    height: 20px;
    padding: 0 7px;
    border: 1px solid var(--chartx-border, #262e3d);
    border-radius: 2px;
    background: var(--chartx-surface-canvas, #0f131a);
    color: var(--chartx-text-primary, #d7dfeb);
    cursor: pointer;
    font-size: 11px;
    white-space: nowrap;
  }

  .chartx-type-trigger.open,
  .chartx-type-trigger:hover {
    border-color: var(--chartx-focus, #2962ff);
  }

  .chartx-type-trigger.gear {
    display: inline-grid;
    place-items: center;
    padding: 0 5px;
  }

  .chartx-type-menu {
    position: absolute;
    top: 24px;
    left: 0;
    z-index: 35;
    width: 220px;
    min-width: 196px;
    max-height: 340px;
    overflow-y: auto;
    background: var(--chartx-surface-pane, #141923);
    border: 1px solid var(--chartx-border, #262e3d);
    border-radius: 3px;
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
    display: flex;
    flex-direction: column;
    padding: 4px;
    gap: 2px;
  }

  .chartx-type-group-label {
    font-size: 10px;
    color: var(--chartx-text-muted, #8e9bb0);
    padding: 3px 6px 1px;
    font-weight: 600;
  }

  .chartx-type-option {
    display: grid;
    grid-template-columns: 14px 1fr 14px;
    align-items: center;
    gap: 6px;
    height: 24px;
    padding: 0 6px;
    border: 0;
    border-radius: 2px;
    background: transparent;
    color: var(--chartx-text-primary, #d7dfeb);
    cursor: pointer;
    font-size: 11px;
    text-align: left;
  }

  .chartx-type-option:hover,
  .chartx-type-option.active {
    background: var(--chartx-surface-elevated, #1d2433);
  }

  .chartx-type-glyph {
    width: 14px;
    text-align: center;
    color: var(--chartx-text-muted, #8e9bb0);
    font-size: 11px;
  }

  .chartx-type-check {
    color: var(--chartx-market-positive, #089981);
    font-weight: 700;
    text-align: right;
  }
</style>
