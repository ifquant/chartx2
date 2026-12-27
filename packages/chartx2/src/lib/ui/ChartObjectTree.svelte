<script lang="ts">
  import type { Snippet } from "svelte";
  import type { ChartxLocale } from "../visual-theme";
  import {
    formatChartDrawingKindLabel,
    type ChartObjectTreeIndicatorItem,
    type ChartObjectTreeReadOnlyLineItem,
  } from "../public/chart-type-catalog";
  import type { MarketChartDrawing } from "../public/market-chart-surface";

  type Props = {
    symbolLabel: string;
    seriesMetaLabel?: string;
    barCount?: number;
    indicators?: readonly ChartObjectTreeIndicatorItem[];
    drawings?: readonly MarketChartDrawing[];
    drawingsVisible?: boolean;
    selectedDrawingId?: string | null;
    alertDrawingIds?: readonly string[];
    isDrawingAlertable?: (drawing: MarketChartDrawing) => boolean;
    readOnlyLines?: readonly ChartObjectTreeReadOnlyLineItem[];
    readOnlyLinesHeading?: string;
    locale?: ChartxLocale;
    rootTestId?: string;
    itemTestIdPrefix?: string;
    emptyDrawingsHint?: string;
    onIndicatorSettings?: (id: string) => void;
    onIndicatorToggleVisibility?: (id: string) => void;
    onIndicatorRemove?: (id: string) => void;
    onDrawingSelect?: (id: string | null) => void;
    onDrawingToggleAlert?: (id: string) => void;
    onDrawingToggleLock?: (id: string) => void;
    onDrawingToggleVisibility?: (id: string) => void;
    onDrawingRemove?: (id: string) => void;
    onClearDrawings?: () => void;
    extraSections?: Snippet;
  };

  let {
    symbolLabel,
    seriesMetaLabel = "",
    barCount,
    indicators = [],
    drawings = [],
    drawingsVisible = true,
    selectedDrawingId = null,
    alertDrawingIds = [],
    isDrawingAlertable,
    readOnlyLines = [],
    readOnlyLinesHeading,
    locale = "zh-CN",
    rootTestId = "chartx-object-tree",
    itemTestIdPrefix = "object",
    emptyDrawingsHint,
    onIndicatorSettings,
    onIndicatorToggleVisibility,
    onIndicatorRemove,
    onDrawingSelect,
    onDrawingToggleAlert,
    onDrawingToggleLock,
    onDrawingToggleVisibility,
    onDrawingRemove,
    onClearDrawings,
    extraSections,
  }: Props = $props();

  const isEn = $derived(locale === "en-US");
  const alertIdSet = $derived(new Set(alertDrawingIds));
  const resolvedReadOnlyHeading = $derived(
    readOnlyLinesHeading ??
      (isEn ? `Read-Only Price Lines (${readOnlyLines.length})` : `只读参考线 (${readOnlyLines.length})`),
  );
  const resolvedEmptyDrawingsHint = $derived(
    emptyDrawingsHint ??
      (isEn
        ? "Use the drawing toolbar to add lines, Fibonacci, channels, or annotations."
        : "点击左侧画线工具轨添加画线（支持斐波/通道/矩形/盈亏比/标注）"),
  );
</script>

