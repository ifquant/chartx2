/** Host-neutral visual contract shared by chart DOM and canvas renderers. */
export type ChartxThemeRevision = string | number;
export type ChartxThemeMode = "dark" | "light";
export type ChartxMarketPolarity = "cn" | "intl";
export type ChartxThemeInput = ChartxThemeMode | ChartxVisualTheme;

export type ChartxVisualTheme = Readonly<{
  revision: ChartxThemeRevision;
  colors: Readonly<{
    surface: string; paneSurface: string; elevatedSurface: string; border: string;
    text: string; mutedText: string; grid: string; axisText: string;
    axisLabelBackground: string; axisLabelBorder: string; axisActiveBackground: string;
    axisActiveText: string; crosshair: string; focus: string; selection: string;
    paneLegendBackground: string; paneLegendBorder: string; paneLegendText: string;
    magnetTagBackground: string; magnetTagBorder: string; magnetTagText: string;
    defaultMarker: string;
    positive: string; negative: string; bid: string; ask: string;
    primarySeries: string; secondarySeries: string; warning: string; error: string; info: string;
  }>;
  typography: Readonly<{ uiFont: string; numericFont: string; fontSize: string }>;
  metrics: Readonly<{ controlHeight: string; rowHeight: string; radius: string }>;
}>;

export type ChartxLocale = "zh-CN" | "en-US";

export type ChartxMessages = Readonly<{
  noChartData: string;
  noOrdersOrTrades: string;
  noRowSelected: string;
  detail: string;
  last: string;
  time: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  volumeShort: string;
  price: string;
  averagePrice: string;
  priceShort: string;
  averagePriceShort: string;
  scaleAutoTitle: string;
  scaleLogTitle: string;
  scalePercentTitle: string;
  scaleInvertLabel: string;
  resetChartView: string;
  copyPrice: string;
  addHorizontalLineAt: string;
  addPriceAlertAt: string;
  quickOrderAt: string;
  sessionBreaksLabel: string;
  countdownLabel: string;
  drawingLock: string;
  drawingUnlock: string;
  drawingHide: string;
  drawingShow: string;
  drawingClone: string;
  drawingDelete: string;
  drawingSolid: string;
  drawingDashed: string;
  drawingDotted: string;
  drawingTextPlaceholder: string;
  paneMoveUp: string;
  paneMoveDown: string;
  paneCollapse: string;
  paneExpand: string;
  paneMaximize: string;
  paneRestore: string;
  paneRemove: string;
  paneSettings: string;
}>;

export const DEFAULT_CHARTX_MESSAGES: ChartxMessages = Object.freeze({
  noChartData: "No chart data",
  noOrdersOrTrades: "No orders or trades",
  noRowSelected: "No row selected",
  detail: "Detail",
  last: "Last",
  time: "时间",
  open: "开",
  high: "高",
  low: "低",
  close: "收",
  volume: "成交量",
  volumeShort: "量",
  price: "现价",
  averagePrice: "均价",
  priceShort: "现",
  averagePriceShort: "均",
  scaleAutoTitle: "自动缩放 (双击价格轴恢复)",
  scaleLogTitle: "对数坐标 (Alt+L)",
  scalePercentTitle: "百分比坐标 (Alt+P)",
  scaleInvertLabel: "反转坐标轴",
  resetChartView: "重置图表视图",
  copyPrice: "复制价格",
  addHorizontalLineAt: "添加水平线",
  addPriceAlertAt: "添加价格预警",
  quickOrderAt: "快捷委托下单",
  sessionBreaksLabel: "交易日分隔线",
  countdownLabel: "K 线收盘倒计时",
  drawingLock: "锁定画线",
  drawingUnlock: "解锁画线",
  drawingHide: "隐藏画线",
  drawingShow: "显示画线",
  drawingClone: "克隆画线",
  drawingDelete: "删除画线",
  drawingSolid: "实线",
  drawingDashed: "虚线",
  drawingDotted: "点线",
  drawingTextPlaceholder: "输入标注文字",
  paneMoveUp: "上移副图",
  paneMoveDown: "下移副图",
  paneCollapse: "折叠副图",
  paneExpand: "展开副图",
  paneMaximize: "最大化窗格",
  paneRestore: "还原窗格",
  paneRemove: "移除副图",
  paneSettings: "指标参数设置",
});

