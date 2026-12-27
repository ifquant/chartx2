import { PriceRangeImpl, PriceScale } from "../model";
import { sliceRowsByIndexRange } from "./chart-render-state";

type VisibleIndexRange = {
  from: number;
  to: number;
};

type RowWithIndex = {
  index: number;
  value?: readonly number[];
};

type RowSet = readonly RowWithIndex[];

type RangeSource = {
  id: string;
  store: {
    priceRange(start: number, end: number): PriceRangeImpl | null;
  };
};

type CompareStudySource = RangeSource & {
  studyKind: string | null;
  compareOptions?: {
    affectMainScale?: boolean;
  } | null;
};

export function applyPrimaryPaneScale(
  params: {
    mainSource: RangeSource | null;
    primaryStudies: readonly CompareStudySource[];
    primaryRowSets: ReadonlyMap<string, RowSet>;
    primaryScaleSeriesOnly: boolean;
    priceRangeOverride: PriceRangeImpl | null;
    paneHeight: number;
    priceScale: PriceScale;
    visibleRange?: VisibleIndexRange | null;
  },
): {
  range: PriceRangeImpl | null;
  rangeMin: number;
} {
  let mergedRange = params.mainSource === null
    ? null
    : mergeSourceRange(
        null,
        params.mainSource,
        params.primaryRowSets.get(params.mainSource.id) ?? [],
        params.visibleRange ?? null,
      );

  if (params.mainSource !== null) {
    for (const state of params.primaryStudies) {
      if (
        state.studyKind === "compare"
        && (params.primaryScaleSeriesOnly || state.compareOptions?.affectMainScale === false)
      ) {
        continue;
      }
      mergedRange = mergeSourceRange(
        mergedRange,
        state,
        params.primaryRowSets.get(state.id) ?? [],
        params.visibleRange ?? null,
      );
    }
  }

  const appliedRange = params.priceRangeOverride ?? mergedRange;
  const mainRows = params.mainSource === null ? [] : (params.primaryRowSets.get(params.mainSource.id) ?? []);
  const baseValue = resolveVisibleBaseValue(mainRows, params.visibleRange ?? null);
  params.priceScale.applyOptions({
    height: params.paneHeight,
    priceRange: appliedRange,
    autoScale: params.priceRangeOverride === null,
    baseValue,
  });

  return {
    range: appliedRange,
    rangeMin: appliedRange?.minValue() ?? 0,
  };
}

export function applySecondaryPaneScale(
  params: {
    paneSeries: readonly RangeSource[];
    secondaryRows: ReadonlyMap<string, RowSet>;
    paneHeight: number;
    priceScale: PriceScale | undefined;
    visibleRange?: VisibleIndexRange | null;
    referenceBands?: readonly { upper: number; lower: number }[];
  },
): {
  hasPriceScale: boolean;
  range: PriceRangeImpl | null;
  rangeMin: number;
} {
  let range: PriceRangeImpl | null = null;

  for (const state of params.paneSeries) {
    const rows = params.secondaryRows.get(state.id) ?? [];
    range = mergeSourceRange(range, state, rows, params.visibleRange ?? null);
  }

  if (range !== null && params.referenceBands && params.referenceBands.length > 0) {
    for (const band of params.referenceBands) {
      if (Number.isFinite(band.lower) && Number.isFinite(band.upper)) {
        const lo = Math.min(band.lower, band.upper);
        const hi = Math.max(band.lower, band.upper);
        const pad = Math.max(2, (hi - lo) * 0.12);
        range = range.merge(new PriceRangeImpl(lo - pad, hi + pad));
      }
    }
  }

  if (params.priceScale !== undefined && range !== null) {
    params.priceScale.applyOptions({
      height: params.paneHeight,
      priceRange: range,
    });
  }

  return {
    hasPriceScale: params.priceScale !== undefined && range !== null,
    range,
    rangeMin: range?.minValue() ?? 0,
  };
}

function mergeSourceRange(
  merged: PriceRangeImpl | null,
  source: RangeSource,
  rows: RowSet,
  visibleRange: VisibleIndexRange | null,
): PriceRangeImpl | null {
  const nextRange = resolveSourceRangeFromEdges(source, rows, visibleRange);
  if (nextRange === null) {
    return merged;
  }
  return merged === null ? nextRange : merged.merge(nextRange);
}

function resolveSourceRangeFromEdges(
  source: RangeSource,
  rows: RowSet,
  visibleRange: VisibleIndexRange | null,
): PriceRangeImpl | null {
  if (rows.length === 0) {
    return null;
  }
  const targetRows = visibleRange === null
    ? rows
    : (() => {
        const sliced = sliceRowsByIndexRange(rows, visibleRange.from, visibleRange.to, 0);
        return sliced.length > 0 ? sliced : rows;
      })();
  const rowRange = resolveRowsRange(targetRows);
  if (rowRange !== null) {
    return rowRange;
  }
  return source.store.priceRange(targetRows[0]!.index, targetRows[targetRows.length - 1]!.index);
}

function resolveRowsRange(rows: RowSet): PriceRangeImpl | null {
  let min: number | null = null;
  let max: number | null = null;

  for (const row of rows) {
    const values = row.value;
    if (values === undefined) {
      return null;
    }
    for (const value of values) {
      if (!Number.isFinite(value)) {
        continue;
      }
      min = min === null ? value : Math.min(min, value);
      max = max === null ? value : Math.max(max, value);
    }
  }

  return min === null || max === null ? null : new PriceRangeImpl(min, max);
}

function resolveVisibleBaseValue(
  rows: RowSet,
  visibleRange: VisibleIndexRange | null,
): number | null {
  if (rows.length === 0) {
    return null;
  }
  const targetRows = visibleRange === null
    ? rows
    : (() => {
        const sliced = sliceRowsByIndexRange(rows, visibleRange.from, visibleRange.to, 0);
        return sliced.length > 0 ? sliced : rows;
      })();
  for (const row of targetRows) {
    const values = row.value;
    if (values === undefined || values.length === 0) {
      continue;
    }
    const candidate = values[3] ?? values[0];
    if (candidate !== undefined && Number.isFinite(candidate) && candidate !== 0) {
      return candidate;
    }
  }
  return null;
}
