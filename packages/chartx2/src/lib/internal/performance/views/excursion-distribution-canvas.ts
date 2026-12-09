import type { StrategyTesterExcursionPoint } from "../../../public/strategy-tester";
import {
  DEFAULT_CHARTX_VISUAL_THEME,
  type ChartxLocale,
  type ChartxVisualTheme,
} from "../../../visual-theme";

export type ExcursionViewMode = "mae" | "mfe" | "histogram" | "split";

export interface PnlHistogramBin {
  from: number;
  to: number;
  count: number;
  sign: "positive" | "negative" | "mixed";
}

export interface PnlDistributionSummary {
  bins: readonly PnlHistogramBin[];
  mean: number;
  median: number;
  min: number;
  max: number;
}

export function buildExcursionPnlDistribution(
  points: readonly StrategyTesterExcursionPoint[],
  requestedBins?: number,
): PnlDistributionSummary {
  if (points.length === 0) {
    return { bins: [], mean: 0, median: 0, min: 0, max: 0 };
  }
  const values = points.map((pt) => pt.pnl).filter(Number.isFinite).sort((a, b) => a - b);
  if (values.length === 0) {
    return { bins: [], mean: 0, median: 0, min: 0, max: 0 };
  }
  const min = values[0]!;
  const max = values[values.length - 1]!;
  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = sum / values.length;
  const mid = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 1
      ? values[mid]!
      : (values[mid - 1]! + values[mid]!) / 2;

  const sturges = Math.ceil(Math.log2(values.length) + 1);
  const binCount = Math.max(4, Math.min(16, requestedBins ?? Math.max(6, sturges)));
  if (Math.abs(max - min) < 1e-9) {
    const sign: PnlHistogramBin["sign"] = min > 0 ? "positive" : min < 0 ? "negative" : "mixed";
    return {
      bins: [{ from: min - 0.5, to: max + 0.5, count: values.length, sign }],
      mean,
      median,
      min,
      max,
    };
  }

  const width = (max - min) / binCount;
  const counts = new Array<number>(binCount).fill(0);
  for (const v of values) {
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor((v - min) / width)));
    counts[idx]! += 1;
  }
  const bins: PnlHistogramBin[] = counts.map((count, idx) => {
    const from = min + idx * width;
    const to = idx === binCount - 1 ? max : min + (idx + 1) * width;
    const sign: PnlHistogramBin["sign"] =
      to <= 0 ? "negative" : from >= 0 ? "positive" : "mixed";
    return { from, to, count, sign };
  });

  return { bins, mean, median, min, max };
}

type Rect = { x: number; y: number; width: number; height: number };

type ScatterHitTarget = {
  x: number;
  y: number;
  radius: number;
  point: StrategyTesterExcursionPoint;
};

export interface ExcursionCanvasOptions {
  mode: ExcursionViewMode;
  points: readonly StrategyTesterExcursionPoint[];
  selectedTradeId: string | null;
  theme?: ChartxVisualTheme;
  locale?: ChartxLocale;
  currencySymbol?: string;
}

function formatCompactMoney(value: number, currencySymbol: string): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}${currencySymbol}${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 10_000) {
    return `${sign}${currencySymbol}${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}${currencySymbol}${Math.round(abs).toLocaleString()}`;
}

export class ExcursionDistributionCanvas {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;
  private readonly hitTargets: ScatterHitTarget[] = [];
  private hovered: ScatterHitTarget | null = null;
  private options: Required<ExcursionCanvasOptions>;
  private destroyed = false;

  private readonly handlePointerMove = (ev: PointerEvent) => this.onPointerMove(ev);
  private readonly handlePointerLeave = () => {
    if (this.hovered !== null) {
      this.hovered = null;
      this.canvas.style.cursor = "default";
      this.render();
    }
  };
  private readonly handlePointerDown = (ev: PointerEvent) => this.onPointerDown(ev);