export const CHARTX_MESSAGES_BY_LOCALE: Readonly<Record<ChartxLocale, ChartxMessages>> = Object.freeze({
  "zh-CN": Object.freeze({
    noChartData: "暂无图表数据",
    noOrdersOrTrades: "暂无委托或成交",
    noRowSelected: "未选中任何行",
    detail: "详情",
    last: "最新",
    time: "时间",
    open: "开",
    high: "高",
    low: "低",
    close: "收",
    volume: "成交量",
    volumeShort: "量",
    price: "现价",
    averagePrice: "均价",
    priceShort: "现",
    averagePriceShort: "均",
    scaleAutoTitle: "自动缩放 (双击价格轴恢复)",
    scaleLogTitle: "对数坐标 (Alt+L)",
    scalePercentTitle: "百分比坐标 (Alt+P)",
    scaleInvertLabel: "反转坐标轴",
    resetChartView: "重置图表视图",
    copyPrice: "复制价格",
    addHorizontalLineAt: "添加水平线",
    addPriceAlertAt: "添加价格预警",
    quickOrderAt: "快捷委托下单",
    sessionBreaksLabel: "交易日分隔线",
    countdownLabel: "K 线收盘倒计时",
    drawingLock: "锁定画线",
    drawingUnlock: "解锁画线",
    drawingHide: "隐藏画线",
    drawingShow: "显示画线",
    drawingClone: "克隆画线",
    drawingDelete: "删除画线",
    drawingSolid: "实线",
    drawingDashed: "虚线",
    drawingDotted: "点线",
    drawingTextPlaceholder: "输入标注文字",
    paneMoveUp: "上移副图",
    paneMoveDown: "下移副图",
    paneCollapse: "折叠副图",
    paneExpand: "展开副图",
    paneMaximize: "最大化窗格",
    paneRestore: "还原窗格",
    paneRemove: "移除副图",
    paneSettings: "指标参数设置",
  }),
  "en-US": Object.freeze({
    noChartData: "No chart data",
    noOrdersOrTrades: "No orders or trades",
    noRowSelected: "No row selected",
    detail: "Detail",
    last: "Last",
    time: "Time",
    open: "O",
    high: "H",
    low: "L",
    close: "C",
    volume: "Volume",
    volumeShort: "Vol",
    price: "Price",
    averagePrice: "Avg",
    priceShort: "P",
    averagePriceShort: "Avg",
    scaleAutoTitle: "Auto scale (double-click axis to reset)",
    scaleLogTitle: "Logarithmic scale (Alt+L)",
    scalePercentTitle: "Percentage scale (Alt+P)",
    scaleInvertLabel: "Invert scale",
    resetChartView: "Reset chart view",
    copyPrice: "Copy price",
    addHorizontalLineAt: "Add horizontal line",
    addPriceAlertAt: "Add price alert",
    quickOrderAt: "Quick order",
    sessionBreaksLabel: "Session breaks",
    countdownLabel: "Countdown to bar close",
    drawingLock: "Lock drawing",
    drawingUnlock: "Unlock drawing",
    drawingHide: "Hide drawing",
    drawingShow: "Show drawing",
    drawingClone: "Clone drawing",
    drawingDelete: "Delete drawing",
    drawingSolid: "Solid",
    drawingDashed: "Dashed",
    drawingDotted: "Dotted",
    drawingTextPlaceholder: "Annotation text",
    paneMoveUp: "Move pane up",
    paneMoveDown: "Move pane down",
    paneCollapse: "Collapse pane",
    paneExpand: "Expand pane",
    paneMaximize: "Maximize pane",
    paneRestore: "Restore pane",
    paneRemove: "Remove pane",
    paneSettings: "Indicator settings",
  }),
});

export const DEFAULT_CHARTX_VISUAL_THEME: ChartxVisualTheme = Object.freeze({
  revision: 0,
  colors: Object.freeze({
    surface: "#fffdf7", paneSurface: "#fffaf0", elevatedSurface: "#ffffff",
    border: "rgba(16, 16, 16, 0.18)", text: "#101010", mutedText: "rgba(16, 16, 16, 0.72)",
    grid: "rgba(16, 16, 16, 0.08)", axisText: "rgba(16, 16, 16, 0.72)",
    axisLabelBackground: "rgba(255, 253, 247, 0.96)", axisLabelBorder: "rgba(16, 16, 16, 0.14)",
    axisActiveBackground: "#101010", axisActiveText: "#fffdf7", crosshair: "rgba(16, 16, 16, 0.5)",
    paneLegendBackground: "rgba(255, 253, 247, 0.92)", paneLegendBorder: "rgba(16, 16, 16, 0.12)",
    paneLegendText: "rgba(16, 16, 16, 0.78)", magnetTagBackground: "#3f6fd8",
    magnetTagBorder: "#3f6fd8", magnetTagText: "#fffdf7", defaultMarker: "#2563eb",
    focus: "#3f6fd8", selection: "rgba(63, 111, 216, 0.22)", positive: "#0c8f62",
    negative: "#c7543e", bid: "#2563eb", ask: "#d97706", primarySeries: "#3f6fd8",
    secondarySeries: "#d97706", warning: "#d97706", error: "#c7543e", info: "#3f6fd8",
  }),
  typography: Object.freeze({
    uiFont: "Inter, ui-sans-serif, system-ui, sans-serif",
    numericFont: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontSize: "12px",
  }),
  metrics: Object.freeze({ controlHeight: "28px", rowHeight: "26px", radius: "4px" }),
});

