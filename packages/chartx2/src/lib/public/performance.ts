export {
  computeRobustnessField,
  deriveOptimizationThresholdPlane,
  OptimizationCanvasHarness,
  OptimizationDatasetRegistry,
  optimizationMetricLabel,
  PerformanceCanvasHarness,
  PerformanceReportModel,
  createPerformanceReportModel,
  createRunLocationIntent,
  createSampleParameterSweep,
  createSampleStrategyRunFromSummary,
  createSampleStrategyRun,
  createTradeLocationIntent,
} from "../internal/performance";
import {
  OptimizationDatasetRegistry as RegistryImpl,
  deriveOptimizationThresholdPlane as deriveThresholdPlaneImpl,
  createRunLocationIntent as createRunIntentImpl,
} from "../internal/performance";
import type {
  OptimizationMetricKey as OptMetricKey,
  OptimizationSurfaceView as OptSurfaceView,
  ParameterSweepModel as SweepModel,
} from "../internal/performance";

export interface BuildOptimizationSurfaceViewInput {
  id?: string;
  title: string;
  summary?: string;
  sweep: SweepModel;
  xParam: string;
  yParam: string;
  zMetric?: OptMetricKey;
  colorMetric?: "topology" | "robustness";
  renderMode?: OptSurfaceView["renderMode"];
  selectedRunId?: string | null;
  camera?: { yaw: number; pitch: number };
}

export function buildOptimizationSurfaceView(
  input: BuildOptimizationSurfaceViewInput,
): OptSurfaceView {
  const zMetric: OptMetricKey = input.zMetric ?? "sharpe";
  const colorMetric = input.colorMetric ?? "topology";
  const registry = new RegistryImpl(input.sweep);
  const dataset = registry.getParameterSurface({
    sweepId: input.sweep.id,
    xParam: input.xParam,
    yParam: input.yParam,
    zMetric,
    colorMetric,
  });
  const selectedId =
    input.selectedRunId ??
    dataset.points.reduce<string | null>((bestId, pt) => {
      if (bestId === null) return pt.runId;
      const best = dataset.points.find((p) => p.runId === bestId);
      return !best || pt.zValue > best.zValue ? pt.runId : bestId;
    }, null);
  const selectedRun = input.sweep.runs.find((r) => r.runId === selectedId) ?? null;
  const thresholdPlane = deriveThresholdPlaneImpl(zMetric, dataset.points);

  return {
    id: input.id ?? `opt-surface-${input.sweep.id}`,
    title: input.title,
    summary:
      input.summary ??
      `${dataset.points.length} trials · ${input.xParam} × ${input.yParam}`,
    dataset,
    selectedRunId: selectedId,
    selectedRunIntent: selectedRun
      ? createRunIntentImpl(selectedRun, input.id ?? input.sweep.id)
      : null,
    renderMode: input.renderMode ?? "surface-zero-3d",
    thresholdPlane,
    camera: input.camera ?? { yaw: -0.64, pitch: 0.56 },
  };
}

export type {
  AxisModel,
  BenchmarkSeries,
  BreakdownDataset,
  BreakdownSlice,
  BreakdownSpec,
  ClosedTrade,
  DistributionBin,
  DistributionDataset,
  DistributionSpec,
  EquityBasis,
  EquitySeries,
  EquitySeriesPoint,
  EquitySeriesSpec,
  EquitySnapshot,
  ExcursionPoint,
  ExcursionSeries,
  FillEvent,
  MeasureUnit,
  MetricCardModel,
  NormalizationMode,
  NumericScaleModel,
  OrderEvent,
  OrderSide,
  OrderType,
  OptimizationMetricKey,
  OptimizationSurfaceView,
  ParameterAssignment,
  RobustnessField,
  ParameterSurfaceDataset,
  ParameterSurfacePoint,
  ParameterSurfaceSpec,
  ParameterSweepModel,
  ParameterValue,
  PerformanceMetricKey,
  PerformanceReportSnapshot,
  PerformanceReportView,
  PerformanceScope,
  PerformanceVisualKind,
  RangeCompareDataset,
  RangeCompareDatum,
  RunLocationIntent,
  SideSlice,
  ScalarSeries,
  ScalarSeriesPoint,
  StrategyRunModel,
  StrategyRunSummary,
  ThresholdPlane,
  TradeListRow,
  TradeLocationIntent,
  TradeSide,
  XDomainKind,
} from "../internal/performance";
