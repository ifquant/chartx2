<script lang="ts">
  import type { Snippet } from "svelte";
  import type { ChartFrameChipModel, ChartFrameShellModel, ChartFrameToolModel } from "../public/chart-frame-surface";

  const EMPTY_MODEL: ChartFrameShellModel = {
    title: "Chart frame",
    statusLabel: "No chart metadata available.",
    toolRailLabel: "Chart tools",
    tools: [],
    chips: [],
  };

  type Props = {
    model?: ChartFrameShellModel;
    showHeader?: boolean;
    dense?: boolean;
    onSelectTool?: (toolId: string) => void | Promise<void>;
    onSelectChip?: (chipId: string) => void | Promise<void>;
    children?: Snippet;
  };

  let {
    model = EMPTY_MODEL,
    showHeader = true,
    dense = false,
    onSelectTool = () => {},
    onSelectChip = () => {},
    children,
  }: Props = $props();

  function toolPressed(tool: ChartFrameToolModel): "true" | undefined {
    return tool.active ? "true" : undefined;
  }

  function chipClass(chip: ChartFrameChipModel): string | undefined {
    if (chip.tone === "accent") {
      return "accent";
    }
    if (chip.tone === "muted") {
      return "muted";
    }
    return undefined;
  }
</script>

<section class="chart-frame-shell" class:dense data-chart-frame-shell>
  <div class="tool-rail" aria-label={model.toolRailLabel ?? "Chart tools"}>
    {#each model.tools as tool}
      <button
        type="button"
        data-chart-frame-tool={tool.id}
        title={tool.label}
        aria-label={`Chart tool: ${tool.label}`}
        aria-pressed={toolPressed(tool)}
        disabled={tool.disabled}
        class:active={tool.active}
        onclick={() => {
          void onSelectTool(tool.id);
        }}
      >
        {#if tool.id === "crosshair"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M8 2v4M8 10v4M2 8h4M10 8h4" />
            <circle cx="8" cy="8" r="1.2" />
          </svg>
        {:else if tool.id === "hline"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2 8h4.5M9.5 8H14" />
            <circle cx="8" cy="8" r="1.5" />
          </svg>
        {:else if tool.id === "vline"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M8 2v4.5M8 9.5V14" />
            <circle cx="8" cy="8" r="1.5" />
          </svg>
        {:else if tool.id === "trendline"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4.2 11.8 11.8 4.2" />
            <circle cx="3.2" cy="12.8" r="1.3" />
            <circle cx="12.8" cy="3.2" r="1.3" />
          </svg>
        {:else if tool.id === "ray"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4.2 11.8 13 3" />
            <path d="M9.8 3H13v3.2" />
            <circle cx="3.2" cy="12.8" r="1.3" />
          </svg>
        {:else if tool.id === "extended-line" || tool.id === "extline"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2 14 14 2" />
            <circle cx="5.5" cy="10.5" r="1.2" />
            <circle cx="10.5" cy="5.5" r="1.2" />
          </svg>
        {:else if tool.id === "fib"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2.5 3.5h11M2.5 7.5h11M2.5 12.5h11" />
            <path d="M2.5 10h6.5" stroke-dasharray="1.5 2" />
          </svg>
        {:else if tool.id === "channel"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2.5 10.5 10.5 2.5M5.5 13.5 13.5 5.5" />
            <circle cx="6.5" cy="6.5" r="1.1" />
            <circle cx="9.5" cy="9.5" r="1.1" />
          </svg>
        {:else if tool.id === "rect"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="10" height="8" rx="0.8" />
          </svg>
        {:else if tool.id === "long-pos"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2.5" y="2.5" width="11" height="11" rx="1" />
            <path d="M2.5 9.5h11" />
            <path d="M8 7.5V4.5M6.3 6 8 4.3 9.7 6" />
          </svg>
        {:else if tool.id === "short-pos"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2.5" y="2.5" width="11" height="11" rx="1" />
            <path d="M2.5 6.5h11" />
            <path d="M8 8.5v3M6.3 10 8 11.7 9.7 10" />
          </svg>
        {:else if tool.id === "text"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3.5 4.2V3h9v1.2M8 3v10M5.8 13h4.4" />
          </svg>
        {:else if tool.id === "avwap"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="8" cy="4" r="1.5" />
            <path d="M8 5.5V13.5M5.2 7.5h5.6" />
            <path d="M3.5 10c0 2.1 2 3.5 4.5 3.5s4.5-1.4 4.5-3.5" />
          </svg>
        {:else if tool.id === "measure"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2.5 10.5 10.5 2.5 13.5 5.5 5.5 13.5Z" />
            <path d="M6 7l1.3 1.3M8.2 4.8l1.3 1.3M3.8 9.2l1.3 1.3" />
          </svg>
        {:else if tool.id === "magnet"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 3v5a4 4 0 0 0 8 0V3" />
            <path d="M4 5.5h2.2M9.8 5.5H12" />
            {#if tool.glyph === "⚡"}
              <path d="M8.5 1.8 7 4.4h2L7.5 7" stroke-width="1.35" />
            {/if}
          </svg>
        {:else if tool.id === "undo-drawing"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5.5 4 2.5 6.8 5.5 9.6" />
            <path d="M3 6.8h6.2a3.3 3.3 0 0 1 0 6.6H7" />
          </svg>
        {:else if tool.id === "redo-drawing"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10.5 4 13.5 6.8 10.5 9.6" />
            <path d="M13 6.8H6.8a3.3 3.3 0 0 0 0 6.6H9" />
          </svg>
        {:else if tool.id === "toggle-visibility"}
          {#if tool.active || tool.glyph === "⊘"}
            <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2.5 2.5 13.5 13.5" />
              <path d="M6.4 4.3A6.8 6.8 0 0 1 8 4c3.8 0 6.2 4 6.2 4a11.3 11.3 0 0 1-2.1 2.4" />
              <path d="M9.6 11.7A6.8 6.8 0 0 1 8 12c-3.8 0-6.2-4-6.2-4a11.4 11.4 0 0 1 2.4-2.6" />
            </svg>
          {:else}
            <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M1.8 8s2.4-4 6.2-4 6.2 4 6.2 4-2.4 4-6.2 4-6.2-4-6.2-4Z" />
              <circle cx="8" cy="8" r="1.8" />
            </svg>
          {/if}
        {:else if tool.id === "clear-drawings"}
          <svg class="tool-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2.5 4.5h11" />
            <path d="M6 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5" />
            <path d="M4 4.5l.7 8.5a1 1 0 0 0 1 .9h4.6a1 1 0 0 0 1-.9l.7-8.5" />
          </svg>
        {:else}
          {tool.glyph}
        {/if}
      </button>
    {/each}
  </div>

  <div class="frame-body" class:headless={!showHeader}>
    {#if showHeader}
      <div class="frame-head">
        <strong>{model.title}</strong>
        <div class="chips">
          {#each model.chips as chip}
            <button
              type="button"
              data-chart-frame-chip={chip.id}
              class={chipClass(chip)}
              onclick={() => {
                void onSelectChip(chip.id);
              }}
            >
              {chip.label}
            </button>
          {/each}
        </div>
        <span>{model.statusLabel ?? ""}</span>
      </div>
    {/if}

    <div class="frame-content" class:dense>
      {@render children?.()}
    </div>
  </div>
</section>

<style>
  .chart-frame-shell {
    min-width: 0;
    min-height: 0;
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr);
    border-right: 1px solid var(--chartx-border, #8f9aa1);
    overflow: hidden;
    background: var(--chartx-surface-canvas, #fbfdfd);
    color: var(--chartx-text-primary, #33434b);
  }

  .chart-frame-shell.dense {
    border-right: 0;
  }

  .tool-rail {
    display: grid;
    grid-auto-rows: 27px;
    align-content: start;
    gap: 1px;
    padding: 3px 2px;
    border-right: 1px solid var(--chartx-border, #8f9aa1);
    background: var(--chartx-surface-pane, #f2f5f6);
    overflow-x: hidden;
    overflow-y: auto;
    scrollbar-width: none;
  }

  .tool-rail::-webkit-scrollbar {
    display: none;
  }

  .tool-rail button {
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 3px;
    background: transparent;
    color: var(--chartx-text-muted, #33434b);
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 110ms ease, color 110ms ease;
  }

  .tool-svg {
    width: 15px;
    height: 15px;
    display: block;
  }

  .tool-rail button.active,
  .tool-rail button:hover:not(:disabled) {
    background: var(--chartx-selection, #e7f2f4);
    color: var(--chartx-focus, #0f5964);
  }

  .tool-rail button.active {
    box-shadow: inset 2px 0 0 var(--chartx-focus, #0f5964);
    color: var(--chartx-text-primary, #0f5964);
  }

  .tool-rail button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .frame-body {
    min-width: 0;
    min-height: 0;
    display: grid;
    grid-template-rows: 30px minmax(0, 1fr);
    overflow: hidden;
  }

  .frame-body.headless {
    grid-template-rows: minmax(0, 1fr);
  }

  .frame-head {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
    padding: 0 8px;
    border-bottom: 1px solid var(--chartx-border, #c3cdd2);
    background: var(--chartx-surface-pane, #f8faf9);
    color: var(--chartx-text-primary, #33434b);
    white-space: nowrap;
    overflow: hidden;
  }

  .frame-head strong,
  .frame-head > span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .frame-head > span {
    color: var(--chartx-text-muted, #5d737b);
  }

  .chips {
    display: flex;
    gap: 3px;
    overflow: hidden;
  }

  .chips button {
    height: 22px;
    padding: 4px 8px;
    border: 1px solid var(--chartx-border, #c3cdd2);
    border-radius: var(--chartx-radius, 2px);
    background: var(--chartx-surface-elevated, #fff);
    color: var(--chartx-text-primary, #33434b);
    font-weight: 700;
    white-space: nowrap;
    cursor: pointer;
  }

  .chips button.accent {
    border-color: var(--chartx-focus, #7db1b9);
    color: var(--chartx-focus, #0f5964);
    background: var(--chartx-selection, #eef6f7);
  }

  .chips button.muted {
    color: var(--chartx-text-muted, #5d737b);
    background: var(--chartx-surface-pane, #f5f8f9);
  }

  .frame-content {
    min-height: 0;
    min-width: 0;
    overflow: hidden;
    padding: 10px;
    background:
      linear-gradient(var(--chartx-grid-major, #eef2f4) 1px, transparent 1px),
      linear-gradient(90deg, var(--chartx-grid-major, #eef2f4) 1px, transparent 1px),
      var(--chartx-surface-canvas, #fbfdfd);
    background-size: 42px 34px;
  }

  .frame-content.dense {
    padding: 0;
    background: var(--chartx-surface-canvas, #fbfdfd);
    display: flex;
  }
</style>
