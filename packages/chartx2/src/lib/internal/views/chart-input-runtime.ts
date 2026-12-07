type LayoutLike = { width: number; left: number; right: number };

export function handlePointerLeaveRuntime(
  deps: {
    hasCanvas(): boolean;
    hasCrosshair(): boolean;
    hasDragState(): boolean;
    hasDrawingDragState(): boolean;
    hasPaneResizeState(): boolean;
    clearCrosshair(): void;
    clearHoveredDrawing(): void;
    clearHoveredDrawingHandle(): void;
    clearDrawingSnapGuide(): void;
    getHoveredDrawingId?: () => string | null;
    getHoveredDrawingHandle?: () => "start" | "end" | "aux" | "move" | null;
    setCursor(cursor: string): void;
    render(): void;
    renderOverlay?: () => void;
  },
): void {
  if (
    !deps.hasCanvas() ||
    !deps.hasCrosshair() ||
    deps.hasDragState() ||
    deps.hasDrawingDragState() ||
    deps.hasPaneResizeState()
  ) {
    return;
  }

  const hadHovered =
    (deps.getHoveredDrawingId?.() ?? null) !== null
    || (deps.getHoveredDrawingHandle?.() ?? null) !== null;
  deps.clearCrosshair();
  deps.clearHoveredDrawing();
  deps.clearHoveredDrawingHandle();
  deps.clearDrawingSnapGuide();
  deps.setCursor("default");
  if (!hadHovered && deps.renderOverlay !== undefined) {
    deps.renderOverlay();
  } else {
    deps.render();
  }
}

export function handlePointerUpRuntime(
  pointerId: number,
  deps: {
    hasCanvas(): boolean;
    hasPointerCapture(pointerId: number): boolean;
    releasePointerCapture(pointerId: number): void;
    getDrawingDragId?: () => string | null;
    onDrawingDragEnd?: (drawingId: string) => void;
    clearDragState(): void;
    clearDrawingDragState(): void;
    clearPaneResizeState(): void;
    clearHoveredDrawingHandle(): void;
    clearDrawingSnapGuide(): void;
    hasCrosshair(): boolean;
    setCursor(cursor: string): void;
  },
): void {
  if (!deps.hasCanvas()) {
    return;
  }

  const finishedDrawingId = deps.getDrawingDragId?.() ?? null;
  if (deps.hasPointerCapture(pointerId)) {
    deps.releasePointerCapture(pointerId);
  }
  deps.clearDragState();
  deps.clearDrawingDragState();
  deps.clearPaneResizeState();
  deps.clearHoveredDrawingHandle();
  deps.clearDrawingSnapGuide();
  deps.setCursor(deps.hasCrosshair() ? "crosshair" : "default");
  if (finishedDrawingId !== null) {
    deps.onDrawingDragEnd?.(finishedDrawingId);
  }
}

export function handleWheelZoomRuntime(
  deltaY: number,
  deps: {
    hasCanvas(): boolean;
    getPointCount(): number;
    preventDefault(): void;
    getLayout(): LayoutLike;
    getBarSpacing(): number | null;
    setBarSpacing(value: number): void;
    getRightOffset?: () => number;
    setRightOffset?: (value: number) => void;
    anchorPlotX?: number | null;
    calculateBaseBarSpacing(paneWidth: number, pointCount: number): number;
    clampBarSpacing(value: number): number;
    render(): void;
  },
): void {
  const pointCount = deps.getPointCount();
  if (!deps.hasCanvas() || pointCount === 0) {
    return;
  }

  deps.preventDefault();
  const layout = deps.getLayout();
  const paneWidth = layout.width - layout.left - layout.right;
  const baseSpacing = deps.calculateBaseBarSpacing(paneWidth, pointCount);
  const currentSpacing = deps.getBarSpacing() ?? baseSpacing;
  const factor = deltaY < 0 ? 1.15 : 0.87;
  const nextSpacing = deps.clampBarSpacing(currentSpacing * factor);
  deps.setBarSpacing(nextSpacing);

  if (
    deps.anchorPlotX !== undefined
    && deps.anchorPlotX !== null
    && Number.isFinite(deps.anchorPlotX)
    && deps.getRightOffset !== undefined
    && deps.setRightOffset !== undefined
    && currentSpacing > 0
    && nextSpacing > 0
    && nextSpacing !== currentSpacing
  ) {
    const clampedX = Math.max(0, Math.min(paneWidth, deps.anchorPlotX));
    const distanceFromRightPx = paneWidth - clampedX;
    const nextRightOffset =
      deps.getRightOffset() + distanceFromRightPx * (1 / nextSpacing - 1 / currentSpacing);
    deps.setRightOffset(nextRightOffset);
  }

  deps.render();
}

