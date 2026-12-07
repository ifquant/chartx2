import {
  type PaneFrame,
  type PaneModelState,
} from "../model";
import {
  calculateBaseBarSpacing,
  clamp,
  invalidateMeasuredLayout,
  measureLayoutCached,
  resolveBarSpacing,
  resolveChartPointerHit,
  resolvePanePoint,
  type ChartHitRegion,
  type LayoutGeometry,
  type PanePoint,
} from "./chart-layout-geometry";
import { createChartPaneLayoutOwner } from "./chart-pane-layout-owner";
import { handleClickRuntime } from "./chart-canvas-runtime";
import {
  handleDoubleClickRuntime,
  handleKeyboardViewportRuntime,
  handlePointerLeaveRuntime,
  handlePointerUpRuntime,
  handleWheelZoomRuntime,
} from "./chart-input-runtime";
import {
  handlePointerDownRuntime,
  handlePointerMoveRuntime,
} from "./chart-pointer-runtime";
import { createChartPaneResizeBlockOwner } from "./chart-pane-resize-block-owner";
import type {
  DragState,
  DrawingDragHandle,
  DrawingDragState,
  PaneResizeState,
} from "./chart-view-state";

export function createChartInteractionHandlers<Readout>(deps: {
  defaultLayout: LayoutGeometry;
  getLayoutGeometry?: () => LayoutGeometry;
  getPriceAxisPosition?: () => "left" | "right";
  paneGap: number;
  paneDividerHitSlop: number;
  barSpacingBounds: {
    minBarSpacing: number;
    maxBarSpacing: number;
  };
  getCanvas(): HTMLCanvasElement | null;
  getManualLayout(): Pick<LayoutGeometry, "width" | "height"> | null;
  listPanes(): readonly PaneModelState[];
  getPointCount(): number;
  getBarSpacing(): number | null;
  setBarSpacing(value: number): void;
  getRightOffset(): number;
  setRightOffset(value: number): void;
  getPrimaryPriceRange?: () => { minValue: number; maxValue: number } | null;
  hasManualPrimaryPriceRange?: () => boolean;
  setPrimaryPriceRangeOverride?: (range: { minValue: number; maxValue: number } | null) => void;
  isPrimaryPriceScaleInverted?: () => boolean;
  isPrimaryPriceScaleLogarithmic?: () => boolean;
  resetPriceScaleAuto?: () => void;
  resetChartView?: () => void;
  toggleLogScale?: () => void;
  togglePercentageScale?: () => void;
  toggleInvertScale?: () => void;
  getCrosshair(): PanePoint | null;
  setCrosshair(point: PanePoint | null): void;
  getDragState(): DragState | null;
  setDragState(state: DragState | null): void;
  getDrawingDragState(): DrawingDragState | null;
  setDrawingDragState(state: DrawingDragState | null): void;
  getPaneResizeState(): PaneResizeState | null;
  setPaneResizeState(state: PaneResizeState | null): void;
  getHoveredDrawingId?: () => string | null;
  getHoveredDrawingHandle?: () => DrawingDragHandle | null;
  setHoveredDrawingId(id: string | null): void;
  setHoveredDrawingHandle(handle: DrawingDragHandle | null): void;
  clearDrawingSnapGuide(): void;
  resolveHitDrawing(
    point: PanePoint,
    layout: LayoutGeometry,
    paneFrames?: readonly PaneFrame[],
  ): { id: string } | null;
  resolveSelectedTrendLineDragHandle(
    point: PanePoint,
    layout: LayoutGeometry,
    paneFrames: readonly PaneFrame[],
  ): DrawingDragState | null;
  applyPaneResize(clientY: number, layout: LayoutGeometry, paneFrames: readonly PaneFrame[]): void;
  applyDrawingDrag(
    dragState: DrawingDragState,
    point: PanePoint,
    layout: LayoutGeometry,
    paneFrames: readonly PaneFrame[],
    modifiers?: { ctrlOrMetaKey?: boolean },
  ): void;
  onDrawingDragEnd?: (drawingId: string) => void;
  focusCanvas(): void;
  renderCanvas(canvas: HTMLCanvasElement): void;
  renderOverlayCanvas?: (canvas: HTMLCanvasElement) => void;
  selectDrawing(id: string | null): void;
  buildReadout(point: PanePoint | null, layout: LayoutGeometry): Readout;
  emitClick(readout: Readout, point: PanePoint | null): void;
  hasSelectedDrawing(): boolean;
  clearSelectedDrawing(): void;
  removeSelectedDrawing(): void;
}): {
  handleResize(): void;
  handlePointerMove(event: PointerEvent): void;
  handlePointerLeave(): void;
  handlePointerDown(event: PointerEvent): void;
  handlePointerUp(event: PointerEvent): void;
  handleWheel(event: WheelEvent): void;
  handleClick(event: MouseEvent): void;
  handleDoubleClick(event: MouseEvent): void;
  handleKeyDown(event: KeyboardEvent): void;
} {
  const getLayout = (): LayoutGeometry => {
    const baseLayout = deps.getLayoutGeometry?.() ?? deps.defaultLayout;
    const canvas = deps.getCanvas();
    return canvas === null
      ? baseLayout
      : measureLayoutCached(canvas, baseLayout, deps.getManualLayout());
  };

  const resolveRegion = (
    event: Pick<MouseEvent, "clientX" | "clientY">,
    layout: LayoutGeometry,
  ): ChartHitRegion => {
    const canvas = deps.getCanvas();
    if (canvas === null) {
      return "outside";
    }
    return resolveChartPointerHit(
      canvas,
      event,
      layout,
      deps.getPriceAxisPosition?.() ?? "right",
    ).region;
  };

  const paneLayoutOwner = createChartPaneLayoutOwner({
    listPanes: () => deps.listPanes(),
    paneGap: deps.paneGap,
  });
  const paneResizeBlockOwner = createChartPaneResizeBlockOwner();

  const getPaneFrames = (layout: LayoutGeometry): readonly PaneFrame[] =>
    paneLayoutOwner.paneFrames(layout.height - layout.top - layout.bottom);

  const resolvePoint = (
    event: Pick<MouseEvent, "clientX" | "clientY">,
    layout: LayoutGeometry,
  ): PanePoint | null => {
    const canvas = deps.getCanvas();
    return canvas === null ? null : resolvePanePoint(canvas, event, layout);
  };

  const renderIfAttached = (): void => {
    const canvas = deps.getCanvas();
    if (canvas !== null) {
      deps.renderCanvas(canvas);
    }
  };

  const renderOverlayIfAttached = deps.renderOverlayCanvas === undefined
    ? undefined
    : (): void => {
        const canvas = deps.getCanvas();
        if (canvas !== null) {
          deps.renderOverlayCanvas!(canvas);
        }
      };

  const setCursor = (cursor: string): void => {
    const canvas = deps.getCanvas();
    if (canvas !== null) {
      canvas.style.cursor = cursor;
    }
  };

  return {
    handleResize: () => {
      const canvas = deps.getCanvas();
      if (canvas !== null) {
        invalidateMeasuredLayout(canvas);
      }
      if (canvas !== null && deps.getManualLayout() === null) {
        deps.renderCanvas(canvas);
      }
    },
    handlePointerMove: (event) => {
      handlePointerMoveRuntime(event, {
        hasCanvas: () => deps.getCanvas() !== null,
        getLayout,
        getPaneFrames,
        listPanes: () => deps.listPanes(),
        hasPaneResizeState: () => deps.getPaneResizeState() !== null,
        clearDrawingSnapGuide: () => {
          deps.clearDrawingSnapGuide();
        },
        applyPaneResize: (clientY, layout, paneFrames) => {
          deps.applyPaneResize(clientY, layout, paneFrames as readonly PaneFrame[]);
        },
        hasDrawingDragState: () => deps.getDrawingDragState() !== null,
        getDrawingDragState: () => deps.getDrawingDragState(),
        resolvePanePoint: resolvePoint,
        resolveHitRegion: resolveRegion,
        setCrosshair: (point) => {
          deps.setCrosshair(point);
        },
        applyDrawingDrag: (dragState, point, layout, paneFrames, modifiers) => {
          deps.applyDrawingDrag(dragState, point, layout, paneFrames as readonly PaneFrame[], modifiers);
        },
        setCursor,
        render: renderIfAttached,
        renderOverlay: renderOverlayIfAttached,
        hasDragState: () => deps.getDragState() !== null,
        getDragState: () => deps.getDragState(),
        getPointCount: () => deps.getPointCount(),
        getBarSpacing: () => deps.getBarSpacing(),
        setBarSpacing: (value) => {
          deps.setBarSpacing(value);
        },
        clampBarSpacing: (value) =>
          clamp(value, deps.barSpacingBounds.minBarSpacing, deps.barSpacingBounds.maxBarSpacing),
        resolveBarSpacing: (currentSpacing, paneWidth, pointCount) =>
          resolveBarSpacing(currentSpacing, paneWidth, pointCount, deps.barSpacingBounds),
        setRightOffset: (value) => {
          deps.setRightOffset(value);
        },
        setPrimaryPriceRangeOverride: deps.setPrimaryPriceRangeOverride
          ? (range) => deps.setPrimaryPriceRangeOverride!(range)
          : undefined,
        resolvePaneDivider: (panes, paneFrames, y) =>
          paneLayoutOwner.resolvePaneDivider(
            y,
            0,
            deps.paneDividerHitSlop,
            paneFrames as readonly PaneFrame[],
          ),
        resolveHitDrawing: (point, layout, paneFrames) =>
          deps.resolveHitDrawing(point, layout, paneFrames as readonly PaneFrame[]),
        resolveSelectedTrendLineDragHandle: (point, layout, paneFrames) =>
          deps.resolveSelectedTrendLineDragHandle(point, layout, paneFrames as readonly PaneFrame[]),
        getHoveredDrawingId: deps.getHoveredDrawingId,
        getHoveredDrawingHandle: deps.getHoveredDrawingHandle,
        setHoveredDrawingId: (id) => {
          deps.setHoveredDrawingId(id);
        },
        setHoveredDrawingHandle: (handle) => {
          deps.setHoveredDrawingHandle(handle);
        },
      });
    },
    handlePointerLeave: () => {
      handlePointerLeaveRuntime({
        hasCanvas: () => deps.getCanvas() !== null,
        hasCrosshair: () => deps.getCrosshair() !== null,
        hasDragState: () => deps.getDragState() !== null,
        hasDrawingDragState: () => deps.getDrawingDragState() !== null,
        hasPaneResizeState: () => deps.getPaneResizeState() !== null,
        clearCrosshair: () => {
          deps.setCrosshair(null);
        },
        clearHoveredDrawing: () => {
          deps.setHoveredDrawingId(null);
        },
        clearHoveredDrawingHandle: () => {
          deps.setHoveredDrawingHandle(null);
        },
        clearDrawingSnapGuide: () => {
          deps.clearDrawingSnapGuide();
        },
        getHoveredDrawingId: deps.getHoveredDrawingId,
        getHoveredDrawingHandle: deps.getHoveredDrawingHandle,
        setCursor,
        render: renderIfAttached,
        renderOverlay: renderOverlayIfAttached,
      });
    },
    handlePointerDown: (event) => {
      handlePointerDownRuntime(event, {
        hasCanvas: () => deps.getCanvas() !== null,
        getPointCount: () => deps.getPointCount(),
        getLayout,
        getPaneFrames,
        listPanes: () => deps.listPanes(),
        resolvePanePoint: resolvePoint,
        resolveHitRegion: resolveRegion,
        resolvePaneDivider: (panes, paneFrames, y) =>
          paneLayoutOwner.resolvePaneDivider(
            y,
            0,
            deps.paneDividerHitSlop,
            paneFrames as readonly PaneFrame[],
          ),
        resolveSelectedTrendLineDragHandle: (point, layout, paneFrames) =>
          deps.resolveSelectedTrendLineDragHandle(point, layout, paneFrames as readonly PaneFrame[]),
        focusCanvas: () => {
          deps.focusCanvas();
        },
        setPaneResizeState: (state) => {
          deps.setPaneResizeState(state);
        },
        resolvePaneResizeState: (upperPaneId, lowerPaneId, startClientY, paneFrames) =>
          paneResizeBlockOwner.resolvePaneResizeState(upperPaneId, lowerPaneId, startClientY, {
            getPaneById: (paneId) => deps.listPanes().find((pane) => pane.id === paneId),
            listPanes: () => deps.listPanes(),
            paneFrames: () => paneFrames,
          }),
        setCrosshair: (point) => {
          deps.setCrosshair(point);
        },
        setDrawingDragState: (state) => {
          deps.setDrawingDragState(state);
        },
        setHoveredDrawingId: (id) => {
          deps.setHoveredDrawingId(id);
        },
        setHoveredDrawingHandle: (handle) => {
          deps.setHoveredDrawingHandle(handle);
        },
        setDragState: (state) => {
          deps.setDragState(state);
        },
        getRightOffset: () => deps.getRightOffset(),
        getBarSpacing: () => deps.getBarSpacing(),
        resolveBarSpacing: (currentSpacing, paneWidth, pointCount) =>
          resolveBarSpacing(currentSpacing, paneWidth, pointCount, deps.barSpacingBounds),
        getPrimaryPriceRange: deps.getPrimaryPriceRange,
        hasManualPrimaryPriceRange: deps.hasManualPrimaryPriceRange,
        isPrimaryPriceScaleInverted: deps.isPrimaryPriceScaleInverted,
        isPrimaryPriceScaleLogarithmic: deps.isPrimaryPriceScaleLogarithmic,
        setCursor,
        setPointerCapture: (pointerId) => {
          deps.getCanvas()?.setPointerCapture(pointerId);
        },
        render: renderIfAttached,
      });
    },
    handlePointerUp: (event) => {
      handlePointerUpRuntime(event.pointerId, {
        hasCanvas: () => deps.getCanvas() !== null,
        hasPointerCapture: (pointerId) => deps.getCanvas()?.hasPointerCapture(pointerId) ?? false,
        releasePointerCapture: (pointerId) => {
          deps.getCanvas()?.releasePointerCapture(pointerId);
        },
        getDrawingDragId: () => deps.getDrawingDragState()?.drawingId ?? null,
        onDrawingDragEnd: deps.onDrawingDragEnd,
        clearDragState: () => {
          deps.setDragState(null);
        },
        clearDrawingDragState: () => {
          deps.setDrawingDragState(null);
        },
        clearPaneResizeState: () => {
          deps.setPaneResizeState(null);
        },
        clearHoveredDrawingHandle: () => {
          deps.setHoveredDrawingHandle(null);
        },
        clearDrawingSnapGuide: () => {
          deps.clearDrawingSnapGuide();
        },
        hasCrosshair: () => deps.getCrosshair() !== null,
        setCursor,
      });
    },
    handleWheel: (event) => {
      const layout = getLayout();
      const hitPoint = resolvePoint(event, layout);
      handleWheelZoomRuntime(event.deltaY, {
        hasCanvas: () => deps.getCanvas() !== null,
        getPointCount: () => deps.getPointCount(),
        preventDefault: () => {
          event.preventDefault();
        },
        getLayout: () => layout,
        getBarSpacing: () => deps.getBarSpacing(),
        setBarSpacing: (value) => {
          deps.setBarSpacing(value);
        },
        getRightOffset: () => deps.getRightOffset(),
        setRightOffset: (value) => {
          deps.setRightOffset(value);
        },
        anchorPlotX: hitPoint?.x ?? null,
        calculateBaseBarSpacing,
        clampBarSpacing: (value) =>
          clamp(value, deps.barSpacingBounds.minBarSpacing, deps.barSpacingBounds.maxBarSpacing),
        render: renderIfAttached,
      });
    },
    handleClick: (event) => {
      handleClickRuntime(event, {
        hasCanvas: () => deps.getCanvas() !== null,
        getLayout,
        resolvePanePoint: resolvePoint,
        resolveHitDrawing: (point, layout) => deps.resolveHitDrawing(point, layout),
        selectDrawing: (id) => {
          deps.selectDrawing(id);
        },
        buildReadout: (point, layout) => deps.buildReadout(point, layout),
        emitClick: (readout, point) => {
          deps.emitClick(readout, point);
        },
      });
    },
    handleDoubleClick: (event) => {
      const layout = getLayout();
      handleDoubleClickRuntime(event, {
        hasCanvas: () => deps.getCanvas() !== null,
        getPointCount: () => deps.getPointCount(),
        resolveHitRegion: (ev) => resolveRegion(ev, layout),
        resetPriceScaleAuto: () => {
          deps.resetPriceScaleAuto?.();
        },
        resetChartView: () => {
          deps.resetChartView?.();
        },
        render: renderIfAttached,
      });
    },
    handleKeyDown: (event) => {
      handleKeyboardViewportRuntime(event.key, {
        hasCanvas: () => deps.getCanvas() !== null,
        getPointCount: () => deps.getPointCount(),
        hasSelectedDrawing: () => deps.hasSelectedDrawing(),
        preventDefault: () => {
          event.preventDefault();
        },
        clearSelectedDrawing: () => {
          deps.clearSelectedDrawing();
        },
        removeSelectedDrawing: () => {
          deps.removeSelectedDrawing();
        },
        getLayout,
        getBarSpacing: () => deps.getBarSpacing(),
        setBarSpacing: (value) => {
          deps.setBarSpacing(value);
        },
        adjustRightOffset: (delta) => {
          deps.setRightOffset(deps.getRightOffset() + delta);
        },
        calculateBaseBarSpacing,
        clampBarSpacing: (value) =>
          clamp(value, deps.barSpacingBounds.minBarSpacing, deps.barSpacingBounds.maxBarSpacing),
        altKey: event.altKey,
        resetChartView: deps.resetChartView,
        toggleLogScale: deps.toggleLogScale,
        togglePercentageScale: deps.togglePercentageScale,
        toggleInvertScale: deps.toggleInvertScale,
        render: renderIfAttached,
      });
    },
  };
}
