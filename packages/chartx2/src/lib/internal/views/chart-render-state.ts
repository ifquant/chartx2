import {
  type ChartBarSequence,
  type PaneFrame,
  type PaneModelState,
  type PlotRow,
  type TimePointIndex,
} from "../model";
import { createChartPaneLayoutOwner } from "./chart-pane-layout-owner";

type PanePoint = {
  x: number;
  y: number;
};

type RowSet = readonly PlotRow<number>[];

type StudySourceState = {
  id: string;
  paneId: string;
  data: unknown;
  store: {
    setData(data: unknown): RowSet;
    revision?: () => number;
  };
};

type StudyRowsCacheEntry = {
  data: unknown;
  rows: RowSet;
  revision: number;
};

type AxisIndexMapCacheEntry = {
  length: number;
  firstTime: number | undefined;
  lastTime: number | undefined;
  map: Map<number, TimePointIndex>;
};

type ProjectedRowsCacheEntry = {
  rowsLength: number;
  rowsFirstRef: PlotRow<number> | undefined;
  rowsPrevLastRef: PlotRow<number> | undefined;
  rowsLastRef: PlotRow<number> | undefined;
  axisLength: number;
  axisFirstTime: number | undefined;
  axisLastTime: number | undefined;
  projected: PlotRow<number>[];
};

const STUDY_ROWS_CACHE = new WeakMap<object, StudyRowsCacheEntry>();
const AXIS_INDEX_MAP_CACHE = new WeakMap<RowSet, AxisIndexMapCacheEntry>();
const PROJECTED_ROWS_CACHE = new WeakMap<RowSet, WeakMap<RowSet, ProjectedRowsCacheEntry>>();

export function resolveCachedStudyRows(state: Pick<StudySourceState, "data" | "store">): RowSet {
  const revision = typeof state.store.revision === "function" ? state.store.revision() : -1;
  const cached = STUDY_ROWS_CACHE.get(state.store);
  if (
    cached !== undefined
    && cached.data === state.data
    && (revision === -1 || cached.revision === revision)
  ) {
    return cached.rows;
  }
  const rows = state.store.setData(state.data);
  const nextRevision = typeof state.store.revision === "function" ? state.store.revision() : -1;
  STUDY_ROWS_CACHE.set(state.store, {
    data: state.data,
    rows,
    revision: nextRevision,
  });
  return rows;
}

export function sliceRowsByIndexRange<TRow extends { index: number }>(
  rows: readonly TRow[],
  minIndex: number,
  maxIndex: number,
  pad = 1,
): readonly TRow[] {
  const count = rows.length;
  if (count === 0) {
    return rows;
  }
  if (rows[0]!.index >= minIndex && rows[count - 1]!.index <= maxIndex) {
    return rows;
  }

  let low = 0;
  let high = count;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (rows[mid]!.index < minIndex) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  const left = low;

  low = left;
  high = count;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (rows[mid]!.index <= maxIndex) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  const right = low;

  const start = Math.max(0, left - pad);
  const end = Math.min(count, right + pad);
  if (start === 0 && end === count) {
    return rows;
  }
  if (start >= end) {
    return [];
  }
  return rows.slice(start, end);
}

function getAxisIndexMap(timeAxisRows: RowSet): Map<number, TimePointIndex> {
  const length = timeAxisRows.length;
  const firstTime = timeAxisRows[0]?.time;
  const lastRow = timeAxisRows[length - 1];
  const lastTime = lastRow?.time;
  const cached = AXIS_INDEX_MAP_CACHE.get(timeAxisRows);
  if (cached !== undefined && cached.firstTime === firstTime) {
    if (cached.length === length && cached.lastTime === lastTime) {
      return cached.map;
    }
    if (length === cached.length + 1 && lastRow !== undefined) {
      cached.map.set(lastRow.time, lastRow.index);
      cached.length = length;
      cached.lastTime = lastTime;
      return cached.map;
    }
  }

  const map = new Map<number, TimePointIndex>();
  for (let i = 0; i < length; i += 1) {
    const row = timeAxisRows[i]!;
    map.set(row.time, row.index);
  }
  AXIS_INDEX_MAP_CACHE.set(timeAxisRows, {
    length,
    firstTime,
    lastTime,
    map,
  });
  return map;
}

