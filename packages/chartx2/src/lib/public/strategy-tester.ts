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
  overlaysButtonLabel?: string;
  overlayGrossLabel?: string;
  overlayBenchmarkLabel?: string;
  overlayMarkersLabel?: string;
  overlayCompareLabel?: string;
  excursionsHeading?: string;
  maeScatterLabel?: string;
  mfeScatterLabel?: string;
  pnlHistogramLabel?: string;
  splitExcursionLabel?: string;
  noExcursionsLabel?: string;
  topDrawdownsHeading?: string;
  drawdownRankColumn?: string;
  drawdownDepthColumn?: string;
  drawdownWindowColumn?: string;
  drawdownDurationColumn?: string;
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
      overlaysButtonLabel: "Overlays",
      overlayGrossLabel: "Gross (Zero Cost)",
      overlayBenchmarkLabel: "Benchmark (Buy & Hold)",
      overlayMarkersLabel: "Regimes & Drawdown Bands",
      overlayCompareLabel: "Comparison Runs",
      excursionsHeading: "Excursion & Distribution",
      maeScatterLabel: "MAE vs P&L",
      mfeScatterLabel: "MFE vs P&L",
      pnlHistogramLabel: "P&L Distribution",
      splitExcursionLabel: "All Views",
      noExcursionsLabel: "No closed-trade excursions available.",
      topDrawdownsHeading: "Top Drawdown Episodes",
      drawdownRankColumn: "#",
      drawdownDepthColumn: "Depth",
      drawdownWindowColumn: "Peak → Trough",
      drawdownDurationColumn: "Bars / Recovery",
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
      overlaysButtonLabel: "叠加层",
      overlayGrossLabel: "毛收益 (零摩擦)",
      overlayBenchmarkLabel: "基准 (Buy & Hold)",
      overlayMarkersLabel: "回撤带与换月标记",
      overlayCompareLabel: "多组对比曲线",
      excursionsHeading: "极值偏移与盈亏分布",
      maeScatterLabel: "MAE vs 盈亏",
      mfeScatterLabel: "MFE vs 盈亏",
      pnlHistogramLabel: "盈亏分布直方图",
      splitExcursionLabel: "三图同屏",
      noExcursionsLabel: "暂无已平仓交易的 MAE/MFE 极值数据。",
      topDrawdownsHeading: "最大水下回撤区间 (点击定位主图)",
      drawdownRankColumn: "#",
      drawdownDepthColumn: "最大深度",
      drawdownWindowColumn: "峰值 → 谷底",
      drawdownDurationColumn: "历时 / 修复",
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
export type StrategyTesterBuiltInTabId =
  | "overview"
  | "ratios"
  | "trades"
  | "list"
  | "analytics"
  | "excursions";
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
  excursionPoints?: readonly StrategyTesterExcursionPoint[];
  topDrawdowns?: readonly StrategyTesterDrawdownRow[];
  comparisonCurves?: readonly StrategyTesterComparisonCurve[];
}

export interface StrategyTesterExcursionPoint {
  tradeId: string;
  side: StrategyTesterTradeSide;
  pnl: number;
  maeAmount: number;
  mfeAmount: number;
  maePct?: number;
  mfePct?: number;
  label?: string;
  locateIntent?: TradeLocationIntent;
}

export interface StrategyTesterDrawdownRow {
  id: string;
  rank: number;
  depthPct: number;
  depthLabel: string;
  peakToTroughBars: number;
  recoveryBars?: number | null;
  windowLabel: string;
  durationLabel: string;
  peakTimeSec?: number;
  troughTimeSec?: number;
  recoveryTimeSec?: number | null;
  locateIntent?: TradeLocationIntent;
}

export interface StrategyTesterComparisonCurvePoint {
  timeSec: number;
  value: number;
}

