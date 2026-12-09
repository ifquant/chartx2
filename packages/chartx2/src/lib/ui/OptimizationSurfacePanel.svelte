<script lang="ts">
  import {
    buildOptimizationSurfaceView,
    OptimizationCanvasHarness,
    type OptimizationMetricKey,
    type OptimizationSurfaceView,
    type ParameterAssignment,
    type ParameterSweepModel,
  } from "../public/performance";
  import {
    DEFAULT_CHARTX_VISUAL_THEME,
    resolveChartxVisualThemeFromElement,
    serializeChartxVisualThemeStyle,
    type ChartxLocale,
    type ChartxVisualTheme,
  } from "../visual-theme";

  type Props = {
    sweep: ParameterSweepModel;
    xParam: string;
    yParam: string;
    zMetric?: OptimizationMetricKey;
    title?: string;
    summary?: string;
    selectedRunId?: string | null;
    initialRenderMode?: OptimizationSurfaceView["renderMode"];
    initialColorMetric?: "topology" | "robustness";
    theme?: ChartxVisualTheme;
    locale?: ChartxLocale;
    density?: "default" | "compact";
    onSelectRun?: (runId: string, params: ParameterAssignment) => void;
  };

  let {
    sweep,
    xParam,
    yParam,
    zMetric = "sharpe",
    title = "",
    summary = undefined,
    selectedRunId = null,
    initialRenderMode = "surface-zero-3d",
    initialColorMetric = "robustness",
    theme = undefined,
    locale = "zh-CN",
    density = "compact",
    onSelectRun = undefined,
  }: Props = $props();

  let rootEl = $state<HTMLElement | null>(null);
  let renderMode = $state<OptimizationSurfaceView["renderMode"]>("surface-zero-3d");
  let colorMetric = $state<"topology" | "robustness">("robustness");
  let camera = $state<{ yaw: number; pitch: number }>({ yaw: -0.64, pitch: 0.56 });
  let localSelectedRunId = $state<string | null>(null);
  let initializedDefaults = false;

  $effect(() => {
    if (!initializedDefaults) {
      initializedDefaults = true;
      renderMode = initialRenderMode;
      colorMetric = initialColorMetric;
    }
  });

  const isEn = $derived(locale === "en-US");
  const resolvedTheme = $derived(
    theme ??
      (rootEl
        ? resolveChartxVisualThemeFromElement(rootEl, "opt-surface-auto")
        : DEFAULT_CHARTX_VISUAL_THEME),
  );
  const effectiveSelectedRunId = $derived(selectedRunId ?? localSelectedRunId);

  const surfaceView = $derived.by(() =>
    buildOptimizationSurfaceView({
      title:
        title ||
        (isEn
          ? `Parameter Surface · ${xParam} × ${yParam}`
          : `参数响应地形 · ${xParam} × ${yParam}`),
      summary,
      sweep,
      xParam,
      yParam,
      zMetric,
      colorMetric,
      renderMode,
      selectedRunId: effectiveSelectedRunId,
      camera,
    }),
  );

  const selectedPoint = $derived(
    surfaceView.dataset.points.find((pt) => pt.runId === surfaceView.selectedRunId) ?? null,
  );

  function handleSelectRun(runId: string): void {
    localSelectedRunId = runId;
    const hit = sweep.runs.find((r) => r.runId === runId);
    if (hit && onSelectRun) {
      onSelectRun(runId, { ...hit.params });
    }
  }

  function resetCamera(): void {
    camera = { yaw: -0.64, pitch: 0.56 };
  }

  function mountOptimizationCanvas(node: HTMLCanvasElement) {
    const harness = new OptimizationCanvasHarness(
      node,
      surfaceView,
      handleSelectRun,
      (nextCam) => {
        camera = nextCam;
      },
      resolvedTheme,
    );

    $effect(() => {
      harness.setTheme(resolvedTheme);
      harness.update(surfaceView);
    });

    return {
      destroy() {
        harness.destroy();
      },
    };
  }
</script>

<section
  bind:this={rootEl}
  class="opt-surface-panel"
  class:compact={density === "compact"}
  style={theme ? serializeChartxVisualThemeStyle(theme) : undefined}
  data-optimization-surface-panel
  data-optimization-render-mode={renderMode}
  data-optimization-color-metric={colorMetric}
