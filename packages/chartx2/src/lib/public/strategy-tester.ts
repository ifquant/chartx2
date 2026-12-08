import type { TradeLocationIntent } from "./performance";
import type { ChartxLocale } from "../visual-theme";

export type StrategyTesterPanelStatus = "loading" | "ready" | "empty" | "error";

export interface StrategyTesterMessages {
  eyebrow: string;
  defaultTitle: string;
  runsAriaLabel: string;
  tabsAriaLabel: string;
  filtersAriaLabel: string;
  tradesAriaLabel: string;
  parameterSetHeading: string;
  draftDiverges: string;
  draftMatches: string;
  resetDraft: string;
  runActionsHeading: string;
  runActionsDetail: string;
  editParametersFirst: string;
  actionRequestedSuffix: string;
  selectedTradeFallback: string;
  locateOnChart: string;
  errorHeading: string;
  errorFallback: string;
  emptyHeading: string;
  emptyFallback: string;
  loadingHeading: string;
  loadingFallback: string;
  summaryHeading: string;
  noSummaryMetrics: string;
  equityCurveHeading: string;
  pointsUnit: string;
  firstLabel: string;
  maxDrawdownLabel: string;
  latestLabel: string;
  noEquityPoints: string;
  tradesHeading: string;
  rowsUnit: string;
  sideColumn: string;
  entryColumn: string;
  exitColumn: string;
  pnlColumn: string;
  sideLong: string;
  sideShort: string;
  noMatchingTradesPrefix: string;
  currentFilterFallback: string;
  sideBreakdownHeading?: string;
  allColumn?: string;
  longColumn?: string;
  shortColumn?: string;
  monthlyReturnsHeading?: string;
  yearColumn?: string;
  totalColumn?: string;
  maeMfeLabel?: string;
}

export const STRATEGY_TESTER_MESSAGES_BY_LOCALE: Readonly<Record<ChartxLocale, StrategyTesterMessages>> =
  Object.freeze({
    "en-US": Object.freeze({
      eyebrow: "Strategy Tester",
      defaultTitle: "Strategy Tester",
      runsAriaLabel: "Strategy tester runs",
      tabsAriaLabel: "Strategy tester tabs",
      filtersAriaLabel: "Strategy tester filters",
      tradesAriaLabel: "Strategy tester trades",
      parameterSetHeading: "Parameter Set",
      draftDiverges: "Draft diverges from the active run",
      draftMatches: "Draft matches the active run",
      resetDraft: "Reset draft",
      runActionsHeading: "Run Actions",
      runActionsDetail: "Local tester actions only",
      editParametersFirst: "Edit parameters before running",
      actionRequestedSuffix: "requested.",
      selectedTradeFallback: "Selected Trade",
      locateOnChart: "Locate on chart",
      errorHeading: "Error",
      errorFallback: "The strategy tester could not load.",
      emptyHeading: "Empty",
      emptyFallback: "No strategy tester data is available yet.",
      loadingHeading: "Loading",
      loadingFallback: "Preparing strategy tester data.",
      summaryHeading: "Summary",
      noSummaryMetrics: "No summary metrics.",
      equityCurveHeading: "Equity Curve",
      pointsUnit: "points",
      firstLabel: "First",
      maxDrawdownLabel: "Max DD",
      latestLabel: "Latest",
      noEquityPoints: "No equity points.",
      tradesHeading: "Trades",
      rowsUnit: "rows",
      sideColumn: "Side",
      entryColumn: "Entry",
      exitColumn: "Exit",
      pnlColumn: "P&L",
      sideLong: "long",
      sideShort: "short",
      noMatchingTradesPrefix: "No trades match ",
      currentFilterFallback: "the current filter",
      sideBreakdownHeading: "Long / Short Breakdown",
      allColumn: "All",
      longColumn: "Long",
      shortColumn: "Short",
      monthlyReturnsHeading: "Monthly Returns (%)",
      yearColumn: "Year",
      totalColumn: "Total",
      maeMfeLabel: "MAE / MFE",
    }),
    "zh-CN": Object.freeze({
      eyebrow: "策略回测",
      defaultTitle: "策略回测",
      runsAriaLabel: "策略回测运行批次",
      tabsAriaLabel: "策略回测视图标签",
      filtersAriaLabel: "策略回测成交筛选",
      tradesAriaLabel: "策略回测成交明细",
      parameterSetHeading: "参数配置",
      draftDiverges: "参数草稿已改动，尚未重跑",
      draftMatches: "参数草稿与当前回测一致",
      resetDraft: "重置草稿",
      runActionsHeading: "回测操作",
      runActionsDetail: "本地回测面板控制项",
      editParametersFirst: "请先修改参数再执行",
      actionRequestedSuffix: "已提交。",
      selectedTradeFallback: "选中成交详情",
      locateOnChart: "在主图定位 K 线",
      errorHeading: "错误",
      errorFallback: "策略回测加载失败。",
      emptyHeading: "暂无数据",
      emptyFallback: "暂无策略回测数据。",
      loadingHeading: "加载中",
      loadingFallback: "正在准备策略回测数据。",
      summaryHeading: "绩效概览",
      noSummaryMetrics: "暂无绩效指标。",
      equityCurveHeading: "权益与回撤曲线",
      pointsUnit: "点",
      firstLabel: "期初权益",
      maxDrawdownLabel: "最大回撤",
      latestLabel: "最新权益",
      noEquityPoints: "暂无权益曲线数据。",
      tradesHeading: "成交明细",
      rowsUnit: "笔",
      sideColumn: "方向",
      entryColumn: "开仓/时间",
      exitColumn: "平仓/动作",
      pnlColumn: "盈亏",
      sideLong: "多",
      sideShort: "空",
      noMatchingTradesPrefix: "当前筛选下无成交记录：",
      currentFilterFallback: "当前条件",
      sideBreakdownHeading: "多空分拆绩效",
      allColumn: "合计",
      longColumn: "多头",
      shortColumn: "空头",
      monthlyReturnsHeading: "月度收益热力表 (%)",
      yearColumn: "年份",
      totalColumn: "年度",
      maeMfeLabel: "MAE / MFE",
    }),
  });