export interface StrategyTesterComparisonCurve {
  id: string;
  label: string;
  color?: string;
  lineStyle?: "solid" | "dashed" | "dotted";
  points: readonly StrategyTesterComparisonCurvePoint[];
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
  /** Numeric bar timestamp in integer Unix seconds for MarketChart time-axis & crosshair sync. */
  timeSec?: number;
  /** Exact millisecond timestamp preserved alongside `eventSeq` for sub-second HFT precision. */
  timestampMs?: number;
  /** Monotonic sub-second sequence disambiguating same-millisecond events. */
  eventSeq?: number;
  timeLabel: string;
  equityLabel: string;
  value: number;
  /** Optional zero-cost / gross equity value at this bar. */
  grossValue?: number;
  benchmarkValue?: number;
  /** Optional regime or contract-switch annotation marker at this timestamp. */
  rollLabel?: string;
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
  excursionPoints?: readonly StrategyTesterExcursionPoint[];
  topDrawdowns?: readonly StrategyTesterDrawdownRow[];
  comparisonCurves?: readonly StrategyTesterComparisonCurve[];
  state: StrategyTesterPanelStateModel;
}

export interface StrategyTesterDataEquityPointInput {
  id?: string;
  timestampMs: number;
  /** Optional monotonic sequence number disambiguating multiple events within the same millisecond. */
  eventSeq?: number;
  timeLabel?: string;
  equity: number;
  grossValue?: number;
  drawdown?: number;
  benchmarkValue?: number;
  rollLabel?: string;
  tradeId?: string;
}

export interface StrategyTesterDataDrawdownInput {
  rank: number;
  peakTimeMs: number;
  troughTimeMs: number;
  recoveryTimeMs?: number | null;
  peakEquity?: number;
  troughEquity?: number;
  maxDrawdownPct: number;
  peakToTroughBars: number;
  recoveryBars?: number | null;
}

export interface StrategyTesterDataTradeInput {
  id: string;
  symbol?: string;
  side: StrategyTesterTradeSide;
  /** Semantic execution action (`"open"`, `"close"`, or `"roundtrip"`). */
  action?: "open" | "close" | "roundtrip";
  /** Optional localized action label shown in the exit/action column. */
  actionLabel?: string;
  /** Optional localized side label used in the detail header (e.g. `"买入"` / `"Buy"`). */
  sideLabel?: string;
  /** Optional status pill shown in the detail header (e.g. `"平今"` / `"Close Today"`). */
  statusLabel?: string;
  entryTimeMs: number;
  exitTimeMs?: number;
  /** Optional monotonic event sequence disambiguating sub-second / same-ms trades. */
  entryEventSeq?: number;
  exitEventSeq?: number;
  entryTimeLabel?: string;
  exitTimeLabel?: string;
  entryPrice: number;
  exitPrice?: number;
  quantity: number;
  commission?: number;
  /** Realized P&L in currency units; `null`/`undefined` renders `"--"` (e.g. open fills). */
  realizedPnl?: number | null;
  maeAmount?: number;
  mfeAmount?: number;
  maePct?: number;
  mfePct?: number;
  durationLabel?: string;
  extraFields?: readonly StrategyTesterTradeDetailField[];
}

export interface StrategyTesterDataSideStatsInput {
  tradeCount: number;
  winRate: number;
  netPnl: number;
  profitFactor: number;
  avgMae?: number;
  avgMfe?: number;
}

export interface StrategyTesterDataMonthlyReturnInput {
  year: number;
  month: number;
  returnPct: number;
}

export interface StrategyTesterDataModelInput {
  title: string;
  symbol: string;
  sourceChartId?: string;
  runLabel?: string;
  locale?: ChartxLocale;
  currencySymbol?: string;
  tablePriceDecimals?: number;
  detailPriceDecimals?: number;
  tablePnlDecimals?: number;
  detailPnlDecimals?: number;
  equityIdPrefix?: string;
  activeTabId?: StrategyTesterTabId;
  status?: StrategyTesterPanelStatus;
  statusLabel?: string;
  emptyLabel?: string;
  errorLabel?: string;
  summaryShell?: StrategyTesterSummaryShellModel;
  runMetrics?: readonly StrategyTesterRunMetric[];
  runOptions?: readonly StrategyTesterRunOption[];
  activeRunOptionId?: string;
  filterOptions?: readonly StrategyTesterFilterOption[];
  activeFilterId?: string;
  summaryMetrics: readonly StrategyTesterSummaryMetric[];
  equityPoints: readonly StrategyTesterDataEquityPointInput[];
  trades: readonly StrategyTesterDataTradeInput[];
  sideStats?: {
    all: StrategyTesterDataSideStatsInput;
    long: StrategyTesterDataSideStatsInput;
    short: StrategyTesterDataSideStatsInput;
  } | null;
  monthlyReturns?: readonly StrategyTesterDataMonthlyReturnInput[];
  excursionPoints?: readonly StrategyTesterExcursionPoint[];
  topDrawdowns?: readonly StrategyTesterDataDrawdownInput[];
  comparisonCurves?: readonly StrategyTesterComparisonCurve[];
  includeExcursionsTab?: boolean;
  formatTime?: (timestampMs: number) => string;
  formatQuantity?: (qty: number) => string;
  formatFee?: (commission: number) => string;
  locateLabel?: string;
  tabLabels?: {
    overview?: string;
    trades?: string;
    ratios?: string;
    excursions?: string;
  };
  tabs?: readonly StrategyTesterTabModel[];
}

