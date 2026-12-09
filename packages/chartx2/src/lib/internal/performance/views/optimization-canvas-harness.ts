import type { OptimizationSurfaceView, ParameterSurfacePoint, ParameterValue } from "../model/types";
import {
  DEFAULT_CHARTX_VISUAL_THEME,
  type ChartxVisualTheme,
} from "../../../visual-theme";

type HitTarget =
  | { kind: "heatmap-cell"; rect: Rect; runId: string }
  | { kind: "surface-point"; x: number; y: number; radius: number; runId: string };

type Rect = { x: number; y: number; width: number; height: number };
type Point3D = { x: number; y: number; z: number };
type ProjectedPoint = { x: number; y: number; depth: number };
type SurfaceVertex = { world: Point3D; rotated: Point3D; projected: ProjectedPoint };
type Camera = { yaw: number; pitch: number };
type SceneFrame = {
  target: Point3D;
  scale: number;
  offsetX: number;
  offsetY: number;
};

type ResolvedOptPalette = {
  background: string;
  panel: string;
  frame: string;
  grid: string;
  axis: string;
  text: string;
  muted: string;
  highlight: string;
  pointMuted: string;
  wireStroke: string;
  contourStroke: string;
  emptyCell: string;
  cellStroke: string;
};

function resolveOptPalette(theme: ChartxVisualTheme): ResolvedOptPalette {
  return {
    background: theme.colors.surface,
    panel: theme.colors.paneSurface,
    frame: theme.colors.border,
    grid: theme.colors.grid,
    axis: theme.colors.axisText,
    text: theme.colors.text,
    muted: theme.colors.mutedText,
    highlight: theme.colors.secondarySeries,
    pointMuted: theme.colors.crosshair,
    wireStroke: theme.colors.border,
    contourStroke: theme.colors.primarySeries,
    emptyCell: theme.colors.grid,
    cellStroke: theme.colors.border,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function pointInRect(x: number, y: number, rect: Rect): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function pointInCircle(x: number, y: number, cx: number, cy: number, radius: number): boolean {
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function formatParam(value: ParameterValue): string {
  return typeof value === "number" ? String(value) : String(value);
}

function lerpColor(start: [number, number, number], end: [number, number, number], t: number): string {
  const r = Math.round(start[0] + (end[0] - start[0]) * t);
  const g = Math.round(start[1] + (end[1] - start[1]) * t);
  const b = Math.round(start[2] + (end[2] - start[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function colorString(color: [number, number, number]): string {
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

function rgbaString(color: [number, number, number], alpha: number): string {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

function normalizeRange(value: number, min: number, max: number): number {
  const span = Math.max(max - min, 1);
  return clamp((value - min) / span, 0, 1);
}

function performanceColorTriplet(value: number, min: number, max: number): [number, number, number] {
  const t = normalizeRange(value, min, max);
  const low: [number, number, number] = [59, 226, 171];
  const lowMid: [number, number, number] = [44, 136, 235];
  const highMid: [number, number, number] = [117, 75, 221];
  const high: [number, number, number] = [242, 31, 151];

  if (t <= 0.36) {
    const local = t / 0.36;
    return [
      Math.round(low[0] + (lowMid[0] - low[0]) * local),
      Math.round(low[1] + (lowMid[1] - low[1]) * local),
      Math.round(low[2] + (lowMid[2] - low[2]) * local),
    ];
  }
  if (t <= 0.72) {
    const local = (t - 0.36) / 0.36;
    return [
      Math.round(lowMid[0] + (highMid[0] - lowMid[0]) * local),
      Math.round(lowMid[1] + (highMid[1] - lowMid[1]) * local),
      Math.round(lowMid[2] + (highMid[2] - lowMid[2]) * local),
    ];
  }
  const local = (t - 0.72) / 0.28;
  return [
    Math.round(highMid[0] + (high[0] - highMid[0]) * local),
    Math.round(highMid[1] + (high[1] - highMid[1]) * local),
    Math.round(highMid[2] + (high[2] - highMid[2]) * local),
  ];
}

function robustnessColorTriplet(value: number, min: number, max: number): [number, number, number] {
  const t = normalizeRange(value, min, max);
  const fragile: [number, number, number] = [199, 72, 83];
  const neutral: [number, number, number] = [223, 187, 87];
  const robust: [number, number, number] = [74, 161, 96];
  if (t <= 0.5) {
    const local = t / 0.5;
    return [
      Math.round(fragile[0] + (neutral[0] - fragile[0]) * local),
      Math.round(fragile[1] + (neutral[1] - fragile[1]) * local),
      Math.round(fragile[2] + (neutral[2] - fragile[2]) * local),
    ];
  }
  const local = (t - 0.5) / 0.5;
  return [
    Math.round(neutral[0] + (robust[0] - neutral[0]) * local),
    Math.round(neutral[1] + (robust[1] - neutral[1]) * local),
    Math.round(neutral[2] + (robust[2] - neutral[2]) * local),
  ];
}

function darkenColor(color: [number, number, number], factor: number): [number, number, number] {
  return [
    Math.round(color[0] * factor),
    Math.round(color[1] * factor),
    Math.round(color[2] * factor),
  ];
}

function heatColor(value: number, min: number, max: number): string {
  return colorString(performanceColorTriplet(value, min, max));
}

function robustnessColor(value: number, min: number, max: number): string {
  return colorString(robustnessColorTriplet(value, min, max));
}

function pointFillColor(value: number, min: number, max: number): string {
  const t = normalizeRange(value, min, max);
  const base: [number, number, number] = t > 0.7 ? [64, 39, 116] : [34, 56, 97];
  return colorString(base);
}

function averageColorForMetric(
  values: [number, number, number],
  min: number,
  max: number,
  colorMetric: "topology" | "robustness",
): [number, number, number] {
  const avgValue = (values[0] + values[1] + values[2]) / 3;
  return colorMetric === "robustness"
    ? robustnessColorTriplet(avgValue, min, max)
    : performanceColorTriplet(avgValue, min, max);
}

function surfaceFillColorFromVertices(
  values: [number, number, number],
  min: number,
  max: number,
  colorMetric: "topology" | "robustness",
): string {
  const color = averageColorForMetric(values, min, max, colorMetric);
  return rgbaString(color, 0.24);
}

function surfaceStrokeColorFromVertices(
  values: [number, number, number],
  min: number,
  max: number,
  colorMetric: "topology" | "robustness",
): string {
  const color = darkenColor(averageColorForMetric(values, min, max, colorMetric), 0.66);
  return rgbaString(color, 0.18);
}

function surfaceYFromMetric(value: number, range: { min: number; max: number }): number {
  return (((value - range.min) / Math.max(range.max - range.min, 1)) * 2 - 1) * 1.45;
}

function pointColor(point: ParameterSurfacePoint, view: OptimizationSurfaceView): string {
  const range = view.dataset.colorRange ?? view.dataset.zRange;
  const value =
    typeof point.colorValue === "number"
      ? point.colorValue
      : point.zValue;
  if (range === null) {
    return "rgba(24, 24, 27, 0.18)";
  }
  if (view.dataset.spec.colorMetric === "robustness") {
    return robustnessColor(value, range.min, range.max);
  }
  return pointFillColor(value, range.min, range.max);
}

function formatAxisNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function rotate(point: Point3D, camera: Camera): Point3D {
  const cy = Math.cos(camera.yaw);
  const sy = Math.sin(camera.yaw);
  const cp = Math.cos(camera.pitch);
  const sp = Math.sin(camera.pitch);

  const x1 = point.x * cy - point.z * sy;
  const z1 = point.x * sy + point.z * cy;
  const y2 = point.y * cp - z1 * sp;
  const z2 = point.y * sp + z1 * cp;

  return { x: x1, y: y2, z: z2 };
}

function projectRotatedPoint(rotated: Point3D, plot: Rect, scale: number, frame?: Pick<SceneFrame, "offsetX" | "offsetY">): ProjectedPoint {
  const cameraDistance = 6.4;
  const perspective = cameraDistance / (cameraDistance - rotated.z);
  return {
    x: plot.x + plot.width * 0.5 + (frame?.offsetX ?? 0) + rotated.x * scale * perspective,
    y: plot.y + plot.height * 0.6 + (frame?.offsetY ?? 0) - rotated.y * scale * perspective,
    depth: rotated.z,
  };
}

function projectPoint(point: Point3D, camera: Camera, plot: Rect, frame: SceneFrame): ProjectedPoint {
  const centered = {
    x: point.x - frame.target.x,
    y: point.y - frame.target.y,
    z: point.z - frame.target.z,
  };
  return projectRotatedPoint(rotate(centered, camera), plot, frame.scale, frame);
}

function createSurfaceVertex(point: Point3D, camera: Camera, plot: Rect, frame: SceneFrame): SurfaceVertex {
  const centered = {
    x: point.x - frame.target.x,
    y: point.y - frame.target.y,
    z: point.z - frame.target.z,
  };
  const rotated = rotate(centered, camera);
  return {
    world: point,
    rotated,
    projected: projectRotatedPoint(rotated, plot, frame.scale, frame),
  };
}

function triangleArea2(a: ProjectedPoint, b: ProjectedPoint, c: ProjectedPoint): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function surfaceTriangleFacesCamera(a: SurfaceVertex, b: SurfaceVertex, c: SurfaceVertex): boolean {
  const ab = {
    x: b.rotated.x - a.rotated.x,
    y: b.rotated.y - a.rotated.y,
    z: b.rotated.z - a.rotated.z,
  };
  const ac = {
    x: c.rotated.x - a.rotated.x,
    y: c.rotated.y - a.rotated.y,
    z: c.rotated.z - a.rotated.z,
  };
  const normal = {
    x: ab.y * ac.z - ab.z * ac.y,
    y: ab.z * ac.x - ab.x * ac.z,
    z: ab.x * ac.y - ab.y * ac.x,
  };
  return normal.z < 0;
}

function projectedTriangleIsReasonable(a: ProjectedPoint, b: ProjectedPoint, c: ProjectedPoint, plot: Rect): boolean {
  const area = Math.abs(triangleArea2(a, b, c));
  const maxArea = plot.width * plot.height * 0.42;
  return Number.isFinite(area) && area > 4 && area < maxArea;
}

function projectSceneBounds(points: readonly Point3D[], camera: Camera, plot: Rect, scale: number, target: Point3D): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  points.forEach((point) => {
    const rotated = rotate(
      {
        x: point.x - target.x,
        y: point.y - target.y,
        z: point.z - target.z,
      },
      camera,
    );
    const projected = projectRotatedPoint(rotated, plot, scale);
    minX = Math.min(minX, projected.x);
    maxX = Math.max(maxX, projected.x);
    minY = Math.min(minY, projected.y);
    maxY = Math.max(maxY, projected.y);
  });
  return { minX, maxX, minY, maxY };
}

export class OptimizationCanvasHarness {
  private readonly context: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;
  private readonly hitTargets: HitTarget[] = [];
  private readonly handlePointerDown = (event: PointerEvent) => this.onPointerDown(event);
  private readonly handlePointerMove = (event: PointerEvent) => this.onPointerMove(event);
  private readonly handlePointerUp = (event: PointerEvent) => this.onPointerUp(event);
  private view: OptimizationSurfaceView;
  private palette: ResolvedOptPalette;
  private destroyed = false;
  private dragStart:
    | {
        x: number;
        y: number;
        camera: Camera;
        moved: boolean;
      }
    | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    initialView: OptimizationSurfaceView,
    private readonly selectRun: (runId: string) => void,
    private readonly updateCamera?: (camera: Camera) => void,
    initialTheme: ChartxVisualTheme = DEFAULT_CHARTX_VISUAL_THEME,
  ) {
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new Error("Canvas 2D context is unavailable");
    }
    this.context = context;
    this.view = initialView;
    this.palette = resolveOptPalette(initialTheme);
    this.resizeObserver = new ResizeObserver(() => this.render());
    this.resizeObserver.observe(canvas);
    canvas.addEventListener("pointerdown", this.handlePointerDown);
    canvas.addEventListener("pointermove", this.handlePointerMove);
    canvas.addEventListener("pointerup", this.handlePointerUp);
    this.render();
  }

  setTheme(theme: ChartxVisualTheme): void {
    this.palette = resolveOptPalette(theme);
    this.render();
  }

  update(view: OptimizationSurfaceView): void {
    this.view = view;
    this.render();
  }

  destroy(): void {
    this.destroyed = true;
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerup", this.handlePointerUp);
  }

  private syncSize(): { width: number; height: number } {
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(280, Math.round(rect.width || this.canvas.clientWidth || 640));
    const height = Math.max(170, Math.round(rect.height || this.canvas.clientHeight || 240));
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { width, height };
  }

  private render(): void {
    if (this.destroyed) {
      return;
    }
    const { width, height } = this.syncSize();
    const ctx = this.context;
    this.hitTargets.length = 0;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = this.palette.background;
    ctx.fillRect(0, 0, width, height);

    const panel = { x: 0.5, y: 0.5, width: width - 1, height: height - 1 };
    ctx.fillStyle = this.palette.panel;
    ctx.strokeStyle = this.palette.frame;
    ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
    ctx.strokeRect(panel.x, panel.y, panel.width, panel.height);

    ctx.fillStyle = this.palette.text;
    ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(this.view.title, 12, 22);
    ctx.fillStyle = this.palette.muted;
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(this.view.summary, 12, 40);

    const plot = { x: 70, y: 60, width: width - 102, height: height - 94 };
    if (this.view.renderMode === "heatmap") {
      this.drawGrid(plot);
      this.drawHeatmap(plot);
      this.drawHeatmapAxes(plot);
    } else {
      this.drawSurface3D(plot);
    }
  }

  private drawGrid(plot: Rect): void {
    const ctx = this.context;
    ctx.strokeStyle = this.palette.grid;
    ctx.lineWidth = 1;
    for (let index = 0; index <= 4; index += 1) {
      const y = plot.y + (plot.height / 4) * index;
      ctx.beginPath();
      ctx.moveTo(plot.x, y);
      ctx.lineTo(plot.x + plot.width, y);
      ctx.stroke();
    }
    for (let index = 0; index <= 6; index += 1) {
      const x = plot.x + (plot.width / 6) * index;
      ctx.beginPath();
      ctx.moveTo(x, plot.y);
      ctx.lineTo(x, plot.y + plot.height);
      ctx.stroke();
    }
  }

  private drawHeatmap(plot: Rect): void {
    const ctx = this.context;
    const { dataset } = this.view;
    const xValues = dataset.xValues;
    const yValues = dataset.yValues;
    if (xValues.length === 0 || yValues.length === 0 || dataset.zRange === null) {
      return;
    }

    const cellWidth = plot.width / xValues.length;
    const cellHeight = plot.height / yValues.length;
    const pointMap = new Map(
      dataset.points.map((point) => [`${String(point.xValue)}::${String(point.yValue)}`, point] as const),
    );

    for (let yIndex = 0; yIndex < yValues.length; yIndex += 1) {
      const yValue = yValues[yIndex]!;
      for (let xIndex = 0; xIndex < xValues.length; xIndex += 1) {
        const xValue = xValues[xIndex]!;
        const point = pointMap.get(`${String(xValue)}::${String(yValue)}`);
        const rect = {
          x: plot.x + xIndex * cellWidth + 2,
          y: plot.y + (yValues.length - 1 - yIndex) * cellHeight + 2,
          width: Math.max(8, cellWidth - 4),
          height: Math.max(8, cellHeight - 4),
        };

        this.context.fillStyle =
          point === undefined
            ? this.palette.emptyCell
            : heatColor(point.zValue, dataset.zRange.min, dataset.zRange.max);
        this.context.fillRect(rect.x, rect.y, rect.width, rect.height);

        if (point !== undefined) {
          if (point.runId === this.view.selectedRunId) {
            ctx.strokeStyle = this.palette.highlight;
            ctx.lineWidth = 2;
            ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
          } else {
            ctx.strokeStyle = this.palette.cellStroke;
            ctx.lineWidth = 1;
            ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
          }
          this.hitTargets.push({ kind: "heatmap-cell", rect, runId: point.runId });
        }
      }
    }
  }

  private drawHeatmapAxes(plot: Rect): void {
    const ctx = this.context;
    const { dataset } = this.view;
    const xValues = dataset.xValues;
    const yValues = dataset.yValues;
    if (xValues.length === 0 || yValues.length === 0) {
      return;
    }
    const cellWidth = plot.width / xValues.length;
    const cellHeight = plot.height / yValues.length;

    ctx.fillStyle = this.palette.muted;
    ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    xValues.forEach((value, index) => {
      const x = plot.x + index * cellWidth + cellWidth * 0.5;
      ctx.fillText(formatParam(value), x, plot.y + plot.height + 16);
    });

    ctx.textAlign = "right";
    yValues.forEach((value, index) => {
      const y = plot.y + (yValues.length - 1 - index) * cellHeight + cellHeight * 0.58;
      ctx.fillText(formatParam(value), plot.x - 8, y);
    });

    ctx.textAlign = "left";
    ctx.fillStyle = this.palette.text;
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(String(dataset.spec.xParam), plot.x, plot.y + plot.height + 34);
    ctx.save();
    ctx.translate(plot.x - 48, plot.y + plot.height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(String(dataset.spec.yParam), 0, 0);
    ctx.restore();

    if (dataset.zRange !== null) {
      ctx.fillStyle = this.palette.muted;
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(`z ${dataset.spec.zMetric}: ${dataset.zRange.min} -> ${dataset.zRange.max}`, plot.x + plot.width - 180, 22);
    }
  }

  private drawSurface3D(plot: Rect): void {
    const ctx = this.context;
    const { dataset } = this.view;
    const xValues = dataset.xValues;
    const yValues = dataset.yValues;
    const zRange = dataset.zRange;
    if (xValues.length === 0 || yValues.length === 0 || zRange === null) {
      return;
    }

    const pointMap = new Map(
      dataset.points.map((point) => [`${String(point.xValue)}::${String(point.yValue)}`, point] as const),
    );

    const coords = new Map<string, Point3D>();
    xValues.forEach((xValue, xIndex) => {
      yValues.forEach((yValue, yIndex) => {
        const point = pointMap.get(`${String(xValue)}::${String(yValue)}`);
        if (point === undefined) {
          return;
        }
        const xNormalized = xValues.length === 1 ? 0 : (xIndex / (xValues.length - 1)) * 2 - 1;
        const yNormalized = yValues.length === 1 ? 0 : (yIndex / (yValues.length - 1)) * 2 - 1;
        const zNormalized = surfaceYFromMetric(point.zValue, zRange);
        coords.set(point.runId, { x: xNormalized, y: zNormalized, z: yNormalized });
      });
    });

    const dataPoints = Array.from(coords.values());
    const scenePoints: Point3D[] = [
      ...dataPoints,
      { x: -1, y: -1.18, z: -1 },
      { x: 1, y: -1.18, z: -1 },
      { x: 1, y: -1.18, z: 1 },
      { x: -1, y: -1.18, z: 1 },
      { x: -1, y: 1.45, z: -1 },
      { x: 1, y: 1.45, z: -1 },
      { x: 1, y: 1.45, z: 1 },
      { x: -1, y: 1.45, z: 1 },
    ];
    const yValuesWorld = dataPoints.map((point) => point.y);
    const sceneTarget = {
      x: 0,
      y:
        yValuesWorld.length === 0
          ? 0
          : (Math.min(...yValuesWorld, -1.18) + Math.max(...yValuesWorld, 1.45)) * 0.5,
      z: 0,
    };
    const baseScale = Math.min(plot.width, plot.height) * 0.5;
    const rawBounds = projectSceneBounds(scenePoints, this.view.camera, plot, baseScale, sceneTarget);
    const frame: SceneFrame = {
      target: sceneTarget,
      scale: baseScale,
      offsetX: plot.x + plot.width * 0.5 - (rawBounds.minX + rawBounds.maxX) * 0.5,
      offsetY: plot.y + plot.height * 0.54 - (rawBounds.minY + rawBounds.maxY) * 0.5,
    };
    const showThresholdPlane = this.view.renderMode === "surface-zero-3d" && this.view.thresholdPlane !== null;
    const showSurfaceFill = this.view.renderMode === "surface-3d" || this.view.renderMode === "surface-zero-3d";
    const showWireframe = this.view.renderMode === "wireframe-3d" || showSurfaceFill;
    const showPoints = this.view.renderMode === "scatter-3d";
    const showSelectedPoint = this.view.selectedRunId !== null;

    this.draw3DBoundingBox(plot, frame);
    this.draw3DAxes(plot, frame);
    this.draw3DBaseGrid(plot, frame);
    this.draw3DFloorProjection(plot, frame, pointMap, xValues, yValues, zRange, this.view.thresholdPlane?.value ?? null);
    if (showThresholdPlane && this.view.thresholdPlane !== null) {
      this.draw3DThresholdPlane(plot, frame, zRange, this.view.thresholdPlane);
    }

    if (showSurfaceFill || showWireframe) {
      const triangles: Array<{ depth: number; polygon: ProjectedPoint[]; values: [number, number, number] }> = [];
      const pushTriangle = (
        first: ParameterSurfacePoint,
        second: ParameterSurfacePoint,
        third: ParameterSurfacePoint,
      ): void => {
        const va = createSurfaceVertex(coords.get(first.runId)!, this.view.camera, plot, frame);
        const vb = createSurfaceVertex(coords.get(second.runId)!, this.view.camera, plot, frame);
        const vc = createSurfaceVertex(coords.get(third.runId)!, this.view.camera, plot, frame);
        if (!surfaceTriangleFacesCamera(va, vb, vc)) {
          return;
        }
        if (!projectedTriangleIsReasonable(va.projected, vb.projected, vc.projected, plot)) {
          return;
        }
        triangles.push({
          depth: (va.projected.depth + vb.projected.depth + vc.projected.depth) / 3,
          polygon: [va.projected, vb.projected, vc.projected],
          values: [
            first.colorValue ?? first.zValue,
            second.colorValue ?? second.zValue,
            third.colorValue ?? third.zValue,
          ],
        });
      };
      for (let yIndex = 0; yIndex < yValues.length - 1; yIndex += 1) {
        for (let xIndex = 0; xIndex < xValues.length - 1; xIndex += 1) {
          const a = pointMap.get(`${String(xValues[xIndex])}::${String(yValues[yIndex])}`);
          const b = pointMap.get(`${String(xValues[xIndex + 1])}::${String(yValues[yIndex])}`);
          const c = pointMap.get(`${String(xValues[xIndex + 1])}::${String(yValues[yIndex + 1])}`);
          const d = pointMap.get(`${String(xValues[xIndex])}::${String(yValues[yIndex + 1])}`);
          if (a === undefined || b === undefined || c === undefined || d === undefined) {
            continue;
          }
          pushTriangle(a, b, c);
          pushTriangle(a, c, d);
        }
      }
      triangles.sort((left, right) => left.depth - right.depth);
      triangles.forEach((triangle) => {
        ctx.beginPath();
        ctx.moveTo(triangle.polygon[0]!.x, triangle.polygon[0]!.y);
        triangle.polygon.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
        ctx.closePath();
        if (showSurfaceFill) {
          ctx.fillStyle = surfaceFillColorFromVertices(
            triangle.values,
            (dataset.colorRange ?? zRange).min,
            (dataset.colorRange ?? zRange).max,
            dataset.spec.colorMetric ?? "topology",
          );
          ctx.fill();
        }
        const isWireframeOnly = this.view.renderMode === "wireframe-3d";
        ctx.strokeStyle = isWireframeOnly
          ? this.palette.wireStroke
          : surfaceStrokeColorFromVertices(
              triangle.values,
              (dataset.colorRange ?? zRange).min,
              (dataset.colorRange ?? zRange).max,
              dataset.spec.colorMetric ?? "topology",
            );
        ctx.lineWidth = isWireframeOnly ? 0.55 : showWireframe ? 0.7 : 0.45;
        ctx.stroke();
      });
    }

    const renderedPoints = dataset.points
      .map((point) => {
        const projected = projectPoint(coords.get(point.runId)!, this.view.camera, plot, frame);
        return { point, projected };
      })
      .sort((left, right) => left.projected.depth - right.projected.depth);

    renderedPoints.forEach(({ point, projected }) => {
      const showPoint = showPoints || showSurfaceFill || (showSelectedPoint && point.runId === this.view.selectedRunId);
      if (showPoint) {
        const radius = point.runId === this.view.selectedRunId ? 3.1 : showPoints ? 1.35 : 0.95;
        ctx.fillStyle =
          point.runId === this.view.selectedRunId
            ? pointColor(point, this.view)
            : this.palette.pointMuted;
        ctx.beginPath();
        ctx.arc(projected.x, projected.y, radius, 0, Math.PI * 2);
        ctx.fill();
        if (point.runId === this.view.selectedRunId) {
          ctx.strokeStyle = this.palette.highlight;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(projected.x, projected.y, radius + 2.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      this.hitTargets.push({
        kind: "surface-point",
        x: projected.x,
        y: projected.y,
        radius: point.runId === this.view.selectedRunId ? 8 : 6,
        runId: point.runId,
      });
    });

    ctx.fillStyle = this.palette.text;
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`${dataset.spec.xParam} / ${dataset.spec.yParam} / ${dataset.spec.zMetric}`, plot.x, plot.y + plot.height + 20);
    ctx.fillStyle = this.palette.muted;
    ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("Drag to rotate", plot.x + plot.width - 88, plot.y + plot.height + 20);
  }

  private draw3DBaseGrid(plot: Rect, frame: SceneFrame): void {
    const ctx = this.context;
    const gridLines = 5;
    ctx.strokeStyle = this.palette.grid;
    ctx.lineWidth = 1;

    for (let index = 0; index <= gridLines; index += 1) {
      const t = (index / gridLines) * 2 - 1;
      const a = projectPoint({ x: -1, y: -1.18, z: t }, this.view.camera, plot, frame);
      const b = projectPoint({ x: 1, y: -1.18, z: t }, this.view.camera, plot, frame);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    for (let index = 0; index <= gridLines; index += 1) {
      const t = (index / gridLines) * 2 - 1;
      const a = projectPoint({ x: t, y: -1.18, z: -1 }, this.view.camera, plot, frame);
      const b = projectPoint({ x: t, y: -1.18, z: 1 }, this.view.camera, plot, frame);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  private draw3DFloorProjection(
    plot: Rect,
    frame: SceneFrame,
    pointMap: Map<string, ParameterSurfacePoint>,
    xValues: readonly ParameterValue[],
    yValues: readonly ParameterValue[],
    zRange: { min: number; max: number },
    thresholdValue: number | null,
  ): void {
    const ctx = this.context;
    const contourLevels = Array.from({ length: 6 }, (_, index) =>
      zRange.min + ((index + 1) / 7) * (zRange.max - zRange.min),
    );
    const floorY = -1.18;
    const contourSegments: Array<{ start: ProjectedPoint; end: ProjectedPoint }> = [];

    const interpolateFloorPoint = (
      first: { value: number; x: number; z: number },
      second: { value: number; x: number; z: number },
      level: number,
    ): Point3D | null => {
      if ((level < first.value && level < second.value) || (level > first.value && level > second.value) || first.value === second.value) {
        return null;
      }
      const t = (level - first.value) / (second.value - first.value);
      if (t < 0 || t > 1) {
        return null;
      }
      return {
        x: first.x + (second.x - first.x) * t,
        y: floorY,
        z: first.z + (second.z - first.z) * t,
      };
    };

    for (let yIndex = 0; yIndex < yValues.length - 1; yIndex += 1) {
      for (let xIndex = 0; xIndex < xValues.length - 1; xIndex += 1) {
        const a = pointMap.get(`${String(xValues[xIndex])}::${String(yValues[yIndex])}`);
        const b = pointMap.get(`${String(xValues[xIndex + 1])}::${String(yValues[yIndex])}`);
        const c = pointMap.get(`${String(xValues[xIndex + 1])}::${String(yValues[yIndex + 1])}`);
        const d = pointMap.get(`${String(xValues[xIndex])}::${String(yValues[yIndex + 1])}`);
        if (a === undefined || b === undefined || c === undefined || d === undefined) {
          continue;
        }
        const x0 = xValues.length === 1 ? 0 : (xIndex / (xValues.length - 1)) * 2 - 1;
        const x1 = xValues.length === 1 ? 0 : ((xIndex + 1) / (xValues.length - 1)) * 2 - 1;
        const z0 = yValues.length === 1 ? 0 : (yIndex / (yValues.length - 1)) * 2 - 1;
        const z1 = yValues.length === 1 ? 0 : ((yIndex + 1) / (yValues.length - 1)) * 2 - 1;

        const pa = projectPoint({ x: x0, y: floorY, z: z0 }, this.view.camera, plot, frame);
        const pb = projectPoint({ x: x1, y: floorY, z: z0 }, this.view.camera, plot, frame);
        const pc = projectPoint({ x: x1, y: floorY, z: z1 }, this.view.camera, plot, frame);
        const pd = projectPoint({ x: x0, y: floorY, z: z1 }, this.view.camera, plot, frame);
        const avg = (a.zValue + b.zValue + c.zValue + d.zValue) / 4;

        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.lineTo(pc.x, pc.y);
        ctx.lineTo(pd.x, pd.y);
        ctx.closePath();
        ctx.fillStyle = rgbaString(performanceColorTriplet(avg, zRange.min, zRange.max), 0.18);
        ctx.fill();

        if (thresholdValue !== null && avg >= thresholdValue) {
          ctx.fillStyle = "rgba(74, 161, 96, 0.12)";
          ctx.fill();
        }

        const cellCorners = [
          { value: a.zValue, x: x0, z: z0 },
          { value: b.zValue, x: x1, z: z0 },
          { value: c.zValue, x: x1, z: z1 },
          { value: d.zValue, x: x0, z: z1 },
        ] as const;

        contourLevels.forEach((level) => {
          const hits = [
            interpolateFloorPoint(cellCorners[0], cellCorners[1], level),
            interpolateFloorPoint(cellCorners[1], cellCorners[2], level),
            interpolateFloorPoint(cellCorners[2], cellCorners[3], level),
            interpolateFloorPoint(cellCorners[3], cellCorners[0], level),
          ].filter((value): value is Point3D => value !== null);

          if (hits.length >= 2) {
            contourSegments.push({
              start: projectPoint(hits[0]!, this.view.camera, plot, frame),
              end: projectPoint(hits[1]!, this.view.camera, plot, frame),
            });
          }
          if (hits.length === 4) {
            contourSegments.push({
              start: projectPoint(hits[2]!, this.view.camera, plot, frame),
              end: projectPoint(hits[3]!, this.view.camera, plot, frame),
            });
          }
        });
      }
    }

    ctx.strokeStyle = this.palette.contourStroke;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 0.8;
    contourSegments.forEach((segment) => {
      ctx.beginPath();
      ctx.moveTo(segment.start.x, segment.start.y);
      ctx.lineTo(segment.end.x, segment.end.y);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  private draw3DThresholdPlane(
    plot: Rect,
    frame: SceneFrame,
    zRange: { min: number; max: number },
    thresholdPlane: OptimizationSurfaceView["thresholdPlane"],
  ): void {
    if (thresholdPlane === null) {
      return;
    }
    if (thresholdPlane.value < zRange.min || thresholdPlane.value > zRange.max) {
      return;
    }

    const ctx = this.context;
    const planeY = surfaceYFromMetric(thresholdPlane.value, zRange);
    const a = projectPoint({ x: -1, y: planeY, z: -1 }, this.view.camera, plot, frame);
    const b = projectPoint({ x: 1, y: planeY, z: -1 }, this.view.camera, plot, frame);
    const c = projectPoint({ x: 1, y: planeY, z: 1 }, this.view.camera, plot, frame);
    const d = projectPoint({ x: -1, y: planeY, z: 1 }, this.view.camera, plot, frame);

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = "rgba(92, 210, 235, 0.2)";
    ctx.fill();
    ctx.strokeStyle = "rgba(60, 152, 184, 0.32)";
    ctx.lineWidth = 0.8;
    ctx.stroke();

    const label = projectPoint({ x: -1.08, y: planeY, z: -1.08 }, this.view.camera, plot, frame);
    ctx.fillStyle = this.palette.text;
    ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(thresholdPlane.label, label.x - 12, label.y - 6);
  }

  private draw3DBoundingBox(plot: Rect, frame: SceneFrame): void {
    const ctx = this.context;
    const corners = {
      lbf: projectPoint({ x: -1, y: -1.18, z: -1 }, this.view.camera, plot, frame),
      rbf: projectPoint({ x: 1, y: -1.18, z: -1 }, this.view.camera, plot, frame),
      rbb: projectPoint({ x: 1, y: -1.18, z: 1 }, this.view.camera, plot, frame),
      lbb: projectPoint({ x: -1, y: -1.18, z: 1 }, this.view.camera, plot, frame),
      ltf: projectPoint({ x: -1, y: 1.45, z: -1 }, this.view.camera, plot, frame),
      rtf: projectPoint({ x: 1, y: 1.45, z: -1 }, this.view.camera, plot, frame),
      rtb: projectPoint({ x: 1, y: 1.45, z: 1 }, this.view.camera, plot, frame),
      ltb: projectPoint({ x: -1, y: 1.45, z: 1 }, this.view.camera, plot, frame),
    };
    const edges: Array<{ start: ProjectedPoint; end: ProjectedPoint; depth: number; primary: boolean }> = [
      [corners.lbf, corners.rbf],
      [corners.rbf, corners.rbb],
      [corners.rbb, corners.lbb],
      [corners.lbb, corners.lbf],
      [corners.ltf, corners.rtf],
      [corners.rtf, corners.rtb],
      [corners.rtb, corners.ltb],
      [corners.ltb, corners.ltf],
      [corners.lbf, corners.ltf],
      [corners.rbf, corners.rtf],
      [corners.rbb, corners.rtb],
      [corners.lbb, corners.ltb],
    ].map(([start, end], index) => ({
      start,
      end,
      depth: (start.depth + end.depth) / 2,
      primary: index < 4 || (index >= 8 && index < 10),
    }));

    edges
      .sort((left, right) => left.depth - right.depth)
      .forEach((edge) => {
      ctx.strokeStyle = this.palette.frame;
      ctx.globalAlpha = edge.depth > 0 ? 0.38 : edge.primary ? 0.92 : 0.65;
      ctx.lineWidth = edge.depth > 0 ? 0.75 : edge.primary ? 1.15 : 0.95;
      ctx.beginPath();
      ctx.moveTo(edge.start.x, edge.start.y);
      ctx.lineTo(edge.end.x, edge.end.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
  }

  private draw3DAxes(plot: Rect, frame: SceneFrame): void {
    const ctx = this.context;
    const origin = projectPoint({ x: -1.15, y: -1.18, z: -1.15 }, this.view.camera, plot, frame);
    const xAxis = projectPoint({ x: 1.28, y: -1.18, z: -1.15 }, this.view.camera, plot, frame);
    const yAxis = projectPoint({ x: -1.15, y: 1.38, z: -1.15 }, this.view.camera, plot, frame);
    const zAxis = projectPoint({ x: -1.15, y: -1.18, z: 1.28 }, this.view.camera, plot, frame);

    ctx.strokeStyle = this.palette.axis;
    ctx.lineWidth = 1.2;
    [xAxis, yAxis, zAxis].forEach((target) => {
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
    });

    ctx.fillStyle = this.palette.muted;
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`X ${this.view.dataset.spec.xParam}`, xAxis.x + 6, xAxis.y + 2);
    ctx.fillText(`Z ${this.view.dataset.spec.zMetric}`, yAxis.x + 6, yAxis.y - 4);
    ctx.fillText(`Y ${this.view.dataset.spec.yParam}`, zAxis.x + 6, zAxis.y + 2);

    this.draw3DAxisTicks(plot, frame);
  }

  private draw3DAxisTicks(plot: Rect, frame: SceneFrame): void {
    const ctx = this.context;
    const { dataset } = this.view;
    const xValues = dataset.xValues;
    const yValues = dataset.yValues;
    const zRange = dataset.zRange;
    if (xValues.length < 2 || yValues.length < 2 || zRange === null) {
      return;
    }

    ctx.strokeStyle = this.palette.frame;
    ctx.fillStyle = this.palette.muted;
    ctx.font = "9px ui-monospace, SFMono-Regular, Menlo, monospace";

    const xTickValues = [xValues[0]!, xValues[Math.floor(xValues.length / 2)]!, xValues[xValues.length - 1]!];
    xTickValues.forEach((value, index) => {
      const t = index / Math.max(xTickValues.length - 1, 1);
      const anchor = projectPoint({ x: -1 + t * 2, y: -1.18, z: -1.15 }, this.view.camera, plot, frame);
      const normal = projectPoint({ x: -1 + t * 2, y: -1.1, z: -1.15 }, this.view.camera, plot, frame);
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(normal.x, normal.y);
      ctx.stroke();
      ctx.fillText(formatParam(value), normal.x + 4, normal.y + 8);
    });

    const yTickValues = [yValues[0]!, yValues[Math.floor(yValues.length / 2)]!, yValues[yValues.length - 1]!];
    yTickValues.forEach((value, index) => {
      const t = index / Math.max(yTickValues.length - 1, 1);
      const anchor = projectPoint({ x: -1.15, y: -1.18, z: -1 + t * 2 }, this.view.camera, plot, frame);
      const normal = projectPoint({ x: -1.07, y: -1.18, z: -1 + t * 2 }, this.view.camera, plot, frame);
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(normal.x, normal.y);
      ctx.stroke();
      ctx.fillText(formatParam(value), normal.x + 4, normal.y + 8);
    });

    const zTickValues = [zRange.min, (zRange.min + zRange.max) / 2, zRange.max];
    zTickValues.forEach((value, index) => {
      const t = index / Math.max(zTickValues.length - 1, 1);
      const anchor = projectPoint({ x: -1.15, y: -1 + t * 2.3, z: -1.15 }, this.view.camera, plot, frame);
      const normal = projectPoint({ x: -1.05, y: -1 + t * 2.3, z: -1.15 }, this.view.camera, plot, frame);
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(normal.x, normal.y);
      ctx.stroke();
      ctx.fillText(formatAxisNumber(value), normal.x + 4, normal.y + 4);
    });
  }

  private onPointerDown(event: PointerEvent): void {
    const point = this.toCanvasPoint(event);
    if (this.view.renderMode !== "heatmap") {
      this.dragStart = {
        x: point.x,
        y: point.y,
        camera: { ...this.view.camera },
        moved: false,
      };
      this.canvas.setPointerCapture(event.pointerId);
      return;
    }

    const hit = this.hitTargets.find(
      (entry) => entry.kind === "heatmap-cell" && pointInRect(point.x, point.y, entry.rect),
    );
    if (hit !== undefined) {
      this.selectRun(hit.runId);
    }
  }

  private onPointerMove(event: PointerEvent): void {
    const point = this.toCanvasPoint(event);
    if (this.dragStart !== null && this.view.renderMode !== "heatmap") {
      const dx = point.x - this.dragStart.x;
      const dy = point.y - this.dragStart.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        this.dragStart.moved = true;
      }
      const nextCamera = {
        yaw: this.dragStart.camera.yaw + dx * 0.012,
        pitch: clamp(this.dragStart.camera.pitch - dy * 0.01, 0.18, 1.25),
      };
      this.view = {
        ...this.view,
        camera: nextCamera,
      };
      this.updateCamera?.(nextCamera);
      this.render();
      this.canvas.style.cursor = "grabbing";
      return;
    }

    const hit = this.hitTargets.find((entry) =>
      entry.kind === "heatmap-cell"
        ? pointInRect(point.x, point.y, entry.rect)
        : pointInCircle(point.x, point.y, entry.x, entry.y, entry.radius),
    );
    this.canvas.style.cursor = hit === undefined ? (this.view.renderMode === "heatmap" ? "default" : "grab") : "pointer";
  }

  private onPointerUp(event: PointerEvent): void {
    const point = this.toCanvasPoint(event);
    if (this.view.renderMode !== "heatmap" && this.dragStart !== null) {
      const wasMoved = this.dragStart.moved;
      this.dragStart = null;
      this.canvas.releasePointerCapture(event.pointerId);
      if (wasMoved) {
        this.canvas.style.cursor = "grab";
        return;
      }
      const hit = this.hitTargets.find(
        (entry) => entry.kind === "surface-point" && pointInCircle(point.x, point.y, entry.x, entry.y, entry.radius),
      );
      if (hit !== undefined) {
        this.selectRun(hit.runId);
      }
      return;
    }
  }

  private toCanvasPoint(event: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }
}