>
  <header class="surface-toolbar">
    <div class="toolbar-group" role="tablist" aria-label="Surface Render Mode">
      <button
        type="button"
        class="tool-chip"
        class:active={renderMode === "surface-zero-3d"}
        data-optimization-surface-mode="surface-zero-3d"
        onclick={() => (renderMode = "surface-zero-3d")}
      >
        {isEn ? "3D + Zone" : "3D 地形+阈值面"}
      </button>
      <button
        type="button"
        class="tool-chip"
        class:active={renderMode === "surface-3d"}
        data-optimization-surface-mode="surface-3d"
        onclick={() => (renderMode = "surface-3d")}
      >
        {isEn ? "3D Mesh" : "3D 曲面"}
      </button>
      <button
        type="button"
        class="tool-chip"
        class:active={renderMode === "wireframe-3d"}
        data-optimization-surface-mode="wireframe-3d"
        onclick={() => (renderMode = "wireframe-3d")}
      >
        {isEn ? "Wireframe" : "线框"}
      </button>
      <button
        type="button"
        class="tool-chip"
        class:active={renderMode === "heatmap"}
        data-optimization-surface-mode="heatmap"
        onclick={() => (renderMode = "heatmap")}
      >
        {isEn ? "2D Contour" : "2D 等高矩阵"}
      </button>
    </div>

    <div class="toolbar-group">
      <button
        type="button"
        class="tool-chip"
        class:active={colorMetric === "robustness"}
        data-optimization-color-toggle="robustness"
        onclick={() =>
          (colorMetric = colorMetric === "robustness" ? "topology" : "robustness")}
      >
        {colorMetric === "robustness"
          ? isEn
            ? "Color: Plateau Robustness"
            : "着色: 邻域高原稳健度"
          : isEn
            ? "Color: Raw Objective"
            : "着色: 原始目标值"}
      </button>
      {#if renderMode !== "heatmap"}
        <button
          type="button"
          class="tool-chip"
          data-optimization-reset-camera
          onclick={resetCamera}
        >
          {isEn ? "Reset View" : "复位视角"}
        </button>
      {/if}
    </div>

    {#if selectedPoint}
      <div class="selected-readout" data-optimization-selected-readout>
        <span>
          {xParam}={selectedPoint.xValue}, {yParam}={selectedPoint.yValue}
        </span>
        <strong>Z={selectedPoint.zValue.toFixed(2)}</strong>
        {#if selectedPoint.robustnessScore !== undefined}
          <span class="rob-pill">
            {isEn ? "Plateau" : "高原分"} {selectedPoint.robustnessScore.toFixed(1)}
          </span>
        {/if}
      </div>
    {/if}
  </header>

  <div class="surface-canvas-wrap">
    <canvas
      class="surface-canvas"
      data-optimization-surface-canvas
      use:mountOptimizationCanvas
    ></canvas>
  </div>
</section>

<style>
  .opt-surface-panel {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
    height: 100%;
    min-height: 220px;
    padding: 6px;
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.18));
    border-radius: var(--chartx-radius, 4px);
    background: var(--chartx-surface-pane, #131722);
    color: var(--chartx-text-primary, #e6eaf2);
    box-sizing: border-box;
  }

  .opt-surface-panel.compact {
    min-height: 196px;
    padding: 4px 6px;
    gap: 4px;
  }

  .surface-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px 8px;
    flex-shrink: 0;
  }

  .toolbar-group {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
  }

  .tool-chip {
    padding: 2px 7px;
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.22));
    border-radius: 3px;
    background: var(--chartx-surface-elevated, #1c212e);
    color: var(--chartx-text-muted, #7f8799);
    font-size: 10.5px;
    font-family: inherit;
    cursor: pointer;
  }

  .tool-chip.active {
    border-color: var(--chartx-focus, #2962ff);
    color: var(--chartx-text-primary, #e6eaf2);
    background: color-mix(in srgb, var(--chartx-focus, #2962ff) 20%, var(--chartx-surface-elevated, #1c212e));
  }

  .selected-readout {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 10.5px;
    font-family: var(--chartx-font-numeric, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-variant-numeric: tabular-nums;
    color: var(--chartx-text-muted, #7f8799);
  }

  .selected-readout strong {
    color: var(--chartx-text-primary, #e6eaf2);
  }

  .rob-pill {
    padding: 1px 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--chartx-series-secondary, #f59e0b) 20%, transparent);
    color: var(--chartx-series-secondary, #f59e0b);
  }

  .surface-canvas-wrap {
    flex: 1;
    min-height: 170px;
    border: 1px solid var(--chartx-border, rgba(148, 163, 184, 0.14));
    border-radius: 3px;
    overflow: hidden;
    background: var(--chartx-surface-canvas, #0b0e14);
  }

  .surface-canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
</style>
