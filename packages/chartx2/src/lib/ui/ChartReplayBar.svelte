<script lang="ts">
  import type { ChartxLocale } from "../visual-theme";
  import type { ChartReplaySpeed } from "../public/chart-type-catalog";

  type Props = {
    playing: boolean;
    speed: ChartReplaySpeed;
    cursor: number;
    totalBars: number;
    visibleBars?: number;
    locale?: ChartxLocale;
    badgeLabel?: string;
    testIdPrefix?: string;
    onTogglePlay: () => void;
    onStep: (delta: number) => void;
    onSpeedChange: (speed: ChartReplaySpeed) => void;
    onCursorChange: (cursor: number) => void;
    onReset: () => void;
    onExit: () => void;
  };

  let {
    playing,
    speed,
    cursor,
    totalBars,
    visibleBars,
    locale = "zh-CN",
    badgeLabel,
    testIdPrefix = "chartx-replay",
    onTogglePlay,
    onStep,
    onSpeedChange,
    onCursorChange,
    onReset,
    onExit,
  }: Props = $props();

  const isEn = $derived(locale === "en-US");
  const effectiveVisible = $derived(visibleBars ?? cursor);
  const resolvedBadge = $derived(badgeLabel ?? (isEn ? "Bar Replay" : "K线回放"));
</script>

<div class="chartx-replay-bar" data-testid="{testIdPrefix}-bar">
  <span class="chartx-replay-badge">{resolvedBadge}</span>
  <button
    type="button"
    class="chartx-replay-btn primary"
    data-testid="{testIdPrefix}-play"
    onclick={onTogglePlay}
  >
    {#if playing}
      {isEn ? "⏸ Pause" : "⏸ 暂停"}
    {:else}
      {isEn ? "▶ Play" : "▶ 播放"}
    {/if}
  </button>
  <button
    type="button"
    class="chartx-replay-btn"
    data-testid="{testIdPrefix}-step-back"
    title={isEn ? "Step back 1 bar" : "后退 1 根 K 线"}
    onclick={() => onStep(-1)}
  >
    -1
  </button>
  <button
    type="button"
    class="chartx-replay-btn"
    data-testid="{testIdPrefix}-step-fwd"
    title={isEn ? "Step forward 1 bar" : "前进 1 根 K 线"}
    onclick={() => onStep(1)}
  >
    +1
  </button>
  <select
    class="chartx-replay-speed"
    aria-label={isEn ? "Replay speed" : "回放倍速"}
    data-testid="{testIdPrefix}-speed"
    value={speed}
    onchange={(e) => {
      const v = Number((e.currentTarget as HTMLSelectElement).value);
      if (v === 1 || v === 2 || v === 5 || v === 10) {
        onSpeedChange(v);
      }
    }}
  >
    <option value={1}>1x</option>
    <option value={2}>2x</option>
    <option value={5}>5x</option>
    <option value={10}>10x</option>
  </select>
  <input
    type="range"
    class="chartx-replay-slider"
    data-testid="{testIdPrefix}-slider"
    min={1}
    max={Math.max(1, totalBars)}
    value={cursor}
    oninput={(e) => onCursorChange(Number((e.currentTarget as HTMLInputElement).value))}
  />
  <span class="chartx-replay-progress" data-testid="{testIdPrefix}-progress">
    {effectiveVisible} / {totalBars}
  </span>
  <button
    type="button"
    class="chartx-replay-btn"
    data-testid="{testIdPrefix}-reset"
    onclick={onReset}
  >
    {isEn ? "Reset" : "重置"}
  </button>
  <button
    type="button"
    class="chartx-replay-btn"
    data-testid="{testIdPrefix}-exit"
    onclick={onExit}
  >
    {isEn ? "Exit" : "退出"}
  </button>
</div>

<style>
  .chartx-replay-bar {
    display: flex;
    align-items: center;
    gap: 5px;
    min-height: 28px;
    padding: 3px 8px;
    background: var(--chartx-surface-pane, #141923);
    border-bottom: 1px solid var(--chartx-focus, #2962ff);
    flex-shrink: 0;
    flex-wrap: wrap;
    font-family: var(--chartx-font-ui, inherit);
  }

  .chartx-replay-badge {
    font-size: 10px;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 2px;
    background: var(--chartx-surface-elevated, #1d2433);
    border: 1px solid var(--chartx-focus, #2962ff);
    color: var(--chartx-text-primary, #d7dfeb);
  }

  .chartx-replay-speed {
    height: 20px;
    padding: 0 4px;
    border: 1px solid var(--chartx-border, #262e3d);
    border-radius: 2px;
    background: var(--chartx-surface-canvas, #0f131a);
    color: var(--chartx-text-primary, #d7dfeb);
    font-size: 10px;
  }

  .chartx-replay-slider {
    flex: 1;
    min-width: 80px;
    accent-color: var(--chartx-focus, #2962ff);
    cursor: pointer;
  }

  .chartx-replay-progress {
    font-size: 11px;
    color: var(--chartx-text-primary, #d7dfeb);
    white-space: nowrap;
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
  }

  .chartx-replay-btn {
    height: 20px;
    padding: 0 6px;
    border-radius: 2px;
    border: 1px solid var(--chartx-border, #262e3d);
    background: var(--chartx-surface-elevated, #1d2433);
    color: var(--chartx-text-muted, #8e9bb0);
    font-size: 10px;
    cursor: pointer;
  }

  .chartx-replay-btn.primary {
    border-color: var(--chartx-focus, #2962ff);
    background: var(--chartx-selection, rgba(41, 98, 255, 0.22));
    color: var(--chartx-text-primary, #d7dfeb);
  }
</style>
