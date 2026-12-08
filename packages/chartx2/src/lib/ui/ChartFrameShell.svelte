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
        {tool.glyph}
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
    border-bottom: 1px solid var(--chartx-border, #cbd4d8);
    background: transparent;
    color: var(--chartx-text-muted, #33434b);
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 110ms ease, color 110ms ease;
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
