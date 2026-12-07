import {
  PriceRangeImpl,
  type PaneModelState,
  type PriceScale,
  type TimeScale,
} from "../model";

import { createPriceScaleApi, createTimeScaleApi } from "./chart-scale-commands";
import {
  clamp,
  measureLayout,
  resolveBarSpacing,
  type LayoutGeometry,
} from "./chart-layout-geometry";
import { createChartPaneLayoutOwner } from "./chart-pane-layout-owner";
import type {
  PhaseOnePriceScaleApi,
  PhaseOneTimeScaleApi,
} from "./chart-api-types";
import type { TimeAxisRow } from "../model/time-focus";

type PriceRangeRaw = { minValue: number; maxValue: number } | null;
type ManualLayout = Pick<LayoutGeometry, "width" | "height"> | null;

export function createChartScaleOwner(deps: {
  defaultLayout: LayoutGeometry;
  paneGap: number;
  minBarSpacing: number;
  maxBarSpacing: number;
  getCanvas(): HTMLCanvasElement | null;
  getManualLayout(): ManualLayout;
  getPointCount(): number;
  getTimeAxisRows(): readonly TimeAxisRow[];
  getBarSpacing(): number | null;
  setBarSpacing(value: number): void;
  getRightOffset(): number;
  setRightOffset(value: number): void;
  getTimeScale(): TimeScale;
  setTimeAxisFormatter(formatter: ((time: number) => string) | null): void;
  getPrimaryPriceRangeOverride(): PriceRangeImpl | null;
  setPrimaryPriceRangeOverride(range: PriceRangeImpl | null): void;
  getPrimaryPriceScale(): PriceScale;
  getSecondaryVisibleRange(): PriceRangeRaw;
  getPanes(): readonly PaneModelState[];
  setPriceAxisFormatter(formatter: ((value: number) => string) | null): void;
  getPrimaryScaleSeriesOnly?: () => boolean;
  setPrimaryScaleSeriesOnly(value: boolean): void;
  resetViewport?: () => void;
  subscribePriceScaleChange?: (handler: (state: {
    mode: "normal" | "logarithmic" | "percentage" | "indexed-to-100";
    invertScale: boolean;
    autoScale: boolean;
    scaleSeriesOnly: boolean;
  }) => void) => void;
  unsubscribePriceScaleChange?: (handler: (state: {
    mode: "normal" | "logarithmic" | "percentage" | "indexed-to-100";
    invertScale: boolean;
    autoScale: boolean;
    scaleSeriesOnly: boolean;
  }) => void) => void;
  notifyPriceScaleChange?: () => void;
  render(): void;
}) {
  const getLayout = () => {
    const canvas = deps.getCanvas();
    return canvas === null
      ? deps.defaultLayout
      : measureLayout(canvas, deps.defaultLayout, deps.getManualLayout());
  };

  const resolveSpacing = (currentSpacing: number | null, paneWidth: number, pointCount: number) =>
    resolveBarSpacing(currentSpacing, paneWidth, pointCount, {
      minBarSpacing: deps.minBarSpacing,
      maxBarSpacing: deps.maxBarSpacing,
    });
  const paneLayoutOwner = createChartPaneLayoutOwner({
    listPanes: () => deps.getPanes(),
    paneGap: deps.paneGap,
  });

  return {
    timeScaleApi(): PhaseOneTimeScaleApi {
      return createTimeScaleApi({
        getPointCount: deps.getPointCount,
        getTimeAxisRows: deps.getTimeAxisRows,
        getLayout,
        getBarSpacing: deps.getBarSpacing,
        setBarSpacing: deps.setBarSpacing,
        getRightOffset: deps.getRightOffset,
        setRightOffset: deps.setRightOffset,
        resolveBarSpacing: resolveSpacing,
        clampBarSpacing: (value) => clamp(value, deps.minBarSpacing, deps.maxBarSpacing),
        applyTimeScaleOptions: (options) => deps.getTimeScale().applyOptions(options),
        setTimeAxisFormatter: deps.setTimeAxisFormatter,
        resetViewport: deps.resetViewport,
        render: deps.render,
      });
    },
    priceScaleApi(): PhaseOnePriceScaleApi {
      return createPriceScaleApi({
        getVisibleRange: () =>
          deps.getPrimaryPriceRangeOverride()?.toRaw() ??
          deps.getPrimaryPriceScale().getPriceRange()?.toRaw() ??
          deps.getSecondaryVisibleRange(),
        setVisibleRange: (range) => {
          const next = PriceRangeImpl.fromRaw(range);
          deps.setPrimaryPriceRangeOverride(next);
          deps.getPrimaryPriceScale().applyOptions({ autoScale: next === null });
        },
        applyVisibleRangeIfPresent: () => {
          const override = deps.getPrimaryPriceRangeOverride();
          const canvas = deps.getCanvas();
          if (override === null || canvas === null) {
            return;
          }
          const layout = measureLayout(canvas, deps.defaultLayout, deps.getManualLayout());
          const plotHeight = Math.max(0, layout.height - layout.top - layout.bottom);
          const paneHeight = paneLayoutOwner.primaryPaneFrame(plotHeight)?.height ?? plotHeight;
          deps.getPrimaryPriceScale().applyOptions({
            height: paneHeight,
            priceRange: override,
            autoScale: false,
          });
        },
        setPriceFormatter: deps.setPriceAxisFormatter,
        setScaleSeriesOnly: deps.setPrimaryScaleSeriesOnly,
        getScaleState: () => {
          const scale = deps.getPrimaryPriceScale();
          return Object.freeze({
            mode: scale.getMode(),
            invertScale: scale.isInverted(),
            autoScale: deps.getPrimaryPriceRangeOverride() === null,
            scaleSeriesOnly: deps.getPrimaryScaleSeriesOnly?.() ?? false,
          });
        },
        setMode: (mode) => {
          deps.getPrimaryPriceScale().applyOptions({ mode });
        },
        setInvertScale: (invertScale) => {
          deps.getPrimaryPriceScale().applyOptions({ invertScale });
        },
        setAutoScale: (autoScale) => {
          if (autoScale) {
            deps.setPrimaryPriceRangeOverride(null);
            deps.getPrimaryPriceScale().applyOptions({ autoScale: true });
          } else {
            const current = deps.getPrimaryPriceRangeOverride() ?? deps.getPrimaryPriceScale().getPriceRange()?.clone() ?? null;
            if (current !== null) {
              deps.setPrimaryPriceRangeOverride(current);
            }
            deps.getPrimaryPriceScale().applyOptions({ autoScale: false });
          }
        },
        subscribeChange: deps.subscribePriceScaleChange,
        unsubscribeChange: deps.unsubscribePriceScaleChange,
        notifyScaleStateChange: deps.notifyPriceScaleChange,
        render: deps.render,
      });
    },
  };
}
