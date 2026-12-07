import { createMainSeriesSourceState } from "./chart-main-series-source";
import type {
  PhaseOneBarSeriesOptions,
  PhaseOneCandlestickData,
  PhaseOneCandlestickSeriesOptions,
  PhaseOneAreaSeriesOptions,
  PhaseOneBaselineSeriesOptions,
  PhaseOneHistogramSeriesOptions,
  PhaseOneLineSeriesOptions,
  PhaseOneSeriesMarkerPosition,
  PhaseOneSeriesMarkerShape,
  PhaseOneVolumeSeriesOptions,
} from "./chart-api-types";
import type {
  PhaseOneMainChartType,
  PhaseOneMainStyleSchemaId,
  PriceScale,
} from "../model";

type HistogramVisual = {
  color?: string;
  isUp: boolean;
};

type PriceLineState = {
  id: string;
  price: number;
  color: string;
  lineWidth: number;
  title: string;
};

type SeriesMarkerState = {
  markerId: string;
  time: number;
  position: PhaseOneSeriesMarkerPosition;
  shape: PhaseOneSeriesMarkerShape;
  color: string;
  text: string;
  usesDefaultColor?: boolean;
};

type ChartSeriesKind = "candlestick" | "line" | "area" | "baseline" | "bar" | "histogram" | "volume";

type DefaultCandlestickOptions = Omit<
  Required<PhaseOneCandlestickSeriesOptions>,
  "rangeSize" | "rangeSizeMode" | "precomputedData"
> &
  Pick<PhaseOneCandlestickSeriesOptions, "rangeSize" | "rangeSizeMode" | "precomputedData">;

type DefaultLineOptions = Omit<
  Required<PhaseOneLineSeriesOptions>,
  "plotStyle" | "lineStyle" | "precomputedData"
> &
  Pick<PhaseOneLineSeriesOptions, "plotStyle" | "lineStyle" | "precomputedData">;

type MainSeriesSourceState = {
  options:
    | DefaultCandlestickOptions
    | Required<PhaseOneBarSeriesOptions>
    | DefaultLineOptions
    | Required<PhaseOneAreaSeriesOptions>
    | Required<PhaseOneBaselineSeriesOptions>
    | Required<PhaseOneHistogramSeriesOptions>;
};

type BuilderOptionDefaults = {
  candlestickOptions: DefaultCandlestickOptions;
  barOptions: Required<PhaseOneBarSeriesOptions>;
  lineOptions: DefaultLineOptions;
  areaOptions: Required<PhaseOneAreaSeriesOptions>;
  baselineOptions: Required<PhaseOneBaselineSeriesOptions>;
  histogramOptions: Required<PhaseOneHistogramSeriesOptions>;
  volumeOptions: Required<PhaseOneVolumeSeriesOptions>;
};

export function createSeriesLabel(
  kind: string,
  id: string,
  deps: {
    formatSeriesKindLabel(kind: string): string;
  },
): string {
  const ordinal = id.startsWith("series-") ? id.slice("series-".length) : id;
  return `${deps.formatSeriesKindLabel(kind)} ${ordinal}`;
}

export function createSeriesMeta(
  kind: string,
  ordinal: number,
  deps: {
    formatSeriesKindLabel(kind: string): string;
  },
): { id: string; label: string } {
  const id = `series-${ordinal}`;
  return {
    id,
    label: createSeriesLabel(kind, id, deps),
  };
}

export function createSeriesOptions(
  kind: ChartSeriesKind,
  defaults: BuilderOptionDefaults,
):
  | DefaultCandlestickOptions
  | Required<PhaseOneBarSeriesOptions>
  | DefaultLineOptions
  | Required<PhaseOneAreaSeriesOptions>
  | Required<PhaseOneBaselineSeriesOptions>
  | Required<PhaseOneHistogramSeriesOptions>
  | Required<typeof defaults.volumeOptions> {
  switch (kind) {
    case "candlestick":
      return { ...defaults.candlestickOptions };
    case "bar":
      return { ...defaults.barOptions };
    case "line":
      return { ...defaults.lineOptions };
    case "area":
      return { ...defaults.areaOptions };
    case "baseline":
      return { ...defaults.baselineOptions };
    case "histogram":
      return { ...defaults.histogramOptions };
    case "volume":
      return { ...defaults.volumeOptions };
  }
}

