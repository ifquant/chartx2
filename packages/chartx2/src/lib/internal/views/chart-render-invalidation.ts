type CanvasLike = HTMLCanvasElement;

export type ChartRenderLayer = "full" | "overlay";

export function createChartRenderInvalidation(deps: {
  getCanvas(): CanvasLike | null;
  renderCanvas(canvas: CanvasLike, layer?: ChartRenderLayer): void;
  scheduleFrame?: (callback: () => void) => number;
  cancelFrame?: (handle: number) => void;
}) {
  let pendingFrame: number | null = null;
  let dirtyLayer: ChartRenderLayer | null = null;

  const resolveScheduler = () => {
    if (deps.scheduleFrame !== undefined) {
      return {
        schedule: deps.scheduleFrame,
        cancel: deps.cancelFrame ?? (() => {}),
      };
    }
    if (typeof globalThis.requestAnimationFrame === "function") {
      return {
        schedule: (cb: () => void) => globalThis.requestAnimationFrame(cb),
        cancel: (handle: number) => {
          if (typeof globalThis.cancelAnimationFrame === "function") {
            globalThis.cancelAnimationFrame(handle);
          }
        },
      };
    }
    return null;
  };

  const invokeRender = (canvas: CanvasLike, layer: ChartRenderLayer): void => {
    if (layer === "overlay") {
      deps.renderCanvas(canvas, "overlay");
    } else {
      deps.renderCanvas(canvas);
    }
  };

  const flush = (): void => {
    const layer = dirtyLayer ?? "full";
    dirtyLayer = null;
    if (pendingFrame !== null) {
      const scheduler = resolveScheduler();
      scheduler?.cancel(pendingFrame);
      pendingFrame = null;
    }
    const canvas = deps.getCanvas();
    if (canvas === null) {
      return;
    }
    invokeRender(canvas, layer);
  };

  const schedule = (layer: ChartRenderLayer): void => {
    const canvas = deps.getCanvas();
    if (canvas === null) {
      return;
    }
    if (dirtyLayer !== "full") {
      dirtyLayer = layer;
    }
    const scheduler = resolveScheduler();
    if (scheduler === null) {
      const targetLayer = dirtyLayer ?? layer;
      dirtyLayer = null;
      invokeRender(canvas, targetLayer);
      return;
    }
    if (pendingFrame !== null) {
      return;
    }
    pendingFrame = scheduler.schedule(() => {
      pendingFrame = null;
      const targetLayer = dirtyLayer ?? "full";
      dirtyLayer = null;
      const attachedCanvas = deps.getCanvas();
      if (attachedCanvas === null) {
        return;
      }
      invokeRender(attachedCanvas, targetLayer);
    });
  };

  return {
    renderIfAttached(): void {
      schedule("full");
    },
    renderOverlayIfAttached(): void {
      schedule("overlay");
    },
    renderNow(layer: ChartRenderLayer = "full"): void {
      if (layer === "full" || dirtyLayer !== "full") {
        dirtyLayer = layer;
      }
      flush();
    },
    cancel(): void {
      dirtyLayer = null;
      if (pendingFrame !== null) {
        const scheduler = resolveScheduler();
        scheduler?.cancel(pendingFrame);
        pendingFrame = null;
      }
    },
  };
}