function defaultFormatTesterTimestamp(timestampMs: number): string {
  const dt = new Date(timestampMs);
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  const hh = String(dt.getUTCHours()).padStart(2, "0");
  const mm = String(dt.getUTCMinutes()).padStart(2, "0");
  return `${m}-${d} ${hh}:${mm}`;
}

function formatSignedCurrency(value: number, currencySymbol: string, decimals = 0): string {
  const sign = value >= 0 ? "+" : "-";
  const abs = Math.abs(value);
  const body =
    decimals === 0
      ? Math.round(abs).toLocaleString()
      : abs.toFixed(decimals);
  return `${sign}${currencySymbol}${body}`;
}

export function buildStrategyTesterSideBreakdown(
  sideStats: {
    all: StrategyTesterDataSideStatsInput;
    long: StrategyTesterDataSideStatsInput;
    short: StrategyTesterDataSideStatsInput;
  },
  options: {
    locale?: ChartxLocale;
    currencySymbol?: string;
  } = {},
): StrategyTesterSideBreakdownRow[] {
  const isEn = options.locale === "en-US";
  const currency = options.currencySymbol ?? (isEn ? "$" : "¥");
  const rows: StrategyTesterSideBreakdownRow[] = [
    {
      id: "net-pnl",
      label: isEn ? "Net PnL" : "净盈亏",
      allValue: formatSignedCurrency(sideStats.all.netPnl, currency, 0),
      longValue: formatSignedCurrency(sideStats.long.netPnl, currency, 0),
      shortValue: formatSignedCurrency(sideStats.short.netPnl, currency, 0),
    },
    {
      id: "trades",
      label: isEn ? "Closed Trades" : "平仓笔数",
      allValue: String(sideStats.all.tradeCount),
      longValue: String(sideStats.long.tradeCount),
      shortValue: String(sideStats.short.tradeCount),
    },
    {
      id: "win-rate",
      label: isEn ? "Win Rate" : "胜率",
      allValue: `${(sideStats.all.winRate * 100).toFixed(1)}%`,
      longValue: `${(sideStats.long.winRate * 100).toFixed(1)}%`,
      shortValue: `${(sideStats.short.winRate * 100).toFixed(1)}%`,
    },
    {
      id: "profit-factor",
      label: isEn ? "Profit Factor" : "盈亏比 (PF)",
      allValue: sideStats.all.profitFactor.toFixed(2),
      longValue: sideStats.long.profitFactor.toFixed(2),
      shortValue: sideStats.short.profitFactor.toFixed(2),
    },
  ];
  if (
    sideStats.all.avgMae !== undefined ||
    sideStats.all.avgMfe !== undefined ||
    sideStats.long.avgMae !== undefined ||
    sideStats.short.avgMae !== undefined
  ) {
    const fmtEx = (s: StrategyTesterDataSideStatsInput) =>
      `${Math.round(s.avgMae ?? 0)} / +${Math.round(s.avgMfe ?? 0)}`;
    rows.push({
      id: "avg-mae-mfe",
      label: isEn ? "Avg MAE / MFE" : "均 MAE / MFE",
      allValue: fmtEx(sideStats.all),
      longValue: fmtEx(sideStats.long),
      shortValue: fmtEx(sideStats.short),
    });
  }
  return rows;
}

