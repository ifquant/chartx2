import { describe, expect, it, vi } from "vitest";

import { PriceRangeImpl, PriceScale, TimeScale } from "../../src/lib/internal/model";
import {
  buildMagnetAxisTag,
  buildMagnetTimeAxisTag,
  drawAxisTag,
  drawPriceAxis,
} from "../../src/lib/internal/views/chart-axis-tags";

function createMockContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 7 })),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textBaseline: "alphabetic",
  } as unknown as CanvasRenderingContext2D;
}

const layout = {
  width: 800,
  height: 480,
  top: 28,
  right: 18,
  bottom: 34,
  left: 18,
};

const layoutOptions = {
  axisLabelBackground: "#fff",
  axisLabelBorder: "#111",
  axisTextColor: "#111",
  axisActiveBackground: "#222",
  axisActiveText: "#fafafa",
  priceAxisPosition: "right" as const,
};

describe("chart axis tag helpers", () => {
  it("builds magnet price and time tags through shared axis-tag logic", () => {
    const priceScale = new PriceScale();
    priceScale.setHeight(200);
    priceScale.setPriceRange(new PriceRangeImpl(100, 200));

    const timeScale = new TimeScale();
    timeScale.applyOptions({
      width: 600,
      barSpacing: 10,
      pointCount: 10,
    });

    expect(buildMagnetAxisTag(layout, 12, priceScale, {
      paneId: "primary",
      color: "#2563eb",
      price: 150,
      source: "close",
      time: null,
    }, null, "right", { background: "magnet-bg", border: "magnet-border", text: "magnet-text" })).toMatchObject({
      text: "MAG CLOSE 150",
      backgroundColor: "magnet-bg",
      borderColor: "magnet-border",
      textColor: "magnet-text",
    });

    expect(buildMagnetTimeAxisTag(layout, [
      { time: 10, index: 0 },
      { time: 20, index: 5 },
      { time: 30, index: 9 },
    ], timeScale, {
      paneId: "primary",
      color: "#2563eb",
      price: null,
      source: null,
      time: 20,
    }, null, { background: "magnet-bg", border: "magnet-border", text: "magnet-text" })).toMatchObject({
      text: "MAG T 20",
      backgroundColor: "magnet-bg",
      borderColor: "magnet-border",
      textColor: "magnet-text",
    });
  });

  it("draws axis labels and active crosshair labels through the shared renderer", () => {
    const context = createMockContext();
    const priceScale = new PriceScale();
    priceScale.setHeight(200);
    priceScale.setPriceRange(new PriceRangeImpl(100, 200));

    drawPriceAxis(
      context,
      layout,
      0,
      200,
      priceScale,
      { x: 50, y: 80 },
      layoutOptions,
      "primary",
      null,
      null,
    );

    expect(context.fillRect).toHaveBeenCalled();
    expect(context.strokeRect).toHaveBeenCalled();
    expect(context.fillText).toHaveBeenCalled();
  });

  it("draws borderless price axis labels in the left inset when requested", () => {
    const context = createMockContext();
    const priceScale = new PriceScale();
    priceScale.setHeight(200);
    priceScale.setPriceRange(new PriceRangeImpl(100, 200));

    drawPriceAxis(
      context,
      { ...layout, left: 72 },
      0,
      200,
      priceScale,
      null,
      { ...layoutOptions, priceAxisPosition: "left" },
      "primary",
      null,
      null,
    );

    expect(context.fillRect).not.toHaveBeenCalled();
    expect(context.strokeRect).not.toHaveBeenCalled();
    const firstLabelX = vi.mocked(context.fillText).mock.calls[0]?.[1];
    expect(firstLabelX).toBeGreaterThanOrEqual(4);
    expect(firstLabelX).toBeLessThan(72);
  });

  it("keeps long formatted and magnet labels inside the left axis slot", () => {
    const context = createMockContext();
    const priceScale = new PriceScale();
    priceScale.setHeight(200);
    priceScale.setPriceRange(new PriceRangeImpl(100, 200));
    const leftLayout = { ...layout, left: 112 };
    const leftOptions = { ...layoutOptions, priceAxisPosition: "left" as const };
    const longFormatter = (value: number) => `CUSTOM-LONG-PRICE-${value.toFixed(4)}`;

    drawPriceAxis(
      context,
      leftLayout,
      0,
      200,
      priceScale,
      null,
      leftOptions,
      "primary",
      longFormatter,
      null,
    );
    const magnetTag = buildMagnetAxisTag(
      leftLayout,
      0,
      priceScale,
      { paneId: "primary", color: "#2563eb", price: 150, source: "close", time: null },
      longFormatter,
      "left",
    );
    expect(magnetTag).not.toBeNull();
    drawAxisTag(context, magnetTag!, leftOptions);

    for (const [x, , width] of vi.mocked(context.fillRect).mock.calls) {
      expect(x + width).toBeLessThanOrEqual(leftLayout.left);
    }
    expect(vi.mocked(context.fillText).mock.calls.at(-1)?.[0]).toMatch(/\.\.\.$/);
  });

  it("keeps borderless price axis labels inside the pane bounds and prevents overlap on short subpanes", () => {
    const context = createMockContext();
    const priceScale = new PriceScale();
    priceScale.setHeight(200);
    priceScale.setPriceRange(new PriceRangeImpl(100, 200));

    drawPriceAxis(
      context,
      layout,
      0,
      200,
      priceScale,
      null,
      layoutOptions,
      "primary",
      null,
      null,
    );

    expect(context.fillRect).not.toHaveBeenCalled();
    expect(context.strokeRect).not.toHaveBeenCalled();
    const labelCenters = vi.mocked(context.fillText).mock.calls.map((call) => call[2]);
    expect(labelCenters.length).toBeGreaterThanOrEqual(2);
    expect(Math.min(...labelCenters)).toBeGreaterThanOrEqual(layout.top + 9);
    expect(Math.max(...labelCenters)).toBeLessThanOrEqual(layout.top + 200 - 9);

    // Short 2x2 subpane height (56px): adaptive sparse ticks must never overlap vertically.
    const shortCtx = createMockContext();
    const shortScale = new PriceScale();
    shortScale.setHeight(56);
    shortScale.setPriceRange(new PriceRangeImpl(0, 100));
    drawPriceAxis(
      shortCtx,
      layout,
      220,
      56,
      shortScale,
      null,
      layoutOptions,
      "primary",
      null,
      null,
    );
    const shortCenters = vi.mocked(shortCtx.fillText).mock.calls.map((call) => call[2]);
    expect(shortCenters.length).toBeLessThanOrEqual(2);
    for (let i = 1; i < shortCenters.length; i += 1) {
      expect(shortCenters[i]! - shortCenters[i - 1]!).toBeGreaterThanOrEqual(22);
    }
  });
});