export const DEFAULT_STRATEGY_TESTER_MESSAGES: StrategyTesterMessages =
  STRATEGY_TESTER_MESSAGES_BY_LOCALE["en-US"];

export function resolveStrategyTesterMessages(
  locale: ChartxLocale = "en-US",
  overrides?: Partial<StrategyTesterMessages>,
): StrategyTesterMessages {
  const base = STRATEGY_TESTER_MESSAGES_BY_LOCALE[locale] ?? DEFAULT_STRATEGY_TESTER_MESSAGES;
  return overrides ? Object.freeze({ ...base, ...overrides }) : base;
}
export type StrategyTesterBuiltInTabId = "overview" | "ratios" | "trades" | "list" | "analytics";
export type StrategyTesterTabId = StrategyTesterBuiltInTabId | (string & {});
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
  sideBreakdown?: readonly StrategyTesterSideBreakdownRow[];
  monthlyReturns?: readonly StrategyTesterMonthlyReturnRow[];
}

export interface StrategyTesterSideBreakdownRow {
  id: string;
  label: string;
  allValue: string;
  longValue: string;
  shortValue: string;
  tone?: "positive" | "negative" | "neutral";
}

export interface StrategyTesterMonthlyReturnCell {
  month: number;
  returnPct: number | null;
  label: string;
}

export interface StrategyTesterMonthlyReturnRow {
  year: number;
  months: readonly StrategyTesterMonthlyReturnCell[];
  yearReturnPct: number | null;
  yearLabel: string;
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
  maeLabel?: string;
  mfeLabel?: string;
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

  let minVal = Infinity;
  let maxVal = -Infinity;
  let runningPeak = points[0]!.value;
  let rawMaxDd = 0;
  const drawdowns = new Array<number>(points.length);

  for (let i = 0; i < points.length; i += 1) {
    const p = points[i]!;
    if (p.value < minVal) minVal = p.value;
    if (p.value > maxVal) maxVal = p.value;
    if (p.value > runningPeak) {
      runningPeak = p.value;
    }
    const dd =
      typeof p.drawdown === "number" && Number.isFinite(p.drawdown)
        ? Math.max(0, Math.abs(p.drawdown))
        : runningPeak > 0
          ? Math.max(0, (runningPeak - p.value) / runningPeak)
          : 0;
    drawdowns[i] = dd;
    if (dd > rawMaxDd) rawMaxDd = dd;
  }
  const span = maxVal - minVal;
  const maxDd = Math.max(0.0001, rawMaxDd);

  const eqCoords: string[] = [];
  const ddCoords: string[] = [];
  const count = points.length;

  for (let i = 0; i < count; i++) {
    const x = count === 1 ? width / 2 : (i / (count - 1)) * width;
    const normEq = span === 0 ? 0.5 : (points[i]!.value - minVal) / span;
    const eqY = eqBottom - normEq * eqHeight;
    eqCoords.push(`${x.toFixed(1)},${eqY.toFixed(1)}`);

    const normDd = Math.min(1, drawdowns[i]! / maxDd);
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
    maxDrawdownRatio: rawMaxDd,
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
  sideBreakdown?: readonly StrategyTesterSideBreakdownRow[];
  monthlyReturns?: readonly StrategyTesterMonthlyReturnRow[];
  state: StrategyTesterPanelStateModel;
}