/** High-density dark trading terminal theme preset (red-up / green-down ready). */
export const DARK_TERMINAL_CHARTX_VISUAL_THEME: ChartxVisualTheme = Object.freeze({
  revision: "dark-terminal-v1",
  colors: Object.freeze({
    surface: "#0b0e14",
    paneSurface: "#131722",
    elevatedSurface: "#1c212e",
    border: "#222631",
    text: "#e6eaf2",
    mutedText: "#7f8799",
    grid: "rgba(127, 135, 153, 0.12)",
    axisText: "#7f8799",
    axisLabelBackground: "#1c212e",
    axisLabelBorder: "#2b3245",
    axisActiveBackground: "#2962ff",
    axisActiveText: "#ffffff",
    crosshair: "rgba(230, 234, 242, 0.45)",
    paneLegendBackground: "rgba(19, 23, 34, 0.88)",
    paneLegendBorder: "#222631",
    paneLegendText: "#cbd5e1",
    magnetTagBackground: "#2962ff",
    magnetTagBorder: "#2962ff",
    magnetTagText: "#ffffff",
    defaultMarker: "#2962ff",
    focus: "#2962ff",
    selection: "rgba(41, 98, 255, 0.22)",
    positive: "#f23645",
    negative: "#089981",
    bid: "#f23645",
    ask: "#089981",
    primarySeries: "#38bdf8",
    secondarySeries: "#f59e0b",
    warning: "#f59e0b",
    error: "#ef4444",
    info: "#38bdf8",
  }),
  typography: Object.freeze({
    uiFont: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Segoe UI', sans-serif",
    numericFont: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    fontSize: "12px",
  }),
  metrics: Object.freeze({ controlHeight: "26px", rowHeight: "24px", radius: "3px" }),
});

/** Crisp light trading-floor theme preset (CN red-up / green-down default; switchable via marketPolarity). */
export const LIGHT_TERMINAL_CHARTX_VISUAL_THEME: ChartxVisualTheme = Object.freeze({
  revision: "light-terminal-v1",
  colors: Object.freeze({
    surface: "#ffffff",
    paneSurface: "#f8fafc",
    elevatedSurface: "#ffffff",
    border: "#e2e8f0",
    text: "#0f172a",
    mutedText: "#64748b",
    grid: "#e2e8f0",
    axisText: "#334155",
    axisLabelBackground: "rgba(255, 255, 255, 0.94)",
    axisLabelBorder: "#cbd5e1",
    axisActiveBackground: "#0f172a",
    axisActiveText: "#ffffff",
    crosshair: "rgba(15, 23, 42, 0.42)",
    paneLegendBackground: "rgba(255, 255, 255, 0.78)",
    paneLegendBorder: "rgba(226, 232, 240, 0.7)",
    paneLegendText: "#1e293b",
    magnetTagBackground: "#2563eb",
    magnetTagBorder: "#2563eb",
    magnetTagText: "#ffffff",
    defaultMarker: "#2563eb",
    focus: "#2563eb",
    selection: "rgba(37, 99, 235, 0.14)",
    positive: "#dc2626",
    negative: "#16a34a",
    bid: "#dc2626",
    ask: "#16a34a",
    primarySeries: "#2563eb",
    secondarySeries: "#d97706",
    warning: "#d97706",
    error: "#dc2626",
    info: "#2563eb",
  }),
  typography: Object.freeze({
    uiFont: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Segoe UI', sans-serif",
    numericFont: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    fontSize: "12px",
  }),
  metrics: Object.freeze({ controlHeight: "26px", rowHeight: "24px", radius: "3px" }),
});

