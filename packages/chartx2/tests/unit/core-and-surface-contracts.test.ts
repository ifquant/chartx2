import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  buildStrategyTesterCurveGeometry,
  DARK_TERMINAL_CHARTX_VISUAL_THEME,
  evaluateMarketChartDrawingPriceAtTime,
  type MarketChartDrawing,
} from "../../dist/core.js";
import { buildEngineDrawingSpecFromSurface } from "../../src/lib/internal/views/market-chart-drawing-sync";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

describe("C1-C2 @chartx2/library/core & surface contracts", () => {
  it("imports pure-TS dist/core.js with zero .svelte runtime dependency", () => {
    const drawing: MarketChartDrawing = {
      id: "tl-1",
      kind: "trend-line",
      startTime: 1000,
      startPrice: 3500,
      endTime: 1060,
      endPrice: 3560,
      layer: "strategy",
      readOnly: true,
    };
    const px = evaluateMarketChartDrawingPriceAtTime(drawing, [1000, 1030, 1060], 1030);
    expect(px).toBeCloseTo(3530, 6);
    expect(DARK_TERMINAL_CHARTX_VISUAL_THEME.colors.bid).toBe("#f23645");
    expect(DARK_TERMINAL_CHARTX_VISUAL_THEME.colors.ask).toBe("#089981");
  });

  it("handles 80,000-point equity curves without spread stack overflow", () => {
    const points = Array.from({ length: 80_000 }, (_, i) => ({
      id: `p-${i}`,
      timeLabel: `${i}`,
      equityLabel: `${500_000 + i}`,
      value: 500_000 + Math.sin(i * 0.01) * 10_000,
    }));
    const geom = buildStrategyTesterCurveGeometry(points);
    expect(geom.equityPath.startsWith("M ")).toBe(true);
    expect(geom.maxDrawdownRatio).toBeGreaterThan(0);
  });

  it("locks readOnly drawings in engine spec", () => {
    const spec = buildEngineDrawingSpecFromSurface(
      {
        id: "strat-hl-1",
        kind: "horizontal-line",
        price: 3600,
        layer: "strategy",
        readOnly: true,
      },
      3500,
      { primary: "#38bdf8", secondary: "#f59e0b" },
    );
    expect(spec.options.locked).toBe(true);
  });

  it("wires OrderBookLadderSurface bid/ask polarity to CSS theme variables", () => {
    const source = readFileSync(path.join(repoRoot, "src/lib/ui/OrderBookLadderSurface.svelte"), "utf8");
    expect(source).toContain("var(--chartx-market-bid");
    expect(source).toContain("var(--chartx-market-ask");
    expect(source).not.toContain("#ee8f87");
    expect(source).not.toContain("#75d6a5");
  });

  it("preserves StrategyTesterPanel parameter input focus (does not key by parameterDraft)", () => {
    const source = readFileSync(path.join(repoRoot, "src/lib/ui/StrategyTesterPanel.svelte"), "utf8");
    expect(source).toContain("{#key activeRunOptionId}");
    expect(source).not.toContain("{#key parameterRenderKey}");
  });

  it("avoids mixed && (||) logical expressions inside Svelte UI files (guards against esrap 2.2.10 paren drop)", () => {
    for (const rel of [
      "src/lib/ui/MarketChart.svelte",
      "src/lib/ui/OrderBookLadderSurface.svelte",
      "src/lib/ui/StrategyTesterPanel.svelte",
    ]) {
      const source = readFileSync(path.join(repoRoot, rel), "utf8");
      expect(source).not.toMatch(/&&\s*\([^)]*\|\|/);
    }
  });
});
