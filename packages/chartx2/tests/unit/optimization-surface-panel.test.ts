import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  buildOptimizationSurfaceView,
  createSampleParameterSweep,
} from "../../src/lib/public/performance";

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

describe("OptimizationSurfacePanel public contract & plateau robustness field (V2)", () => {
  it("builds 3D optimization surface view with plateau robustness scoring and threshold plane", () => {
    const sweep = createSampleParameterSweep();
    const [xParam, yParam] = sweep.parameterKeys;
    const view = buildOptimizationSurfaceView({
      title: "FastLen × SlowLen",
      sweep,
      xParam: xParam!,
      yParam: yParam!,
      zMetric: "sharpe",
      colorMetric: "robustness",
    });

    expect(view.dataset.points.length).toBeGreaterThan(0);
    expect(view.selectedRunId).not.toBeNull();
    expect(view.thresholdPlane).not.toBeNull();
    expect(typeof view.dataset.points[0]!.robustnessScore).toBe("number");
  });

  it("packages OptimizationSurfacePanel in dist public barrel", () => {
    const barrel = readFileSync(path.join(pkgRoot, "dist/public/host-shell-components.js"), "utf8");
    expect(barrel).toContain("OptimizationSurfacePanel");
    expect(existsSync(path.join(pkgRoot, "dist/ui/OptimizationSurfacePanel.svelte"))).toBe(true);
  });
});