/** Detects whether a CSS hex or rgb(a) surface color has light luminance. */
export function isChartxLightSurface(surfaceColor: string): boolean {
  const trimmed = surfaceColor.trim();
  let r: number;
  let g: number;
  let b: number;
  if (trimmed.startsWith("#")) {
    const hex = trimmed.length === 4
      ? `${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`
      : trimmed.slice(1, 7);
    if (hex.length !== 6) return false;
    r = Number.parseInt(hex.slice(0, 2), 16);
    g = Number.parseInt(hex.slice(2, 4), 16);
    b = Number.parseInt(hex.slice(4, 6), 16);
  } else {
    const match = trimmed.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/i);
    if (!match) return false;
    r = Number(match[1]);
    g = Number(match[2]);
    b = Number(match[3]);
  }
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance >= 0.6;
}

const DARK_POLARITY_COLORS = Object.freeze({
  cn: Object.freeze({ positive: "#f23645", negative: "#089981", bid: "#f23645", ask: "#089981" }),
  intl: Object.freeze({ positive: "#089981", negative: "#f23645", bid: "#089981", ask: "#f23645" }),
});

const LIGHT_POLARITY_COLORS = Object.freeze({
  cn: Object.freeze({ positive: "#dc2626", negative: "#16a34a", bid: "#dc2626", ask: "#16a34a" }),
  intl: Object.freeze({ positive: "#089981", negative: "#f23645", bid: "#089981", ask: "#f23645" }),
});

/** Returns a frozen theme with CN (red-up/green-down) or Intl (green-up/red-down) market polarity applied. */
export function applyChartxMarketPolarity(
  theme: ChartxVisualTheme,
  marketPolarity: ChartxMarketPolarity,
): ChartxVisualTheme {
  const isLight = isChartxLightSurface(theme.colors.surface);
  const palette = isLight ? LIGHT_POLARITY_COLORS[marketPolarity] : DARK_POLARITY_COLORS[marketPolarity];
  const revision = `${String(theme.revision)}:${marketPolarity}`;
  return Object.freeze({
    ...theme,
    revision,
    colors: Object.freeze({
      ...theme.colors,
      positive: palette.positive,
      negative: palette.negative,
      bid: palette.bid,
      ask: palette.ask,
    }),
  });
}

/**
 * Resolves a public theme input (`"dark" | "light"` preset name or explicit `ChartxVisualTheme`)
 * combined with an optional `marketPolarity` (`"cn" | "intl"`).
 * When `theme` is an explicit `ChartxVisualTheme` object and `marketPolarity` is omitted, the
 * custom theme is returned untouched for 100% backward compatibility.
 */
export function resolveChartxVisualTheme(
  theme?: ChartxThemeInput,
  marketPolarity?: ChartxMarketPolarity,
): ChartxVisualTheme | undefined {
  if (theme === undefined) {
    return undefined;
  }
  if (theme === "dark" || theme === "light") {
    const base = theme === "light" ? LIGHT_TERMINAL_CHARTX_VISUAL_THEME : DARK_TERMINAL_CHARTX_VISUAL_THEME;
    return applyChartxMarketPolarity(base, marketPolarity ?? "cn");
  }
  if (marketPolarity === undefined) {
    return theme;
  }
  return applyChartxMarketPolarity(theme, marketPolarity);
}

export const CHARTX_VISUAL_CSS_VARIABLES = Object.freeze({
  surface: "--chartx-surface-canvas", paneSurface: "--chartx-surface-pane",
  elevatedSurface: "--chartx-surface-elevated", border: "--chartx-border",
  text: "--chartx-text-primary", mutedText: "--chartx-text-muted", grid: "--chartx-grid-major",
  axisText: "--chartx-axis-text", axisLabelBackground: "--chartx-axis-label-background",
  axisLabelBorder: "--chartx-axis-label-border", axisActiveBackground: "--chartx-axis-active-background",
  axisActiveText: "--chartx-axis-active-text", crosshair: "--chartx-crosshair", focus: "--chartx-focus",
  paneLegendBackground: "--chartx-pane-legend-background", paneLegendBorder: "--chartx-pane-legend-border",
  paneLegendText: "--chartx-pane-legend-text", magnetTagBackground: "--chartx-magnet-tag-background",
  magnetTagBorder: "--chartx-magnet-tag-border", magnetTagText: "--chartx-magnet-tag-text",
  defaultMarker: "--chartx-marker-default",
  selection: "--chartx-selection", positive: "--chartx-market-positive", negative: "--chartx-market-negative",
  bid: "--chartx-market-bid", ask: "--chartx-market-ask", primarySeries: "--chartx-series-primary",
  secondarySeries: "--chartx-series-secondary", warning: "--chartx-state-warning",
  error: "--chartx-state-error", info: "--chartx-state-info", uiFont: "--chartx-font-ui",
  numericFont: "--chartx-font-numeric", fontSize: "--chartx-font-size", controlHeight: "--chartx-control-height",
  rowHeight: "--chartx-row-height", radius: "--chartx-radius",
});