export function handleDoubleClickRuntime(
  event: { clientX: number; clientY: number },
  deps: {
    hasCanvas(): boolean;
    getPointCount(): number;
    resolveHitRegion(event: { clientX: number; clientY: number }): "plot" | "price-axis" | "time-axis" | "outside";
    resetPriceScaleAuto(): void;
    resetChartView(): void;
    render(): void;
  },
): void {
  if (!deps.hasCanvas() || deps.getPointCount() === 0) {
    return;
  }
  const region = deps.resolveHitRegion(event);
  if (region === "price-axis") {
    deps.resetPriceScaleAuto();
    deps.render();
    return;
  }
  if (region === "time-axis") {
    deps.resetChartView();
    deps.render();
  }
}

export function handleKeyboardViewportRuntime(
  key: string,
  deps: {
    hasCanvas(): boolean;
    getPointCount(): number;
    hasSelectedDrawing(): boolean;
    preventDefault(): void;
    clearSelectedDrawing(): void;
    removeSelectedDrawing(): void;
    getLayout(): LayoutLike;
    getBarSpacing(): number | null;
    setBarSpacing(value: number): void;
    adjustRightOffset(delta: number): void;
    calculateBaseBarSpacing(paneWidth: number, pointCount: number): number;
    clampBarSpacing(value: number): number;
    altKey?: boolean;
    resetChartView?: () => void;
    toggleLogScale?: () => void;
    togglePercentageScale?: () => void;
    toggleInvertScale?: () => void;
    render(): void;
  },
): void {
  const pointCount = deps.getPointCount();
  if (!deps.hasCanvas() || pointCount === 0) {
    return;
  }

  if (deps.altKey) {
    const lower = key.toLowerCase();
    if (lower === "r" && deps.resetChartView) {
      deps.preventDefault();
      deps.resetChartView();
      deps.render();
      return;
    }
    if (lower === "l" && deps.toggleLogScale) {
      deps.preventDefault();
      deps.toggleLogScale();
      deps.render();
      return;
    }
    if (lower === "p" && deps.togglePercentageScale) {
      deps.preventDefault();
      deps.togglePercentageScale();
      deps.render();
      return;
    }
    if (lower === "i" && deps.toggleInvertScale) {
      deps.preventDefault();
      deps.toggleInvertScale();
      deps.render();
      return;
    }
  }

  if (deps.hasSelectedDrawing()) {
    switch (key) {
      case "Escape":
        deps.preventDefault();
        deps.clearSelectedDrawing();
        return;
      case "Backspace":
      case "Delete":
        deps.preventDefault();
        deps.removeSelectedDrawing();
        return;
      default:
        break;
    }
  }

  const layout = deps.getLayout();
  const paneWidth = layout.width - layout.left - layout.right;
  const baseSpacing = deps.calculateBaseBarSpacing(paneWidth, pointCount);
  const currentSpacing = deps.getBarSpacing() ?? baseSpacing;

  switch (key) {
    case "ArrowUp":
      deps.preventDefault();
      deps.setBarSpacing(deps.clampBarSpacing(currentSpacing * 1.15));
      deps.render();
      return;
    case "ArrowDown":
      deps.preventDefault();
      deps.setBarSpacing(deps.clampBarSpacing(currentSpacing * 0.87));
      deps.render();
      return;
    case "ArrowLeft":
      deps.preventDefault();
      deps.adjustRightOffset(-0.6);
      deps.render();
      return;
    case "ArrowRight":
      deps.preventDefault();
      deps.adjustRightOffset(0.6);
      deps.render();
      return;
    default:
      return;
  }
}
