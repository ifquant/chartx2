type LayoutLike = { width: number; height: number; top: number; right: number; bottom: number; left: number };
type PaneSpecLike = {
  id: string;
  kind: "primary" | "secondary";
  preferredHeight: number | null;
  resizable: boolean;
};
type PaneFrameLike = { id: string; top: number; height: number };
type PaneDividerLike = {
  upperPaneId: string;
  lowerPaneId: string;
  upperHeight: number;
  lowerHeight: number;
};
type PanePointLike = { x: number; y: number } | null;
type HitRegionLike = "plot" | "price-axis" | "time-axis" | "outside";
type PriceRangeRawLike = { minValue: number; maxValue: number };
type DragStateLike = {
  kind?: "plot" | "price-axis" | "time-axis";
  startClientX: number;
  startClientY?: number;
  startRightOffset: number;
  startBarSpacing?: number;
  startPriceRange?: PriceRangeRawLike | null;
  primaryPaneHeight?: number;
  invertScale?: boolean;
  logarithmic?: boolean;
};
type DrawingDragHandleLike = "start" | "end" | "aux" | "move";
type DrawingDragStateLike = { drawingId: string; handle: DrawingDragHandleLike };
type PaneResizeBlockSnapshotLike = {
  controlledPaneId: string;
  blockPaneIds: readonly string[];
  startControlledHeight: number;
  startVariableSpan: number;
  minOpposingHeight: number;
};
type PaneResizeGroupLike = {
  controlledPaneId: string;
  opposingPaneId: string;
  blockPaneIds: readonly string[];
  participatingPaneIds: readonly string[];
  variablePaneIds: readonly string[];
  fixedPaneIds: readonly string[];
  mode: "adjacent-upper" | "adjacent-lower" | "downstream";
};
type PaneResizeStateLike = {
  startClientY: number;
  activeBlock: {
    dividerAfterPaneId: string;
    dividerBeforePaneId: string;
    snapshot: PaneResizeBlockSnapshotLike;
    group: PaneResizeGroupLike;
    controlledPaneId: string;
    controlsUpperPane: boolean;
  };
};

function scalePriceRangeAroundCenter(
  range: PriceRangeRawLike,
  factor: number,
  logarithmic: boolean,
): PriceRangeRawLike {
  if (logarithmic && range.minValue > 0 && range.maxValue > 0) {
    const logMin = Math.log10(range.minValue);
    const logMax = Math.log10(range.maxValue);
    const logCenter = (logMin + logMax) * 0.5;
    const logHalf = Math.max(1e-6, (logMax - logMin) * 0.5 * factor);
    return {
      minValue: Math.pow(10, logCenter - logHalf),
      maxValue: Math.pow(10, logCenter + logHalf),
    };
  }
  const center = (range.minValue + range.maxValue) * 0.5;
  const half = Math.max(1e-9, (range.maxValue - range.minValue) * 0.5 * factor);
  return {
    minValue: center - half,
    maxValue: center + half,
  };
}