type StyleReader = Pick<CSSStyleDeclaration, "getPropertyValue">;
function read(style: StyleReader, name: string, fallback: string): string {
  const value = style.getPropertyValue(name).trim();
  return value === "" ? fallback : value;
}

/** Resolve at mount/revision boundaries only; frame and tick paths consume the cached object. */
export function resolveChartxVisualThemeFromStyle(style: StyleReader, revision: ChartxThemeRevision): ChartxVisualTheme {
  const base = DEFAULT_CHARTX_VISUAL_THEME;
  const v = CHARTX_VISUAL_CSS_VARIABLES;
  const colors = Object.fromEntries(
    (Object.keys(base.colors) as Array<keyof ChartxVisualTheme["colors"]>).map((key) => [key, read(style, v[key], base.colors[key])]),
  ) as unknown as ChartxVisualTheme["colors"];
  return Object.freeze({ revision, colors: Object.freeze(colors), typography: Object.freeze({
    uiFont: read(style, v.uiFont, base.typography.uiFont), numericFont: read(style, v.numericFont, base.typography.numericFont),
    fontSize: read(style, v.fontSize, base.typography.fontSize),
  }), metrics: Object.freeze({
    controlHeight: read(style, v.controlHeight, base.metrics.controlHeight), rowHeight: read(style, v.rowHeight, base.metrics.rowHeight),
    radius: read(style, v.radius, base.metrics.radius),
  }) });
}

export function resolveChartxVisualThemeFromElement(element: Element, revision: ChartxThemeRevision): ChartxVisualTheme {
  return resolveChartxVisualThemeFromStyle(getComputedStyle(element), revision);
}

/** Convert an explicit public theme into the same CSS roles consumed by chart DOM. */
export function chartxVisualThemeCssVariables(theme: ChartxVisualTheme): Readonly<Record<string, string>> {
  const variables: Record<string, string> = {};
  for (const key of Object.keys(theme.colors) as Array<keyof ChartxVisualTheme["colors"]>) {
    variables[CHARTX_VISUAL_CSS_VARIABLES[key]] = theme.colors[key];
  }
  for (const key of Object.keys(theme.typography) as Array<keyof ChartxVisualTheme["typography"]>) {
    variables[CHARTX_VISUAL_CSS_VARIABLES[key]] = theme.typography[key];
  }
  for (const key of Object.keys(theme.metrics) as Array<keyof ChartxVisualTheme["metrics"]>) {
    variables[CHARTX_VISUAL_CSS_VARIABLES[key]] = theme.metrics[key];
  }
  return Object.freeze(variables);
}

export function serializeChartxVisualThemeStyle(theme: ChartxVisualTheme): string {
  return Object.entries(chartxVisualThemeCssVariables(theme)).map(([name, value]) => `${name}: ${value}`).join("; ");
}

export function mergeChartxMessages(messages?: Partial<ChartxMessages>): ChartxMessages {
  return Object.freeze({ ...DEFAULT_CHARTX_MESSAGES, ...messages });
}

export function resolveChartxMessages(
  locale?: ChartxLocale,
  overrides?: Partial<ChartxMessages>,
): ChartxMessages {
  const base = locale ? CHARTX_MESSAGES_BY_LOCALE[locale] : DEFAULT_CHARTX_MESSAGES;
  return Object.freeze({ ...base, ...overrides });
}

export type ChartxVisualProvider = Readonly<{ theme: ChartxVisualTheme; messages: ChartxMessages; locale?: ChartxLocale }>;
export function createChartxVisualProvider(input: {
  theme?: ChartxVisualTheme;
  messages?: Partial<ChartxMessages>;
  locale?: ChartxLocale;
} = {}): ChartxVisualProvider {
  return Object.freeze({
    theme: input.theme ?? DEFAULT_CHARTX_VISUAL_THEME,
    messages: resolveChartxMessages(input.locale, input.messages),
    ...(input.locale ? { locale: input.locale } : {}),
  });
}
