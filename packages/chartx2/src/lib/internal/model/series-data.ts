import { assert } from "../helpers";
import { PlotRowValueIndex, type PlotRow } from "./plot-data";
import { PlotList } from "./plot-list";
import { PriceRangeImpl } from "./price-range-impl";
import type { TimePointIndex } from "./time-data";

export type ChartTime = number | string | Date;

export interface OhlcDataPoint<TTime extends ChartTime = ChartTime> {
  readonly time: TTime;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume?: number;
}

const TAIL_UPDATED_BASE = new WeakMap<readonly OhlcDataPoint<any>[], readonly OhlcDataPoint<any>[]>();

export function markTailUpdatedData<TTime extends ChartTime>(
  next: readonly OhlcDataPoint<TTime>[],
  previous: readonly OhlcDataPoint<TTime>[],
): void {
  TAIL_UPDATED_BASE.set(next, previous);
}

export class SeriesDataStore<TTime extends ChartTime = ChartTime> {
  private readonly plots = new PlotList<PlotRow<TTime>>();
  private sourceData: OhlcDataPoint<TTime>[] = [];
  private lastInputRef: readonly OhlcDataPoint<TTime>[] | null = null;
  private dataRevision = 0;

  public revision(): number {
    return this.dataRevision;
  }

  public setData(data: readonly OhlcDataPoint<TTime>[]): readonly PlotRow<TTime>[] {
    if (
      this.lastInputRef !== null
      && data.length > 0
      && TAIL_UPDATED_BASE.get(data) === this.lastInputRef
    ) {
      this.lastInputRef = data;
      return this.update(data[data.length - 1]!);
    }
    validateOrderedBars(data);
    this.sourceData = [...data];
    this.lastInputRef = data;
    const rows = createPlotRows(data);
    this.plots.setData(rows);
    this.dataRevision += 1;
    return this.plots.rows();
  }

  public update(bar: OhlcDataPoint<TTime>): readonly PlotRow<TTime>[] {
    if (this.sourceData.length === 0) {
      return this.setData([bar]);
    }

    const lastIndex = this.sourceData.length - 1;
    const last = this.sourceData[lastIndex]!;
    const comparison = compareTimes(last.time, bar.time);

    if (comparison === 0) {
      this.sourceData[lastIndex] = bar;
      this.plots.updateLast({
        index: lastIndex as TimePointIndex,
        time: bar.time,
        originalTime: bar.time,
        value: [bar.open, bar.high, bar.low, bar.close],
      });
      this.dataRevision += 1;
      return this.plots.rows();
    }

    assert(comparison < 0, "series update must append a new bar or replace the latest bar");
    const nextIndex = this.sourceData.length;
    this.sourceData.push(bar);
    this.plots.append({
      index: nextIndex as TimePointIndex,
      time: bar.time,
      originalTime: bar.time,
      value: [bar.open, bar.high, bar.low, bar.close],
    });
    this.dataRevision += 1;
    return this.plots.rows();
  }

  public rows(): readonly PlotRow<TTime>[] {
    return this.plots.rows();
  }

  public source(): readonly OhlcDataPoint<TTime>[] {
    return this.sourceData;
  }

  public priceRange(
    start: TimePointIndex,
    end: TimePointIndex,
  ): PriceRangeImpl | null {
    const minMax = this.plots.minMaxOnRangeCached(start, end, [
      PlotRowValueIndex.Low,
      PlotRowValueIndex.High,
    ]);

    return minMax === null ? null : new PriceRangeImpl(minMax.min, minMax.max);
  }
}

export function createPlotRows<TTime extends ChartTime>(
  data: readonly OhlcDataPoint<TTime>[],
): readonly PlotRow<TTime>[] {
  return data.map((item, index) => ({
    index: index as TimePointIndex,
    time: item.time,
    originalTime: item.time,
    value: [item.open, item.high, item.low, item.close],
  }));
}

export function validateOrderedBars<TTime extends ChartTime>(
  data: readonly OhlcDataPoint<TTime>[],
): void {
  for (let index = 1; index < data.length; index += 1) {
    const previous = data[index - 1];
    const current = data[index];
    assert(
      compareTimes(previous.time, current.time) < 0,
      "series data must be strictly ordered by time",
    );
  }
}

function compareTimes(left: ChartTime, right: ChartTime): number {
  const leftKey = normalizeTime(left);
  const rightKey = normalizeTime(right);

  if (leftKey < rightKey) {
    return -1;
  }

  if (leftKey > rightKey) {
    return 1;
  }

  return 0;
}

function normalizeTime(value: ChartTime): number | string {
  return value instanceof Date ? value.getTime() : value;
}
