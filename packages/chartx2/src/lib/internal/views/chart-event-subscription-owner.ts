import type {
  PhaseOneChartTypeChangeHandler,
  PhaseOneClickHandler,
  PhaseOneCrosshairMoveHandler,
  PhaseOneDrawingMutationHandler,
  PhaseOneDrawingSelectionChangeHandler,
  PhaseOneMarkerGeometryHandler,
  PhaseOnePaneEventHandler,
} from "./chart-api-types";

export function createChartEventSubscriptionOwner(deps: {
  subscribeCrosshairMove(handler: PhaseOneCrosshairMoveHandler): void;
  unsubscribeCrosshairMove(handler: PhaseOneCrosshairMoveHandler): void;
  subscribeClick(handler: PhaseOneClickHandler): void;
  unsubscribeClick(handler: PhaseOneClickHandler): void;
  subscribeDrawingSelectionChange(handler: PhaseOneDrawingSelectionChangeHandler): void;
  unsubscribeDrawingSelectionChange(handler: PhaseOneDrawingSelectionChangeHandler): void;
  subscribeDrawingMutation?: (handler: PhaseOneDrawingMutationHandler) => void;
  unsubscribeDrawingMutation?: (handler: PhaseOneDrawingMutationHandler) => void;
  subscribePaneEvents(handler: PhaseOnePaneEventHandler): void;
  unsubscribePaneEvents(handler: PhaseOnePaneEventHandler): void;
  subscribeChartTypeChange(handler: PhaseOneChartTypeChangeHandler): void;
  unsubscribeChartTypeChange(handler: PhaseOneChartTypeChangeHandler): void;
  subscribeMarkerGeometry(handler: PhaseOneMarkerGeometryHandler): void;
  unsubscribeMarkerGeometry(handler: PhaseOneMarkerGeometryHandler): void;
}) {
  return {
    subscribeCrosshairMove: deps.subscribeCrosshairMove,
    unsubscribeCrosshairMove: deps.unsubscribeCrosshairMove,
    subscribeClick: deps.subscribeClick,
    unsubscribeClick: deps.unsubscribeClick,
    subscribeDrawingSelectionChange: deps.subscribeDrawingSelectionChange,
    unsubscribeDrawingSelectionChange: deps.unsubscribeDrawingSelectionChange,
    subscribeDrawingMutation: deps.subscribeDrawingMutation,
    unsubscribeDrawingMutation: deps.unsubscribeDrawingMutation,
    subscribePaneEvents: deps.subscribePaneEvents,
    unsubscribePaneEvents: deps.unsubscribePaneEvents,
    subscribeChartTypeChange: deps.subscribeChartTypeChange,
    unsubscribeChartTypeChange: deps.unsubscribeChartTypeChange,
    subscribeMarkerGeometry: deps.subscribeMarkerGeometry,
    unsubscribeMarkerGeometry: deps.unsubscribeMarkerGeometry,
  };
}
