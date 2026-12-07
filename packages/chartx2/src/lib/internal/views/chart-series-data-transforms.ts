import {
  applyMainSeriesBuilder,
  markTailUpdatedData,
  type OhlcDataPoint,
} from "../model";
import { assert } from "../helpers";

type LineDataPoint = {
  time: number;
  value: number;
};

type HistogramLikeDataPoint = {
  time: number;
  value: number;
  color?: string;
  up?: boolean;
};

type MainSeriesBuilderSource = Parameters<typeof applyMainSeriesBuilder>[2] & {
  builder: Parameters<typeof applyMainSeriesBuilder>[0];
  precomputedData?: boolean;
};

export type HistogramVisual = {
  color?: string;
  isUp: boolean;
};

export function normalizeLineData(
  data: readonly (LineDataPoint | OhlcDataPoint<number>)[],
): readonly OhlcDataPoint<number>[] {
  return data.map(normalizeLineBar);
}

export function normalizeLineBar(
  bar: LineDataPoint | OhlcDataPoint<number>,
): OhlcDataPoint<number> {
  if ("open" in bar && "high" in bar && "low" in bar && "close" in bar) {
    return bar;
  }
  return {
    time: bar.time,
    open: bar.value,
    high: bar.value,
    low: bar.value,
    close: bar.value,
  };
}

export function normalizeHistogramData(
  data: readonly HistogramLikeDataPoint[],
): readonly OhlcDataPoint<number>[] {
  return data.map(normalizeHistogramBar);
}

export function normalizeHistogramBar(
  bar: HistogramLikeDataPoint,
): OhlcDataPoint<number> {
  return {
    time: bar.time,
    open: 0,
    high: Math.max(0, bar.value),
    low: Math.min(0, bar.value),
    close: bar.value,
  };
}

export function updateCanonicalData(
  data: readonly OhlcDataPoint<number>[],
  bar: OhlcDataPoint<number>,
): readonly OhlcDataPoint<number>[] {
  if (data.length === 0) {
    return [bar];
  }
  const last = data[data.length - 1]!;
  if (bar.time === last.time) {
    const next = data.slice();
    next[next.length - 1] = bar;
    markTailUpdatedData(next, data);
    return next;
  }
  assert(last.time < bar.time, "series update must append a new bar or replace the latest bar");
  const next = data.slice();
  next.push(bar);
  markTailUpdatedData(next, data);
  return next;
}

export function applyMainSeriesBuilderData(
  data: readonly OhlcDataPoint<number>[],
  source: MainSeriesBuilderSource,
): readonly OhlcDataPoint<number>[] {
  if (source.precomputedData) {
    return data;
  }
  return applyMainSeriesBuilder(source.builder, data, {
    lineBreakOptions: source.lineBreakOptions,
    renkoOptions: source.renkoOptions,
    rangeOptions: source.rangeOptions,
    pointFigureOptions: source.pointFigureOptions,
    kagiOptions: source.kagiOptions,
  });
}

export function buildHistogramVisuals(
  data: readonly HistogramLikeDataPoint[],
): Map<number, HistogramVisual> {
  const visuals = new Map<number, HistogramVisual>();

  for (let index = 0; index < data.length; index += 1) {
    const item = data[index];
    const previous = index === 0 ? null : data[index - 1];
    visuals.set(item.time, {
      color: item.color,
      isUp: item.up ?? (previous === null ? true : item.value >= previous.value),
    });
  }

  return visuals;
}