export function buildStrategyTesterMonthlyReturnRows(
  entries: readonly StrategyTesterDataMonthlyReturnInput[],
): StrategyTesterMonthlyReturnRow[] {
  if (entries.length === 0) return [];
  const byYear = new Map<number, Map<number, StrategyTesterDataMonthlyReturnInput>>();
  for (const item of entries) {
    let ym = byYear.get(item.year);
    if (!ym) {
      ym = new Map();
      byYear.set(item.year, ym);
    }
    ym.set(item.month, item);
  }
  const rows: StrategyTesterMonthlyReturnRow[] = [];
  for (const year of [...byYear.keys()].sort((a, b) => a - b)) {
    const mMap = byYear.get(year)!;
    let yearCompounded = 1;
    let hasAny = false;
    const months = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const entry = mMap.get(m);
      if (!entry) {
        return { month: m, returnPct: null, label: "--" };
      }
      hasAny = true;
      yearCompounded *= 1 + entry.returnPct / 100;
      const pct = Number(entry.returnPct.toFixed(2));
      return {
        month: m,
        returnPct: pct,
        label: `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`,
      };
    });
    const yearPct = hasAny ? Number(((yearCompounded - 1) * 100).toFixed(2)) : null;
    rows.push({
      year,
      months,
      yearReturnPct: yearPct,
      yearLabel: yearPct === null ? "--" : `${yearPct >= 0 ? "+" : ""}${yearPct.toFixed(1)}%`,
    });
  }
  return rows;
}

/**
 * Data-driven builder that constructs a full localized `StrategyTesterPanelModel`
 * (equity curve, trade table rows, trade detail cards with chart locate intents,
 * Long/Short breakdown, and compounded monthly return heatmap) directly from
 * numeric backtest arrays.
 */
