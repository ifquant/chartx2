import type { PhaseOneChartOptions } from "./chart-api-types";
import type { RequiredDisplayOptions } from "./chart-default-options";
import {
  applyChartOptions,
  resizeChart,
} from "./chart-shell-commands";

type LayoutOptions = Required<NonNullable<PhaseOneChartOptions["layout"]>>;
type CrosshairOptions = Required<NonNullable<PhaseOneChartOptions["crosshair"]>>;
type DrawingMagnetSources = Required<NonNullable<NonNullable<PhaseOneChartOptions["drawings"]>["magnetSources"]>>;

type DrawingOptions = Required<Omit<NonNullable<PhaseOneChartOptions["drawings"]>, "magnetSources" | "magnetMode">> & {
  magnetMode?: NonNullable<PhaseOneChartOptions["drawings"]>["magnetMode"];
  magnetSources: DrawingMagnetSources;
};

export function createChartShellOwner(deps: {
  layoutOptions: LayoutOptions;
  crosshairOptions: CrosshairOptions;
  drawingOptions: DrawingOptions;
  displayOptions?: RequiredDisplayOptions;
  setManualLayout(layout: { width: number; height: number }): void;
  clearDrawingSnapGuide(): void;
  clearDrawingSnapGuideTimeOnly(): void;
  render(): void;
  renderOverlay?: () => void;
}) {
  return {
    applyOptions(options: PhaseOneChartOptions): void {
      applyChartOptions(options, {
        setLayoutOption: (key, value) => {
          (deps.layoutOptions as Record<string, unknown>)[key] = value;
        },
        setCrosshairOption: (key, value) => {
          deps.crosshairOptions[key] = value;
        },
        setDrawingOption: (key, value) => {
          deps.drawingOptions[key] = value as never;
        },
        setDrawingMagnetSource: (key, value) => {
          deps.drawingOptions.magnetSources[key] = value;
        },
        setDisplayOption: deps.displayOptions
          ? (key, value) => {
              (deps.displayOptions as Record<string, unknown>)[key] = value;
            }
          : undefined,
        clearDrawingSnapGuide: deps.clearDrawingSnapGuide,
        clearDrawingSnapGuideTimeOnly: deps.clearDrawingSnapGuideTimeOnly,
        render: deps.render,
        renderOverlay: deps.renderOverlay,
      });
    },
    resize(width: number, height: number): void {
      resizeChart(width, height, {
        setManualLayout: deps.setManualLayout,
        render: deps.render,
      });
    },
  };
}