  constructor(
    private readonly canvas: HTMLCanvasElement,
    initial: ExcursionCanvasOptions,
    private readonly onSelectPoint: (point: StrategyTesterExcursionPoint) => void,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable");
    }
    this.ctx = ctx;
    this.options = {
      mode: initial.mode,
      points: initial.points,
      selectedTradeId: initial.selectedTradeId,
      theme: initial.theme ?? DEFAULT_CHARTX_VISUAL_THEME,
      locale: initial.locale ?? "zh-CN",
      currencySymbol: initial.currencySymbol ?? "¥",
    };
    this.resizeObserver = new ResizeObserver(() => this.render());
    this.resizeObserver.observe(canvas);
    canvas.addEventListener("pointermove", this.handlePointerMove);
    canvas.addEventListener("pointerleave", this.handlePointerLeave);
    canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.render();
  }

  update(next: ExcursionCanvasOptions): void {
    this.options = {
      mode: next.mode,
      points: next.points,
      selectedTradeId: next.selectedTradeId,
      theme: next.theme ?? DEFAULT_CHARTX_VISUAL_THEME,
      locale: next.locale ?? "zh-CN",
      currencySymbol: next.currencySymbol ?? "¥",
    };
    this.render();
  }

  destroy(): void {
    this.destroyed = true;
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerleave", this.handlePointerLeave);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
  }

  private syncSize(): { width: number; height: number } {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(220, Math.round(rect.width || this.canvas.clientWidth || 360));
    const height = Math.max(150, Math.round(rect.height || this.canvas.clientHeight || 190));
    const pxW = Math.round(width * dpr);
    const pxH = Math.round(height * dpr);
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height };
  }

  private render(): void {
    if (this.destroyed) {
      return;
    }
    const { width, height } = this.syncSize();
    const { theme, mode } = this.options;
    const ctx = this.ctx;
    this.hitTargets.length = 0;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = theme.colors.surface;
    ctx.fillRect(0, 0, width, height);

    if (mode === "split" && width >= 620) {
      const gap = 8;
      const cellW = (width - gap * 2) / 3;
      this.drawScatter({ x: 0, y: 0, width: cellW, height }, "mae");
      this.drawScatter({ x: cellW + gap, y: 0, width: cellW, height }, "mfe");
      this.drawHistogram({ x: (cellW + gap) * 2, y: 0, width: cellW, height });
    } else if (mode === "split") {
      const gap = 6;
      const halfW = (width - gap) / 2;
      const topH = Math.round(height * 0.54);
      this.drawScatter({ x: 0, y: 0, width: halfW, height: topH }, "mae");
      this.drawScatter({ x: halfW + gap, y: 0, width: halfW, height: topH }, "mfe");
      this.drawHistogram({ x: 0, y: topH + gap, width, height: height - topH - gap });
    } else if (mode === "histogram") {
      this.drawHistogram({ x: 0, y: 0, width, height });
    } else {
      this.drawScatter({ x: 0, y: 0, width, height }, mode);
    }

    if (this.hovered) {
      this.drawHoverTooltip(this.hovered, width, height);
    }
  }

  private drawFrame(rect: Rect, title: string): Rect {
    const { theme } = this.options;
    const ctx = this.ctx;
    ctx.fillStyle = theme.colors.paneSurface;
    ctx.strokeStyle = theme.colors.border;
    ctx.lineWidth = 1;
    ctx.fillRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
    ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);

    ctx.fillStyle = theme.colors.mutedText;
    ctx.font = `600 10px ${theme.typography.uiFont}`;
    ctx.textAlign = "left";
    ctx.fillText(title, rect.x + 8, rect.y + 14);

    return {
      x: rect.x + 42,
      y: rect.y + 22,
      width: Math.max(40, rect.width - 52),
      height: Math.max(40, rect.height - 40),
    };
  }

  private drawGrid(plot: Rect): void {
    const { theme } = this.options;
    const ctx = this.ctx;
    ctx.strokeStyle = theme.colors.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i += 1) {
      const y = plot.y + (plot.height / 3) * i;
      ctx.beginPath();
      ctx.moveTo(plot.x, y);
      ctx.lineTo(plot.x + plot.width, y);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i += 1) {
      const x = plot.x + (plot.width / 3) * i;
      ctx.beginPath();
      ctx.moveTo(x, plot.y);
      ctx.lineTo(x, plot.y + plot.height);
      ctx.stroke();
    }
  }

  private drawScatter(rect: Rect, kind: "mae" | "mfe"): void {
    const { points, theme, locale, currencySymbol, selectedTradeId } = this.options;
    const isEn = locale === "en-US";
    const title =
      kind === "mae"
        ? isEn
          ? "MAE (|Adverse|) vs Realized P&L"
          : "MAE (最大浮亏绝对值) vs 平仓盈亏"
        : isEn
          ? "MFE (Favorable) vs Realized P&L"
          : "MFE (最大浮盈) vs 平仓盈亏";
    const plot = this.drawFrame(rect, title);
    this.drawGrid(plot);
    if (points.length === 0) {
      return;
    }

    const xs = points.map((pt) =>
      kind === "mae" ? Math.abs(pt.maeAmount) : Math.max(0, pt.mfeAmount),
    );
    const ys = points.map((pt) => pt.pnl);
    const maxX = Math.max(1, ...xs) * 1.06;
    const minY = Math.min(0, ...ys) * 1.08;
    const maxY = Math.max(0, ...ys) * 1.08;
    const spanY = Math.max(1, maxY - minY);

    const xFor = (v: number) => plot.x + (Math.max(0, v) / maxX) * plot.width;
    const yFor = (v: number) => plot.y + plot.height - ((v - minY) / spanY) * plot.height;
    const ctx = this.ctx;

    // Zero P&L reference line
    const zeroY = yFor(0);
    if (zeroY >= plot.y && zeroY <= plot.y + plot.height) {
      ctx.strokeStyle = theme.colors.crosshair;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(plot.x, zeroY);
      ctx.lineTo(plot.x + plot.width, zeroY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 1:1 boundary reference line (P&L = -|MAE| for MAE; P&L = +MFE 100% capture for MFE)
    const diagEndVal = kind === "mae" ? Math.max(minY, -maxX) : Math.min(maxY, maxX);
    const diagEndX = Math.abs(diagEndVal);
    if (diagEndX > 0) {
      ctx.strokeStyle = theme.colors.border;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xFor(0), yFor(0));
      ctx.lineTo(xFor(diagEndX), yFor(diagEndVal));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Scatter points (Long = circle, Short = diamond)
    for (let i = 0; i < points.length; i += 1) {
      const pt = points[i]!;
      const px = xFor(xs[i]!);
      const py = yFor(pt.pnl);
      const isSelected = pt.tradeId === selectedTradeId;
      const isHovered = this.hovered?.point.tradeId === pt.tradeId;
      const radius = isSelected || isHovered ? 5 : 3.4;
      const color = pt.pnl >= 0 ? theme.colors.positive : theme.colors.negative;

      ctx.fillStyle = color;
      ctx.globalAlpha = isSelected || isHovered ? 1 : 0.78;
      ctx.beginPath();
      if (pt.side === "short") {
        ctx.moveTo(px, py - radius);
        ctx.lineTo(px + radius, py);
        ctx.lineTo(px, py + radius);
        ctx.lineTo(px - radius, py);
        ctx.closePath();
      } else {
        ctx.arc(px, py, radius, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalAlpha = 1;

      if (isSelected || isHovered) {
        ctx.strokeStyle = theme.colors.focus;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      this.hitTargets.push({ x: px, y: py, radius: 10, point: pt });
    }

    // Axis labels
    ctx.fillStyle = theme.colors.axisText;
    ctx.font = `10px ${theme.typography.numericFont}`;
    ctx.textAlign = "right";
    ctx.fillText(formatCompactMoney(maxY, currencySymbol), plot.x - 4, plot.y + 8);
    ctx.fillText(formatCompactMoney(minY, currencySymbol), plot.x - 4, plot.y + plot.height);
    ctx.textAlign = "left";
    ctx.fillText("0", plot.x, plot.y + plot.height + 13);
    ctx.textAlign = "right";
    ctx.fillText(
      formatCompactMoney(maxX, currencySymbol),
      plot.x + plot.width,
      plot.y + plot.height + 13,
    );
  }

  private drawHistogram(rect: Rect): void {
    const { points, theme, locale, currencySymbol } = this.options;
    const isEn = locale === "en-US";
    const dist = buildExcursionPnlDistribution(points);
    const title = isEn
      ? `P&L Distribution (μ ${formatCompactMoney(dist.mean, currencySymbol)})`
      : `盈亏分布 (均值 ${formatCompactMoney(dist.mean, currencySymbol)})`;
    const plot = this.drawFrame(rect, title);
    this.drawGrid(plot);
    if (dist.bins.length === 0) {
      return;
    }

    const ctx = this.ctx;
    const maxCount = Math.max(1, ...dist.bins.map((b) => b.count));
    const gap = 3;
    const barW = Math.max(
      3,
      (plot.width - gap * Math.max(0, dist.bins.length - 1)) / dist.bins.length,
    );

    dist.bins.forEach((bin, idx) => {
      const h = (bin.count / maxCount) * plot.height;
      const bx = plot.x + idx * (barW + gap);
      const by = plot.y + plot.height - h;
      ctx.fillStyle =
        bin.sign === "positive"
          ? theme.colors.positive
          : bin.sign === "negative"
            ? theme.colors.negative
            : theme.colors.secondarySeries;
      ctx.globalAlpha = 0.82;
      ctx.fillRect(bx, by, barW, Math.max(1, h));
      ctx.globalAlpha = 1;
    });

    // Mean marker
    const span = Math.max(1, dist.max - dist.min);
    const meanX = plot.x + ((dist.mean - dist.min) / span) * plot.width;
    if (Number.isFinite(meanX) && meanX >= plot.x && meanX <= plot.x + plot.width) {
      ctx.strokeStyle = theme.colors.primarySeries;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(meanX, plot.y);
      ctx.lineTo(meanX, plot.y + plot.height);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = theme.colors.axisText;
    ctx.font = `10px ${theme.typography.numericFont}`;
    ctx.textAlign = "right";
    ctx.fillText(`${maxCount}`, plot.x - 4, plot.y + 8);
    ctx.textAlign = "left";
    ctx.fillText(formatCompactMoney(dist.min, currencySymbol), plot.x, plot.y + plot.height + 13);
    ctx.textAlign = "right";
    ctx.fillText(
      formatCompactMoney(dist.max, currencySymbol),
      plot.x + plot.width,
      plot.y + plot.height + 13,
    );
  }

  private drawHoverTooltip(target: ScatterHitTarget, width: number, height: number): void {
    const { theme, currencySymbol, locale } = this.options;
    const isEn = locale === "en-US";
    const pt = target.point;
    const ctx = this.ctx;
    const line1 = pt.label ?? pt.tradeId;
    const line2 = `${isEn ? "P&L" : "盈亏"} ${formatCompactMoney(pt.pnl, currencySymbol)} · MAE ${formatCompactMoney(pt.maeAmount, currencySymbol)} · MFE ${formatCompactMoney(pt.mfeAmount, currencySymbol)}`;

    ctx.font = `600 10px ${theme.typography.numericFont}`;
    const boxW = Math.min(width - 12, Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 14);
    const boxH = 32;
    const bx = Math.max(6, Math.min(width - boxW - 6, target.x + 10));
    const by = Math.max(6, Math.min(height - boxH - 6, target.y - boxH - 6));

    ctx.fillStyle = theme.colors.elevatedSurface;
    ctx.strokeStyle = theme.colors.focus;
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.fillStyle = theme.colors.text;
    ctx.textAlign = "left";
    ctx.fillText(line1, bx + 6, by + 12);
    ctx.fillStyle = pt.pnl >= 0 ? theme.colors.positive : theme.colors.negative;
    ctx.fillText(line2, bx + 6, by + 25);
  }

  private findHit(ev: PointerEvent): ScatterHitTarget | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    let best: ScatterHitTarget | null = null;
    let bestDistSq = Infinity;
    for (const target of this.hitTargets) {
      const dx = x - target.x;
      const dy = y - target.y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= target.radius * target.radius && distSq < bestDistSq) {
        best = target;
        bestDistSq = distSq;
      }
    }
    return best;
  }

  private onPointerMove(ev: PointerEvent): void {
    const hit = this.findHit(ev);
    if (hit?.point.tradeId !== this.hovered?.point.tradeId) {
      this.hovered = hit;
      this.canvas.style.cursor = hit ? "pointer" : "default";
      this.render();
    }
  }

  private onPointerDown(ev: PointerEvent): void {
    const hit = this.findHit(ev);
    if (hit) {
      this.onSelectPoint(hit.point);
    }
  }
}