export function handlePointerDownRuntime(
  event: { clientX: number; clientY: number; pointerId: number; button?: number },
  deps: {
    hasCanvas(): boolean;
    getPointCount(): number;
    getLayout(): LayoutLike;
    getPaneFrames(layout: LayoutLike): readonly PaneFrameLike[];
    listPanes(): readonly PaneSpecLike[];
    resolvePanePoint(event: { clientX: number; clientY: number }, layout: LayoutLike): PanePointLike;
    resolveHitRegion?: (event: { clientX: number; clientY: number }, layout: LayoutLike) => HitRegionLike;
    resolvePaneDivider(
      panes: readonly PaneSpecLike[],
      paneFrames: readonly PaneFrameLike[],
      y: number | null,
    ): PaneDividerLike | null;
    resolveSelectedTrendLineDragHandle(
      point: Exclude<PanePointLike, null>,
      layout: LayoutLike,
      paneFrames: readonly PaneFrameLike[],
    ): DrawingDragStateLike | null;
    focusCanvas(): void;
    setPaneResizeState(state: PaneResizeStateLike): void;
    resolvePaneResizeState(
      upperPaneId: string,
      lowerPaneId: string,
      startClientY: number,
      paneFrames: readonly PaneFrameLike[],
    ): PaneResizeStateLike | null;
    setCrosshair(point: PanePointLike): void;
    setDrawingDragState(state: DrawingDragStateLike): void;
    setHoveredDrawingId(id: string | null): void;
    setHoveredDrawingHandle(handle: DrawingDragHandleLike | null): void;
    setDragState(state: DragStateLike): void;
    getRightOffset(): number;
    getBarSpacing?: () => number | null;
    resolveBarSpacing?: (currentSpacing: number | null, paneWidth: number, pointCount: number) => number;
    getPrimaryPriceRange?: () => PriceRangeRawLike | null;
    hasManualPrimaryPriceRange?: () => boolean;
    isPrimaryPriceScaleInverted?: () => boolean;
    isPrimaryPriceScaleLogarithmic?: () => boolean;
    setCursor(cursor: string): void;
    setPointerCapture(pointerId: number): void;
    render(): void;
  },
): void {
  if (!deps.hasCanvas() || deps.getPointCount() === 0) {
    return;
  }
  if (event.button !== undefined && event.button !== 0) {
    return;
  }

  const layout = deps.getLayout();
  const paneFrames = deps.getPaneFrames(layout);
  const region = deps.resolveHitRegion?.(event, layout) ?? "plot";

  if (region === "price-axis") {
    const priceRange = deps.getPrimaryPriceRange?.() ?? null;
    if (priceRange === null || priceRange.maxValue <= priceRange.minValue) {
      return;
    }
    const primaryHeight = paneFrames.find((pane) => pane.id === "primary")?.height
      ?? Math.max(1, layout.height - layout.top - layout.bottom);
    deps.focusCanvas();
    deps.setDragState({
      kind: "price-axis",
      startClientX: event.clientX,
      startClientY: event.clientY,
      startRightOffset: deps.getRightOffset(),
      startPriceRange: { ...priceRange },
      primaryPaneHeight: primaryHeight,
      invertScale: deps.isPrimaryPriceScaleInverted?.() ?? false,
      logarithmic: deps.isPrimaryPriceScaleLogarithmic?.() ?? false,
    });
    deps.setCursor("ns-resize");
    deps.setPointerCapture(event.pointerId);
    return;
  }

  if (region === "time-axis") {
    const paneWidth = Math.max(1, layout.width - layout.left - layout.right);
    const pointCount = deps.getPointCount();
    const startSpacing =
      deps.resolveBarSpacing?.(deps.getBarSpacing?.() ?? null, paneWidth, pointCount)
      ?? deps.getBarSpacing?.()
      ?? 8;
    deps.focusCanvas();
    deps.setDragState({
      kind: "time-axis",
      startClientX: event.clientX,
      startClientY: event.clientY,
      startRightOffset: deps.getRightOffset(),
      startBarSpacing: startSpacing,
    });
    deps.setCursor("ew-resize");
    deps.setPointerCapture(event.pointerId);
    return;
  }

  const point = deps.resolvePanePoint(event, layout);
  const divider = deps.resolvePaneDivider(deps.listPanes(), paneFrames, point?.y ?? null);

  if (divider !== null) {
    const resizeState = deps.resolvePaneResizeState(
      divider.upperPaneId,
      divider.lowerPaneId,
      event.clientY,
      paneFrames,
    );
    if (resizeState === null) {
      return;
    }
    deps.focusCanvas();
    deps.setPaneResizeState(resizeState);
    deps.setCursor("row-resize");
    deps.setPointerCapture(event.pointerId);
    return;
  }

  if (point !== null) {
    const hitHandle = deps.resolveSelectedTrendLineDragHandle(point, layout, paneFrames);
    if (hitHandle !== null) {
      deps.focusCanvas();
      deps.setCrosshair(point);
      deps.setDrawingDragState(hitHandle);
      deps.setHoveredDrawingId(hitHandle.drawingId);
      deps.setHoveredDrawingHandle(hitHandle.handle);
      deps.setCursor("grabbing");
      deps.setPointerCapture(event.pointerId);
      deps.render();
      return;
    }
  }

  const manualRange = deps.hasManualPrimaryPriceRange?.() ? (deps.getPrimaryPriceRange?.() ?? null) : null;
  const primaryHeight = paneFrames.find((pane) => pane.id === "primary")?.height
    ?? Math.max(1, layout.height - layout.top - layout.bottom);
  deps.focusCanvas();
  deps.setDragState({
    kind: "plot",
    startClientX: event.clientX,
    startClientY: event.clientY,
    startRightOffset: deps.getRightOffset(),
    startPriceRange: manualRange ? { ...manualRange } : null,
    primaryPaneHeight: primaryHeight,
    invertScale: deps.isPrimaryPriceScaleInverted?.() ?? false,
    logarithmic: deps.isPrimaryPriceScaleLogarithmic?.() ?? false,
  });
  deps.setCursor("grabbing");
  deps.setPointerCapture(event.pointerId);
}