export function projectRowsToTimeAxis(
  rows: RowSet,
  timeAxisRows: readonly PlotRow<number>[],
): RowSet {
  if (rows.length === 0 || timeAxisRows.length === 0) {
    return rows;
  }
  if (rows === timeAxisRows) {
    return rows;
  }

  const rowsLength = rows.length;
  const rowsFirstRef = rows[0];
  const rowsPrevLastRef = rowsLength >= 2 ? rows[rowsLength - 2] : undefined;
  const rowsLastRef = rows[rowsLength - 1];
  const axisLength = timeAxisRows.length;
  const axisFirstTime = timeAxisRows[0]?.time;
  const axisLastTime = timeAxisRows[axisLength - 1]?.time;

  let byAxis = PROJECTED_ROWS_CACHE.get(rows);
  const cached = byAxis?.get(timeAxisRows);
  if (cached !== undefined && cached.rowsFirstRef === rowsFirstRef && cached.axisFirstTime === axisFirstTime) {
    if (
      cached.rowsLength === rowsLength
      && cached.rowsLastRef === rowsLastRef
      && cached.axisLength === axisLength
      && cached.axisLastTime === axisLastTime
    ) {
      return cached.projected;
    }

    // O(1) tail replacement or 1-bar append fast path.
    if (
      rowsLength >= 2
      && (rowsLength === cached.rowsLength || rowsLength === cached.rowsLength + 1)
      && (axisLength === cached.axisLength || axisLength === cached.axisLength + 1)
      && rowsLastRef !== undefined
      && ((rowsLength === cached.rowsLength && rowsPrevLastRef === cached.rowsPrevLastRef)
        || (rowsLength === cached.rowsLength + 1 && rowsPrevLastRef === cached.rowsLastRef))
    ) {
      const indexByTime = getAxisIndexMap(timeAxisRows);
      const axisIndex = indexByTime.get(rowsLastRef.time);
      const projected = cached.projected;
      if (rowsLength === cached.rowsLength) {
        if (axisIndex !== undefined && projected.length > 0 && projected[projected.length - 1]!.time === rowsLastRef.time) {
          projected[projected.length - 1] = {
            ...rowsLastRef,
            index: axisIndex,
          };
          cached.rowsLastRef = rowsLastRef;
          cached.axisLength = axisLength;
          cached.axisLastTime = axisLastTime;
          return projected;
        }
      } else {
        if (axisIndex !== undefined) {
          projected.push({
            ...rowsLastRef,
            index: axisIndex,
          });
        }
        cached.rowsLength = rowsLength;
        cached.rowsPrevLastRef = rowsPrevLastRef;
        cached.rowsLastRef = rowsLastRef;
        cached.axisLength = axisLength;
        cached.axisLastTime = axisLastTime;
        return projected;
      }
    }
  }

  const indexByTime = getAxisIndexMap(timeAxisRows);
  const projected: PlotRow<number>[] = [];

  for (let i = 0; i < rowsLength; i += 1) {
    const row = rows[i]!;
    const axisIndex = indexByTime.get(row.time);
    if (axisIndex === undefined) {
      // Studies can include warm-up or stale points outside the loaded primary
      // window. Those points have no valid logical coordinate in this chart and
      // must not force the remaining rows back onto study-local indices.
      continue;
    }
    projected.push(
      row.index === axisIndex
        ? row
        : {
            ...row,
            index: axisIndex,
          },
    );
  }

  if (byAxis === undefined) {
    byAxis = new WeakMap();
    PROJECTED_ROWS_CACHE.set(rows, byAxis);
  }
  byAxis.set(timeAxisRows, {
    rowsLength,
    rowsFirstRef,
    rowsPrevLastRef,
    rowsLastRef,
    axisLength,
    axisFirstTime,
    axisLastTime,
    projected,
  });

  return projected;
}

export type ChartRenderState<PrimarySource, StudySource extends StudySourceState> = {
  primaryRows: readonly PlotRow<number>[];
  primaryTimeAxisRows: readonly PlotRow<number>[];
  primaryStudies: readonly StudySource[];
  primarySources: readonly PrimarySource[];
  primaryRowSets: ReadonlyMap<string, RowSet>;
  secondaryRows: ReadonlyMap<string, RowSet>;
  pointCount: number;
  paneFrames: readonly PaneFrame[];
  activePane: PaneFrame | null;
  barWidth: number;
};

export function buildChartRenderState<
  PrimarySource,
  StudySource extends StudySourceState,
>(params: {
  paneSpecs: readonly PaneModelState[];
  plotHeight: number;
  paneGap: number;
  paneWidth: number;
  crosshair: PanePoint | null;
  mainSourceId: string | null;
  mainSequence: ChartBarSequence<number>;
  primaryStudies: readonly StudySource[];
  primarySources: readonly PrimarySource[];
  studySources: readonly StudySource[];
}): ChartRenderState<PrimarySource, StudySource> {
  const primaryRowSets = new Map<string, RowSet>();
  if (params.mainSourceId !== null) {
    primaryRowSets.set(params.mainSourceId, params.mainSequence.bars);
  }
  for (const state of params.primaryStudies) {
    primaryRowSets.set(
      state.id,
      projectRowsToTimeAxis(resolveCachedStudyRows(state), params.mainSequence.axisBars),
    );
  }

  const secondaryRows = new Map<string, RowSet>();
  let pointCount = params.mainSequence.logicalLength;
  for (const state of params.studySources) {
    const projectedRows = state.paneId === "primary"
      ? (primaryRowSets.get(state.id)
        ?? projectRowsToTimeAxis(resolveCachedStudyRows(state), params.mainSequence.axisBars))
      : projectRowsToTimeAxis(resolveCachedStudyRows(state), params.mainSequence.axisBars);
    secondaryRows.set(state.id, projectedRows);
    const rowLogicalLength =
      projectedRows.length === 0 ? 0 : Math.ceil(projectedRows[projectedRows.length - 1]?.index ?? 0) + 1;
    pointCount = Math.max(pointCount, rowLogicalLength);
  }

  const paneLayoutOwner = createChartPaneLayoutOwner({
    listPanes: () => params.paneSpecs,
    paneGap: params.paneGap,
  });
  const paneFrames = paneLayoutOwner.paneFrames(params.plotHeight);
  const activePane = paneLayoutOwner.resolveActivePane(params.crosshair, params.plotHeight, paneFrames);
  const barWidth = params.paneWidth / Math.max(pointCount * 1.8, 24);

  return {
    primaryRows: params.mainSequence.bars,
    primaryTimeAxisRows: params.mainSequence.axisBars,
    primaryStudies: params.primaryStudies,
    primarySources: params.primarySources,
    primaryRowSets,
    secondaryRows,
    pointCount,
    paneFrames,
    activePane,
    barWidth,
  };
}
