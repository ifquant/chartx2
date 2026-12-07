import { describe, expect, it, vi } from "vitest";
import { applyChartOptions } from "../../src/lib/internal/views/chart-shell-commands";
import { createDefaultDisplayOptions } from "../../src/lib/internal/views/chart-default-options";
import { createChartxVisualProvider } from "../../src/lib/visual-theme";

describe("TradingView Slice C: cross-chart synced crosshair & pane settings", () => {
  it("routes syncedCrosshairTime-only display updates to fast renderOverlay without full re-render", () => {
    const display = createDefaultDisplayOptions();
    const render = vi.fn();
    const renderOverlay = vi.fn();

    applyChartOptions(
      {
        display: {
          syncedCrosshairTime: 1700000300,
        },
      },
      {
        setLayoutOption: () => {},
        setCrosshairOption: () => {},
        setDrawingOption: () => {},
        setDrawingMagnetSource: () => {},
        setDisplayOption: (key, value) => {
          (display as Record<string, unknown>)[key] = value;
        },
        clearDrawingSnapGuide: () => {},
        clearDrawingSnapGuideTimeOnly: () => {},
        render,
        renderOverlay,
      },
    );

    expect(display.syncedCrosshairTime).toBe(1700000300);
    expect(renderOverlay).toHaveBeenCalledTimes(1);
    expect(render).not.toHaveBeenCalled();

    // Non-overlay display change (e.g. showSessionBreaks) still triggers full render.
    applyChartOptions(
      {
        display: {
          showSessionBreaks: true,
        },
      },
      {
        setLayoutOption: () => {},
        setCrosshairOption: () => {},
        setDrawingOption: () => {},
        setDrawingMagnetSource: () => {},
        setDisplayOption: (key, value) => {
          (display as Record<string, unknown>)[key] = value;
        },
        clearDrawingSnapGuide: () => {},
        clearDrawingSnapGuideTimeOnly: () => {},
        render,
        renderOverlay,
      },
    );
    expect(display.showSessionBreaks).toBe(true);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("provides localized paneSettings message in zh-CN and en-US", () => {
    expect(createChartxVisualProvider({ locale: "zh-CN" }).messages.paneSettings).toBe("指标参数设置");
    expect(createChartxVisualProvider({ locale: "en-US" }).messages.paneSettings).toBe("Indicator settings");
  });
});