export function handlePointerMoveRuntime(
  event: { clientX: number; clientY: number; ctrlKey?: boolean; metaKey?: boolean },
  deps: {
    hasCanvas(): boolean;
    getLayout(): LayoutLike;
    getPaneFrames(layout: LayoutLike): readonly PaneFrameLike[];
    listPanes(): readonly PaneSpecLike[];
    hasPaneResizeState(): boolean;
    clearDrawingSnapGuide(): void;
    applyPaneResize(clientY: number, layout: LayoutLike, paneFrames: readonly PaneFrameLike[]): void;
    hasDrawingDragState(): boolean;
    getDrawingDragState(): DrawingDragStateLike | null;
    resolvePanePoint(event: { clientX: number; clientY: number }, layout: LayoutLike): PanePointLike;
    resolveHitRegion?: (event: { clientX: number; clientY: number }, layout: LayoutLike) => HitRegionLike;
    setCrosshair(point: PanePointLike): void;
    applyDrawingDrag(
      dragState: DrawingDragStateLike,
      point: Exclude<PanePointLike, null>,
      layout: LayoutLike,
      paneFrames: readonly PaneFrameLike[],
      modifiers?: { ctrlOrMetaKey?: boolean },
    ): void;
    setCursor(cursor: string): void;
    render(): void;
    renderOverlay?: () => void;
    hasDragState(): boolean;
    getDragState(): DragStateLike | null;
    getPointCount(): number;
    getBarSpacing(): number | null;
    setBarSpacing?: (value: number) => void;
    clampBarSpacing?: (value: number) => number;
    resolveBarSpacing(currentSpacing: number | null, paneWidth: number, pointCount: number): number;
    setRightOffset(value: number): void;
    setPrimaryPriceRangeOverride?: (range: PriceRangeRawLike) => void;
    resolvePaneDivider(
      panes: readonly PaneSpecLike[],
      paneFrames: readonly PaneFrameLike[],
      y: number | null,
    ): PaneDividerLike | null;
    resolveHitDrawing(
      point: Exclude<PanePointLike, null>,
      layout: LayoutLike,
      paneFrames: readonly PaneFrameLike[],
    ): { id: string } | null;
    resolveSelectedTrendLineDragHandle(
      point: Exclude<PanePointLike, null>,
      layout: LayoutLike,
      paneFrames: readonly PaneFrameLike[],
    ): DrawingDragStateLike | null;
    getHoveredDrawingId?: () => string | null;
    getHoveredDrawingHandle?: () => DrawingDragHandleLike | null;
    setHoveredDrawingId(id: string | null): void;
    setHoveredDrawingHandle(handle: DrawingDragHandleLike | null): void;
  },
): void {
  if (!deps.hasCanvas()) {
    return;
  }

  const layout = deps.getLayout();
  const paneFrames = deps.getPaneFrames(layout);

  if (deps.hasPaneResizeState()) {
    deps.clearDrawingSnapGuide();
    deps.applyPaneResize(event.clientY, layout, paneFrames);
    deps.setCrosshair(deps.resolvePanePoint(event, layout));
    deps.render();
    return;
  }

  if (deps.hasDrawingDragState()) {
    const point = deps.resolvePanePoint(event, layout);
    deps.setCrosshair(point);
    const drawingDragState = deps.getDrawingDragState();
    if (point !== null && drawingDragState !== null) {
      const ctrlOrMetaKey = Boolean(event.ctrlKey || event.metaKey);
      if (ctrlOrMetaKey) {
        deps.applyDrawingDrag(drawingDragState, point, layout, paneFrames, { ctrlOrMetaKey: true });
      } else {
        deps.applyDrawingDrag(drawingDragState, point, layout, paneFrames);
      }
    }
    deps.setCursor("grabbing");
    deps.render();
    return;
  }

  const pointCount = deps.getPointCount();
  const dragState = deps.hasDragState() ? deps.getDragState() : null;
  if (dragState !== null && pointCount > 0) {
    if (dragState.kind === "price-axis" && dragState.startPriceRange && deps.setPrimaryPriceRangeOverride) {
      const deltaY = event.clientY - (dragState.startClientY ?? event.clientY);
      const factor = Math.min(10, Math.max(0.1, Math.exp(deltaY * 0.008)));
      const nextRange = scalePriceRangeAroundCenter(
        dragState.startPriceRange,
        factor,
        Boolean(dragState.logarithmic),
      );
      deps.setPrimaryPriceRangeOverride(nextRange);
      deps.setCursor("ns-resize");
      deps.render();
      return;
    }

    if (dragState.kind === "time-axis" && dragState.startBarSpacing !== undefined && deps.setBarSpacing) {
      const deltaX = event.clientX - dragState.startClientX;
      const factor = Math.min(8, Math.max(0.125, Math.exp(deltaX * 0.006)));
      const rawSpacing = dragState.startBarSpacing * factor;
      const clamped = deps.clampBarSpacing ? deps.clampBarSpacing(rawSpacing) : rawSpacing;
      deps.setBarSpacing(clamped);
      deps.setCursor("ew-resize");
      deps.render();
      return;
    }

    const paneWidth = layout.width - layout.left - layout.right;
    const spacing = deps.resolveBarSpacing(deps.getBarSpacing(), paneWidth, pointCount);
    const deltaBars = (event.clientX - dragState.startClientX) / spacing;
    deps.setRightOffset(dragState.startRightOffset - deltaBars);

    if (
      dragState.startPriceRange
      && dragState.startClientY !== undefined
      && dragState.primaryPaneHeight
      && dragState.primaryPaneHeight > 0
      && deps.setPrimaryPriceRangeOverride
    ) {
      const deltaY = event.clientY - dragState.startClientY;
      const direction = dragState.invertScale ? -1 : 1;
      const ratioShift = (deltaY / dragState.primaryPaneHeight) * direction;
      if (dragState.logarithmic && dragState.startPriceRange.minValue > 0 && dragState.startPriceRange.maxValue > 0) {
        const logMin = Math.log10(dragState.startPriceRange.minValue);
        const logMax = Math.log10(dragState.startPriceRange.maxValue);
        const logShift = ratioShift * (logMax - logMin);
        deps.setPrimaryPriceRangeOverride({
          minValue: Math.pow(10, logMin + logShift),
          maxValue: Math.pow(10, logMax + logShift),
        });
      } else {
        const span = dragState.startPriceRange.maxValue - dragState.startPriceRange.minValue;
        const priceShift = ratioShift * span;
        deps.setPrimaryPriceRangeOverride({
          minValue: dragState.startPriceRange.minValue + priceShift,
          maxValue: dragState.startPriceRange.maxValue + priceShift,
        });
      }
    }
  }

  const region = deps.resolveHitRegion?.(event, layout) ?? "plot";
  const point = deps.resolvePanePoint(event, layout);
  const divider = deps.resolvePaneDivider(deps.listPanes(), paneFrames, point?.y ?? null);
  deps.setCrosshair(point);
  const prevHoveredDrawingId = deps.getHoveredDrawingId?.() ?? null;
  const prevHoveredDrawingHandle = deps.getHoveredDrawingHandle?.() ?? null;
  const hoveredDrawing =
    divider === null && !deps.hasDragState() && point !== null
      ? deps.resolveHitDrawing(point, layout, paneFrames)
      : null;
  const hoveredHandle =
    divider === null && !deps.hasDragState() && point !== null
      ? deps.resolveSelectedTrendLineDragHandle(point, layout, paneFrames)
      : null;
  const nextHoveredDrawingId = hoveredDrawing?.id ?? null;
  const nextHoveredDrawingHandle = hoveredHandle?.handle ?? null;
  deps.setHoveredDrawingId(nextHoveredDrawingId);
  deps.setHoveredDrawingHandle(nextHoveredDrawingHandle);
  const nextCursor =
    divider !== null
      ? "row-resize"
      : deps.hasDragState()
        ? "grabbing"
        : region === "price-axis"
          ? "ns-resize"
          : region === "time-axis"
            ? "ew-resize"
            : hoveredHandle !== null
              ? "move"
              : hoveredDrawing !== null
                ? "pointer"
                : "crosshair";
  deps.setCursor(nextCursor);
  if (
    !deps.hasDragState()
    && nextHoveredDrawingId === prevHoveredDrawingId
    && nextHoveredDrawingHandle === prevHoveredDrawingHandle
    && deps.renderOverlay !== undefined
  ) {
    deps.renderOverlay();
  } else {
    deps.render();
  }
}