export function buildStrategyTesterPanelModel(
  input: StrategyTesterDataModelInput,
): StrategyTesterPanelModel {
  const locale: ChartxLocale = input.locale ?? "zh-CN";
  const isEn = locale === "en-US";
  const currency = input.currencySymbol ?? (isEn ? "$" : "¥");
  const tablePriceDec = input.tablePriceDecimals ?? 1;
  const detailPriceDec = input.detailPriceDecimals ?? 2;
  const tablePnlDec = input.tablePnlDecimals ?? 0;
  const detailPnlDec = input.detailPnlDecimals ?? 0;
  const eqPrefix = input.equityIdPrefix ?? "eq";
  const formatTime = input.formatTime ?? defaultFormatTesterTimestamp;
  const formatQty =
    input.formatQuantity ??
    ((qty: number) => (isEn ? `${qty} lots` : `${qty}手`));
  const formatFee =
    input.formatFee ??
    ((comm: number) => (isEn ? `Fee ${comm.toFixed(1)}` : `费 ${comm.toFixed(1)}`));
  const locateLabel =
    input.locateLabel ??
    (isEn ? "Locate on chart" : "在主图定位 K 线");

  const tradeBySubSecondKey = new Map<string, string>();
  const tradeByTs = new Map<number, string>();
  for (const tr of input.trades) {
    if (tr.entryEventSeq !== undefined) {
      tradeBySubSecondKey.set(`${Math.trunc(tr.entryTimeMs)}#${Math.trunc(tr.entryEventSeq)}`, tr.id);
    }
    if (tr.exitTimeMs !== undefined && tr.exitEventSeq !== undefined) {
      tradeBySubSecondKey.set(`${Math.trunc(tr.exitTimeMs)}#${Math.trunc(tr.exitEventSeq)}`, tr.id);
    }
    tradeByTs.set(tr.entryTimeMs, tr.id);
    if (tr.exitTimeMs !== undefined) {
      tradeByTs.set(tr.exitTimeMs, tr.id);
    }
  }

  const equityCurve: StrategyTesterEquityPoint[] = input.equityPoints.map((pt, idx) => {
    const dd = typeof pt.drawdown === "number" && Number.isFinite(pt.drawdown) ? pt.drawdown : 0;
    const timeSec = Number.isFinite(pt.timestampMs) ? Math.floor(pt.timestampMs / 1_000) : undefined;
    const compositeMatch =
      pt.eventSeq !== undefined
        ? tradeBySubSecondKey.get(`${Math.trunc(pt.timestampMs)}#${Math.trunc(pt.eventSeq)}`)
        : undefined;
    return {
      id: pt.id ?? `${eqPrefix}-${idx}`,
      timeSec,
      timestampMs: Number.isFinite(pt.timestampMs) ? Math.trunc(pt.timestampMs) : undefined,
      eventSeq: pt.eventSeq,
      timeLabel: pt.timeLabel ?? formatTime(pt.timestampMs),
      equityLabel: `${currency}${Math.round(pt.equity).toLocaleString()}`,
      value: pt.equity,
      grossValue: pt.grossValue,
      benchmarkValue: pt.benchmarkValue,
      rollLabel: pt.rollLabel,
      drawdown: dd,
      drawdownLabel: `-${(Math.abs(dd) * 100).toFixed(2)}%`,
      tradeId: pt.tradeId ?? compositeMatch ?? tradeByTs.get(pt.timestampMs),
    };
  });

  const trades: StrategyTesterTradeRow[] = [];
  const tradeDetails: StrategyTesterTradeDetail[] = [];
  const derivedExcursions: StrategyTesterExcursionPoint[] = [];

  for (const tr of input.trades) {
    const symbol = tr.symbol ?? input.symbol;
    const entrySec = Math.floor(tr.entryTimeMs / 1_000);
    const exitSec = Math.floor((tr.exitTimeMs ?? tr.entryTimeMs) / 1_000);
    const entryLabel = tr.entryTimeLabel ?? formatTime(tr.entryTimeMs);
    const defaultActionLabel =
      tr.action === "open"
        ? isEn
          ? "Open"
          : "开仓"
        : tr.action === "close"
          ? isEn
            ? "Close"
            : "平仓"
          : tr.exitTimeMs !== undefined
            ? formatTime(tr.exitTimeMs)
            : "--";
    const exitLabel = tr.exitTimeLabel ?? tr.actionLabel ?? defaultActionLabel;
    const hasPnl = tr.realizedPnl !== undefined && tr.realizedPnl !== null;
    const pnlVal = hasPnl ? tr.realizedPnl! : 0;
    const tablePnlLabel = hasPnl
      ? `${pnlVal >= 0 ? "+" : ""}${pnlVal.toFixed(tablePnlDec)}`
      : "--";
    const detailPnlLabel = hasPnl
      ? `${pnlVal >= 0 ? "+" : ""}${currency}${pnlVal.toFixed(detailPnlDec)}`
      : "--";
    const qtyLabel = formatQty(tr.quantity);

    trades.push({
      id: tr.id,
      side: tr.side,
      symbolLabel: symbol,
      entryTimeLabel: entryLabel,
      exitTimeLabel: exitLabel,
      entryPriceLabel: tr.entryPrice > 0 ? tr.entryPrice.toFixed(tablePriceDec) : "--",
      exitPriceLabel:
        tr.exitPrice !== undefined && tr.exitPrice > 0
          ? tr.exitPrice.toFixed(tablePriceDec)
          : undefined,
      quantityLabel: qtyLabel,
      durationLabel: tr.durationLabel,
      pnlLabel: tablePnlLabel,
      maeLabel: tr.maeAmount !== undefined ? `${Math.round(tr.maeAmount)}` : undefined,
      mfeLabel: tr.mfeAmount !== undefined ? `+${Math.round(tr.mfeAmount)}` : undefined,
      statusLabel:
        tr.commission !== undefined ? formatFee(tr.commission) : tr.statusLabel,
    });

    const sideText =
      tr.sideLabel ??
      (tr.side === "long" ? (isEn ? "Buy" : "买入") : isEn ? "Sell" : "卖出");
    const fields: StrategyTesterTradeDetailField[] = [
      {
        id: "price",
        label: isEn ? "Price" : "成交价",
        valueLabel: tr.entryPrice > 0 ? tr.entryPrice.toFixed(detailPriceDec) : "--",
      },
      {
        id: "qty",
        label: isEn ? "Quantity" : "数量",
        valueLabel: qtyLabel,
      },
    ];
    if (tr.commission !== undefined) {
      fields.push({
        id: "comm",
        label: isEn ? "Commission" : "手续费",
        valueLabel: `${currency}${tr.commission.toFixed(2)}`,
      });
    }
    fields.push({
      id: "pnl",
      label: isEn ? "Realized P&L" : "平仓盈亏",
      valueLabel: detailPnlLabel,
    });
    if (tr.maeAmount !== undefined) {
      const pctSuffix = tr.maePct !== undefined ? ` (${tr.maePct.toFixed(2)}%)` : "";
      fields.push({
        id: "mae",
        label: isEn ? "MAE (Max Adverse)" : "MAE (最大浮亏)",
        valueLabel: `${formatSignedCurrency(tr.maeAmount, currency, 0)}${pctSuffix}`,
      });
    }
    if (tr.mfeAmount !== undefined) {
      const pctSuffix = tr.mfePct !== undefined ? ` (+${tr.mfePct.toFixed(2)}%)` : "";
      fields.push({
        id: "mfe",
        label: isEn ? "MFE (Max Favorable)" : "MFE (最大浮盈)",
        valueLabel: `${formatSignedCurrency(tr.mfeAmount, currency, 0)}${pctSuffix}`,
      });
    }
    if (tr.extraFields && tr.extraFields.length > 0) {
      fields.push(...tr.extraFields);
    }

    const exitMs = tr.exitTimeMs ?? tr.entryTimeMs;
    const locateIntent: TradeLocationIntent = {
      kind: "locate-trade",
      tradeId: tr.id,
      symbol,
      entryTime: entrySec,
      exitTime: exitSec,
      entryEventKey: {
        timestampMs: Math.trunc(tr.entryTimeMs),
        eventSeq: Math.trunc(tr.entryEventSeq ?? 0),
      },
      exitEventKey: {
        timestampMs: Math.trunc(exitMs),
        eventSeq: Math.trunc(tr.exitEventSeq ?? tr.entryEventSeq ?? 0),
      },
      entryPrice: tr.entryPrice,
      exitPrice: tr.exitPrice ?? tr.entryPrice,
      side: tr.side,
      quantity: tr.quantity,
      realizedPnl: pnlVal,
      sourceChartId: input.sourceChartId ?? `chart-${symbol}`,
    };

    tradeDetails.push({
      tradeId: tr.id,
      title: `${symbol} · ${sideText} ${qtyLabel}`,
      subtitle: entryLabel,
      statusLabel: tr.statusLabel ?? tr.actionLabel ?? defaultActionLabel,
      fields,
      locateIntent,
      locateLabel,
    });

    if (
      hasPnl &&
      tr.action !== "open" &&
      (tr.maeAmount !== undefined || tr.mfeAmount !== undefined)
    ) {
      derivedExcursions.push({
        tradeId: tr.id,
        side: tr.side,
        pnl: pnlVal,
        maeAmount: tr.maeAmount ?? 0,
        mfeAmount: tr.mfeAmount ?? 0,
        maePct: tr.maePct,
        mfePct: tr.mfePct,
        label: `${symbol} · ${entryLabel}`,
        locateIntent,
      });
    }
  }

  const excursionPoints: readonly StrategyTesterExcursionPoint[] =
    input.excursionPoints ?? derivedExcursions;

  const topDrawdowns: StrategyTesterDrawdownRow[] = (input.topDrawdowns ?? []).map((dd) => {
    const peakSec = Math.floor(dd.peakTimeMs / 1_000);
    const troughSec = Math.floor(dd.troughTimeMs / 1_000);
    const recSec =
      dd.recoveryTimeMs !== undefined && dd.recoveryTimeMs !== null
        ? Math.floor(dd.recoveryTimeMs / 1_000)
        : null;
    const recText =
      dd.recoveryBars !== undefined && dd.recoveryBars !== null
        ? isEn
          ? `${dd.peakToTroughBars}b ↓ / ${dd.recoveryBars}b ↑`
          : `${dd.peakToTroughBars}根↓ / ${dd.recoveryBars}根修复`
        : isEn
          ? `${dd.peakToTroughBars}b ↓ / unrecovered`
          : `${dd.peakToTroughBars}根↓ / 未修复`;
    return {
      id: `dd-${dd.rank}`,
      rank: dd.rank,
      depthPct: Math.abs(dd.maxDrawdownPct),
      depthLabel: `-${Math.abs(dd.maxDrawdownPct).toFixed(2)}%`,
      peakToTroughBars: dd.peakToTroughBars,
      recoveryBars: dd.recoveryBars ?? null,
      windowLabel: `${formatTime(dd.peakTimeMs)} → ${formatTime(dd.troughTimeMs)}`,
      durationLabel: recText,
      peakTimeSec: peakSec,
      troughTimeSec: troughSec,
      recoveryTimeSec: recSec,
      locateIntent: {
        kind: "locate-trade",
        tradeId: `dd-${dd.rank}`,
        symbol: input.symbol,
        entryTime: peakSec,
        exitTime: recSec ?? troughSec,
        entryPrice: dd.peakEquity ?? 0,
        exitPrice: dd.troughEquity ?? 0,
        side: "short",
        quantity: 0,
        realizedPnl:
          dd.peakEquity !== undefined && dd.troughEquity !== undefined
            ? dd.troughEquity - dd.peakEquity
            : 0,
        sourceChartId: input.sourceChartId ?? `chart-${input.symbol}`,
      },
    };
  });

  const sideBreakdown = input.sideStats
    ? buildStrategyTesterSideBreakdown(input.sideStats, {
        locale,
        currencySymbol: currency,
      })
    : [];
  const monthlyReturns = input.monthlyReturns
    ? buildStrategyTesterMonthlyReturnRows(input.monthlyReturns)
    : [];

  const wantExcursionsTab =
    input.includeExcursionsTab === true ||
    input.excursionPoints !== undefined ||
    topDrawdowns.length > 0;

  const tabs: readonly StrategyTesterTabModel[] =
    input.tabs ??
    [
      {
        id: "overview",
        label: input.tabLabels?.overview ?? (isEn ? "Overview" : "概览"),
        badgeLabel: `${equityCurve.length}`,
      },
      {
        id: "trades",
        label: input.tabLabels?.trades ?? (isEn ? "Trades" : "成交"),
        badgeLabel: `${trades.length}`,
      },
      ...(sideBreakdown.length > 0 || monthlyReturns.length > 0
        ? [
            {
              id: "ratios" as const,
              label: input.tabLabels?.ratios ?? (isEn ? "Breakdown" : "拆解/热力图"),
              badgeLabel: `${monthlyReturns.length || 1}Y`,
            },
          ]
        : []),
      ...(wantExcursionsTab && (excursionPoints.length > 0 || topDrawdowns.length > 0)
        ? [
            {
              id: "excursions" as const,
              label: input.tabLabels?.excursions ?? (isEn ? "Excursions" : "偏移/回撤"),
              badgeLabel: `${excursionPoints.length || topDrawdowns.length}`,
            },
          ]
        : []),
    ];

  return {
    title: input.title,
    runLabel: input.runLabel,
    summaryShell: input.summaryShell,
    runMetrics: input.runMetrics,
    runOptions: input.runOptions,
    activeRunOptionId: input.activeRunOptionId,
    filterOptions: input.filterOptions,
    activeFilterId: input.activeFilterId,
    summaryMetrics: input.summaryMetrics,
    tabs,
    trades,
    tradeDetails,
    equityCurve,
    sideBreakdown: sideBreakdown.length > 0 ? sideBreakdown : undefined,
    monthlyReturns: monthlyReturns.length > 0 ? monthlyReturns : undefined,
    excursionPoints: excursionPoints.length > 0 ? excursionPoints : undefined,
    topDrawdowns: topDrawdowns.length > 0 ? topDrawdowns : undefined,
    comparisonCurves:
      input.comparisonCurves && input.comparisonCurves.length > 0
        ? input.comparisonCurves
        : undefined,
    state: {
      status: input.status ?? "ready",
      activeTabId: input.activeTabId ?? "overview",
      statusLabel:
        input.statusLabel ??
        (isEn ? `${trades.length} trades` : `${trades.length} 笔成交`),
      emptyLabel: input.emptyLabel,
      errorLabel: input.errorLabel,
    },
  };
}