export function createMainSeriesOptions(
  styleSchemaId: PhaseOneMainStyleSchemaId,
  defaults: Omit<BuilderOptionDefaults, "volumeOptions">,
  deps: {
    optionSurface(styleSchemaId: PhaseOneMainStyleSchemaId): "candlestick" | "bar" | "line" | "area" | "baseline" | "histogram";
  },
):
  | DefaultCandlestickOptions
  | Required<PhaseOneBarSeriesOptions>
  | DefaultLineOptions
  | Required<PhaseOneAreaSeriesOptions>
  | Required<PhaseOneBaselineSeriesOptions>
  | Required<PhaseOneHistogramSeriesOptions> {
  switch (deps.optionSurface(styleSchemaId)) {
    case "candlestick":
      return { ...defaults.candlestickOptions };
    case "bar":
      return { ...defaults.barOptions };
    case "line":
      return { ...defaults.lineOptions };
    case "area":
      return { ...defaults.areaOptions };
    case "baseline":
      return { ...defaults.baselineOptions };
    case "histogram":
      return { ...defaults.histogramOptions };
  }
}

export function createMainSourceState<Api>(
  params: {
    paneId: string;
    chartType: PhaseOneMainChartType;
    kind: ChartSeriesKind;
    meta: { id: string; label: string };
    priceScale: PriceScale;
    priceScaleId: string;
  } & {
    api: Api;
  },
  defaults: {
    candlestickOptions: DefaultCandlestickOptions;
    lineOptions: DefaultLineOptions;
  },
  deps: {
    createMainSeriesOptions(styleSchemaId: PhaseOneMainStyleSchemaId): MainSeriesSourceState["options"];
  },
): ReturnType<
  typeof createMainSeriesSourceState<
    PhaseOneCandlestickData,
    Api,
    ChartSeriesKind,
    MainSeriesSourceState["options"],
    HistogramVisual,
    PriceLineState,
    SeriesMarkerState
  >
> {
  return createMainSeriesSourceState<
    PhaseOneCandlestickData,
    Api,
    ChartSeriesKind,
    MainSeriesSourceState["options"],
    HistogramVisual,
    PriceLineState,
    SeriesMarkerState
  >({
    paneId: params.paneId,
    chartType: params.chartType,
    kind: params.kind,
    api: params.api,
    meta: params.meta,
    priceScale: params.priceScale,
    priceScaleId: params.priceScaleId,
    defaults: {
      lineBreakOptions: {
        lineCount: defaults.candlestickOptions.lineBreakCount,
      },
      renkoOptions: {
        boxSize: defaults.candlestickOptions.renkoBoxSize,
        boxSizeMode: defaults.candlestickOptions.renkoBoxSizeMode,
      },
      rangeOptions: {
        rangeSize: defaults.candlestickOptions.rangeSize ?? null,
        rangeSizeMode: defaults.candlestickOptions.rangeSizeMode ?? "auto",
      },
      pointFigureOptions: {
        boxSize: defaults.candlestickOptions.pointFigureBoxSize,
        boxSizeMode: defaults.candlestickOptions.pointFigureBoxSizeMode,
        boxSizeScale: defaults.candlestickOptions.pointFigureBoxSizeScale,
        reversalBoxes: defaults.candlestickOptions.pointFigureReversalBoxes,
        atrLength: defaults.candlestickOptions.pointFigureAtrLength,
        percentageValue: defaults.candlestickOptions.pointFigurePercentageValue,
      },
      kagiOptions: {
        reversalMode: defaults.lineOptions.kagiReversalMode,
        reversalSize: defaults.lineOptions.kagiReversalSize,
        reversalScale: defaults.lineOptions.kagiReversalScale,
        atrLength: defaults.lineOptions.kagiAtrLength,
        percentageValue: defaults.lineOptions.kagiPercentageValue,
      },
    },
    createOptions: (styleSchemaId) => deps.createMainSeriesOptions(styleSchemaId),
  });
}