<div class="chartx-object-tree" data-testid={rootTestId}>
  <div class="chartx-tree-group">
    <div class="chartx-tree-heading">{isEn ? "Main Series" : "主图序列"}</div>
    <div class="chartx-tree-item">
      <span>{seriesMetaLabel ? `${symbolLabel} · ${seriesMetaLabel}` : symbolLabel}</span>
      {#if barCount !== undefined}
        <span class="chartx-tree-muted">{barCount}</span>
      {/if}
    </div>
  </div>

  <div class="chartx-tree-group">
    <div class="chartx-tree-heading">
      {isEn ? `Indicators (${indicators.length})` : `技术指标 (${indicators.length})`}
    </div>
    {#if indicators.length === 0}
      <div class="chartx-tree-empty">{isEn ? "No indicators added" : "未添加指标"}</div>
    {:else}
      {#each indicators as ind (ind.id)}
        <div class="chartx-tree-item" data-testid="{itemTestIdPrefix}-ind-{ind.id}">
          <span class="chartx-tree-label" class:dimmed={Boolean(ind.hidden)}>
            <i class="chartx-tree-dot" style:background={ind.color ?? "var(--chartx-series-primary, #4fa3ff)"}></i>
            {ind.label}
          </span>
          <span class="chartx-tree-ops">
            {#if ind.configurable !== false && onIndicatorSettings}
              <button
                type="button"
                class="chartx-tree-act chartx-tree-icon-act"
                data-testid="{itemTestIdPrefix}-ind-settings-{ind.id}"
                title={isEn ? "Indicator parameters" : "调整参数"}
                onclick={() => onIndicatorSettings(ind.id)}
              >
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="8" cy="8" r="2.2" />
                  <path d="M8 2.2v1.6M8 12.2v1.6M2.2 8h1.6M12.2 8h1.6M3.9 3.9l1.1 1.1M11 11l1.1 1.1M12.1 3.9 11 5M5 11l-1.1 1.1" />
                </svg>
              </button>
            {/if}
            {#if onIndicatorToggleVisibility}
              <button
                type="button"
                class="chartx-tree-act"
                data-testid="{itemTestIdPrefix}-ind-eye-{ind.id}"
                title={ind.hidden
                  ? (isEn ? "Show indicator" : "显示指标")
                  : (isEn ? "Hide indicator" : "隐藏指标")}
                onclick={() => onIndicatorToggleVisibility(ind.id)}
              >
                {ind.hidden ? (isEn ? "Show" : "显示") : (isEn ? "Hide" : "隐藏")}
              </button>
            {/if}
            {#if ind.removable !== false && onIndicatorRemove}
              <button
                type="button"
                class="chartx-tree-act danger"
                onclick={() => onIndicatorRemove(ind.id)}
              >
                {isEn ? "Del" : "删"}
              </button>
            {/if}
          </span>
        </div>
      {/each}
    {/if}
  </div>

  <div class="chartx-tree-group">
    <div class="chartx-tree-heading">
      <span>{isEn ? `Drawings (${drawings.length})` : `画线对象 (${drawings.length})`}</span>
      {#if drawings.length > 0 && onClearDrawings}
        <button type="button" class="chartx-tree-act" onclick={onClearDrawings}>
          {isEn ? "Clear" : "清空"}
        </button>
      {/if}
    </div>
    {#if drawings.length === 0}
      <div class="chartx-tree-empty">{resolvedEmptyDrawingsHint}</div>
    {:else}
      {#each drawings as d (d.id)}
        {@const isLocked = Boolean(d.locked || d.readOnly)}
        <div
          class="chartx-tree-item"
          class:selected={selectedDrawingId === d.id}
          data-testid="{itemTestIdPrefix}-drawing-{d.id}"
          data-drawing-locked={isLocked ? "true" : "false"}
        >
          <button
            type="button"
            class="chartx-tree-label-btn"
            class:dimmed={d.visible === false || !drawingsVisible}
            data-testid="{itemTestIdPrefix}-drawing-select-{d.id}"
            onclick={() => onDrawingSelect?.(selectedDrawingId === d.id ? null : d.id)}
          >
            <i class="chartx-tree-dot" style:background={d.color ?? "var(--chartx-state-info, #38bdf8)"}></i>
            <span class="chartx-tree-kind-tag">{formatChartDrawingKindLabel(d.kind, locale)}</span>
            <span class="chartx-tree-label-text">
              {d.kind === "text-annotation" ? d.text : (d.title ?? d.id)}
            </span>
          </button>
          <span class="chartx-tree-ops">
            {#if !d.readOnly && isDrawingAlertable?.(d) && onDrawingToggleAlert}
              {@const alertOn = alertIdSet.has(d.id)}
              <button
                type="button"
                class="chartx-tree-act chartx-tree-icon-act"
                class:alert-active={alertOn}
                data-testid="{itemTestIdPrefix}-drawing-alert-{d.id}"
                aria-pressed={alertOn}
                title={alertOn
                  ? (isEn ? "Disable drawing breakout alert" : "关闭画线突破预警")
                  : (isEn ? "Enable drawing breakout alert" : "开启画线突破条件预警")}
                onclick={() => onDrawingToggleAlert(d.id)}
              >
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 2 3.8 9h4.1L7 14l5.2-7H8.1L9 2Z" />
                </svg>
              </button>
            {/if}
            {#if !d.readOnly && onDrawingToggleLock}
              <button
                type="button"
                class="chartx-tree-act chartx-tree-icon-act"
                data-testid="{itemTestIdPrefix}-drawing-lock-{d.id}"
                title={d.locked
                  ? (isEn ? "Unlock drawing" : "解锁画线")
                  : (isEn ? "Lock drawing" : "锁定画线")}
                onclick={() => onDrawingToggleLock(d.id)}
              >
                {#if d.locked}
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3.5" y="7" width="9" height="6.5" rx="1.2" />
                    <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
                  </svg>
                {:else}
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3.5" y="7" width="9" height="6.5" rx="1.2" />
                    <path d="M5.5 7V5a2.5 2.5 0 0 1 4.8-1" />
                  </svg>
                {/if}
              </button>
            {/if}
            {#if onDrawingToggleVisibility}
              <button
                type="button"
                class="chartx-tree-act"
                data-testid="{itemTestIdPrefix}-drawing-toggle-{d.id}"
                onclick={() => onDrawingToggleVisibility(d.id)}
              >
                {d.visible === false ? (isEn ? "Show" : "显示") : (isEn ? "Hide" : "隐藏")}
              </button>
            {/if}
            {#if !d.readOnly && onDrawingRemove}
              <button
                type="button"
                class="chartx-tree-act danger"
                disabled={isLocked}
                data-testid="{itemTestIdPrefix}-drawing-delete-{d.id}"
                onclick={() => onDrawingRemove(d.id)}
              >
                {isEn ? "Del" : "删"}
              </button>
            {/if}
          </span>
        </div>
      {/each}
    {/if}
  </div>

  {#if extraSections}
    {@render extraSections()}
  {/if}

  {#if readOnlyLines.length > 0}
    <div class="chartx-tree-group">
      <div class="chartx-tree-heading">{resolvedReadOnlyHeading}</div>
      {#each readOnlyLines as line (line.id)}
        <div class="chartx-tree-item">
          <span class="chartx-tree-label">
            <i class="chartx-tree-dot" style:background={line.color ?? "var(--chartx-state-warning, #f59e0b)"}></i>
            {line.label}
          </span>
          {#if line.valueLabel !== undefined}
            <span class="chartx-tree-mono chartx-tree-muted">{line.valueLabel}</span>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .chartx-object-tree {
    padding: 6px 8px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-family: var(--chartx-font-ui, inherit);
    color: var(--chartx-text-primary, #d7dfeb);
  }

  .chartx-tree-group {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .chartx-tree-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 10px;
    font-weight: 700;
    color: var(--chartx-text-muted, #8e9bb0);
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  .chartx-tree-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 4px 6px;
    border-radius: 2px;
    background: var(--chartx-surface-canvas, #0f131a);
    border: 1px solid var(--chartx-border, #262e3d);
    font-size: 11px;
  }

  .chartx-tree-item.selected {
    border-color: var(--chartx-focus, #2962ff);
    background: var(--chartx-surface-elevated, #1d2433);
  }

  .chartx-tree-label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chartx-tree-label.dimmed,
  .chartx-tree-label-btn.dimmed {
    opacity: 0.45;
    text-decoration: line-through;
  }

  .chartx-tree-label-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    flex: 1;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    overflow: hidden;
  }

  .chartx-tree-label-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chartx-tree-kind-tag {
    flex-shrink: 0;
    padding: 0 3px;
    border-radius: 2px;
    background: var(--chartx-surface-elevated, #1d2433);
    color: var(--chartx-text-muted, #8e9bb0);
    font-size: 9px;
    line-height: 14px;
  }

  .chartx-tree-ops {
    display: inline-flex;
    gap: 4px;
    flex-shrink: 0;
  }

  .chartx-tree-act {
    height: 18px;
    padding: 0 5px;
    border: 1px solid var(--chartx-border, #262e3d);
    border-radius: 2px;
    background: var(--chartx-surface-elevated, #1d2433);
    color: var(--chartx-text-primary, #d7dfeb);
    font-size: 10px;
    cursor: pointer;
  }

  .chartx-tree-icon-act {
    display: inline-grid;
    place-items: center;
    padding: 0 4px;
  }

  .chartx-tree-act.danger:hover:not(:disabled) {
    border-color: var(--chartx-state-error, #ef4444);
    color: var(--chartx-state-error, #ef4444);
  }

  .chartx-tree-act:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .chartx-tree-act.alert-active {
    border-color: var(--chartx-state-warning, #f59e0b);
    color: var(--chartx-state-warning, #f59e0b);
    background: var(--chartx-surface-pane, #141923);
  }

  .chartx-tree-empty {
    font-size: 11px;
    color: var(--chartx-text-muted, #8e9bb0);
    padding: 4px 2px;
  }

  .chartx-tree-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    display: inline-block;
    flex-shrink: 0;
  }

  .chartx-tree-mono {
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
  }

  .chartx-tree-muted {
    font-size: 11px;
    color: var(--chartx-text-muted, #8e9bb0);
  }
</style>
