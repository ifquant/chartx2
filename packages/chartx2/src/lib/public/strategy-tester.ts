import type { TradeLocationIntent } from "./performance";

export type StrategyTesterPanelStatus = "loading" | "ready" | "empty" | "error";
export type StrategyTesterTabId = string;
export type StrategyTesterTradeSide = "long" | "short";

export interface StrategyTesterSummaryMetric {
  id: string;
  label: string;
  valueLabel: string;
  detailLabel?: string;
  tone?: "positive" | "negative" | "neutral";
}

export interface StrategyTesterSummaryShellModel {
  title: string;
  runLabel?: string;
  statusLabel: string;
  highlights: readonly StrategyTesterSummaryMetric[];
}

export interface StrategyTesterTabModel {
  id: StrategyTesterTabId;
  label: string;
  badgeLabel?: string;
  disabled?: boolean;
}

export interface StrategyTesterFilterOption {
  id: string;
  label: string;
  badgeLabel?: string;
  tradeIds?: readonly string[];
  disabled?: boolean;
}

export interface StrategyTesterRunMetric {
  id: string;
  label: string;
  valueLabel: string;
}

export interface StrategyTesterParameterFieldOption {
  value: string;
  label: string;
}

export interface StrategyTesterParameterField {
  id: string;
  label: string;
  value: string;
  kind: "number" | "select";
  step?: number;
  suffixLabel?: string;
  options?: readonly StrategyTesterParameterFieldOption[];
}

export interface StrategyTesterAction {
  id: string;
  label: string;
  tone?: "default" | "primary";
  disabled?: boolean;
  requiresDirtyDraft?: boolean;
  resultLabel?: string;
}

export interface StrategyTesterRunOption {
  id: string;
  label: string;
  badgeLabel?: string;
  runLabel?: string;
  runMetrics?: readonly StrategyTesterRunMetric[];
  parameterFields?: readonly StrategyTesterParameterField[];
  actions?: readonly StrategyTesterAction[];
  summaryMetrics: readonly StrategyTesterSummaryMetric[];
  filterOptions?: readonly StrategyTesterFilterOption[];
  activeFilterId?: string;
  trades: readonly StrategyTesterTradeRow[];
  tradeDetails?: readonly StrategyTesterTradeDetail[];
  equityCurve: readonly StrategyTesterEquityPoint[];
}

export interface StrategyTesterTradeDetailField {
  id: string;
  label: string;
  valueLabel: string;
}

export interface StrategyTesterTradeDetail {
  tradeId: string;
  title?: string;
  subtitle?: string;
  statusLabel?: string;
  fields: readonly StrategyTesterTradeDetailField[];
  locateIntent?: TradeLocationIntent;
  locateLabel?: string;
}

export interface StrategyTesterTradeRow {
  id: string;
  side: StrategyTesterTradeSide;
  symbolLabel?: string;
  entryTimeLabel: string;
  exitTimeLabel: string;
  entryPriceLabel?: string;
  exitPriceLabel?: string;
  quantityLabel?: string;
  durationLabel?: string;
  pnlLabel: string;
  statusLabel?: string;
}

export interface StrategyTesterEquityPoint {
  id: string;
  timeLabel: string;
  equityLabel: string;
  value: number;
  benchmarkValue?: number;
  /** Non-negative drawdown ratio (0..1) or percentage for underwater curve rendering. */
  drawdown?: number;
  drawdownLabel?: string;
  tradeId?: string;
  active?: boolean;
}

export interface StrategyTesterCurveGeometry {
  equityPath: string;
  equityAreaPath: string;
  drawdownAreaPath: string;
  drawdownLinePath: string;
  maxDrawdownRatio: number;
}

/**
 * Computes normalized SVG path strings (viewBox 0..1000 x 0..180) for dual
 * Equity (top 0..112) and Underwater Drawdown (bottom 124..174) curves.
 */
export function buildStrategyTesterCurveGeometry(
  points: readonly StrategyTesterEquityPoint[],
): StrategyTesterCurveGeometry {
  if (points.length === 0) {
    return {
      equityPath: "",
      equityAreaPath: "",
      drawdownAreaPath: "",
      drawdownLinePath: "",
      maxDrawdownRatio: 0,
    };
  }

  const width = 1000;
  const eqTop = 8;
  const eqBottom = 112;
  const eqHeight = eqBottom - eqTop;
  const ddTop = 126;
  const ddBottom = 174;
  const ddHeight = ddBottom - ddTop;

  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal;

  let runningPeak = points[0].value;
  const drawdowns = points.map((p) => {
    if (p.value > runningPeak) {
      runningPeak = p.value;
    }
    if (typeof p.drawdown === "number" && Number.isFinite(p.drawdown)) {
      return Math.max(0, Math.abs(p.drawdown));
    }
    return runningPeak > 0 ? Math.max(0, (runningPeak - p.value) / runningPeak) : 0;
  });
  const maxDd = Math.max(0.0001, ...drawdowns);

  const eqCoords: string[] = [];
  const ddCoords: string[] = [];
  const count = points.length;

  for (let i = 0; i < count; i++) {
    const x = count === 1 ? width / 2 : (i / (count - 1)) * width;
    const normEq = span === 0 ? 0.5 : (points[i].value - minVal) / span;
    const eqY = eqBottom - normEq * eqHeight;
    eqCoords.push(`${x.toFixed(1)},${eqY.toFixed(1)}`);

    const normDd = Math.min(1, drawdowns[i] / maxDd);
    const ddY = ddTop + normDd * ddHeight;
    ddCoords.push(`${x.toFixed(1)},${ddY.toFixed(1)}`);
  }

  const firstX = count === 1 ? width / 2 : 0;
  const lastX = count === 1 ? width / 2 : width;
  const equityPath = `M ${eqCoords.join(" L ")}`;
  const equityAreaPath = `${equityPath} L ${lastX.toFixed(1)},${eqBottom} L ${firstX.toFixed(1)},${eqBottom} Z`;
  const drawdownLinePath = `M ${ddCoords.join(" L ")}`;
  const drawdownAreaPath = `M ${firstX.toFixed(1)},${ddTop} L ${ddCoords.join(" L ")} L ${lastX.toFixed(1)},${ddTop} Z`;

  return {
    equityPath,
    equityAreaPath,
    drawdownAreaPath,
    drawdownLinePath,
    maxDrawdownRatio: Math.max(...drawdowns),
  };
}

export interface StrategyTesterPanelStateModel {
  status: StrategyTesterPanelStatus;
  activeTabId: StrategyTesterTabId;
  statusLabel?: string;
  emptyLabel?: string;
  errorLabel?: string;
}

export interface StrategyTesterPanelModel {
  title: string;
  runLabel?: string;
  summaryShell?: StrategyTesterSummaryShellModel;
  runMetrics?: readonly StrategyTesterRunMetric[];
  runOptions?: readonly StrategyTesterRunOption[];
  activeRunOptionId?: string;
  summaryMetrics: readonly StrategyTesterSummaryMetric[];
  tabs: readonly StrategyTesterTabModel[];
  filterOptions?: readonly StrategyTesterFilterOption[];
  activeFilterId?: string;
  trades: readonly StrategyTesterTradeRow[];
  tradeDetails?: readonly StrategyTesterTradeDetail[];
  equityCurve: readonly StrategyTesterEquityPoint[];
  state: StrategyTesterPanelStateModel;
}
