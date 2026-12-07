import type { Coordinate } from "../model";

export type BarItem = {
  x: Coordinate;
  openY: Coordinate;
  highY: Coordinate;
  lowY: Coordinate;
  closeY: Coordinate;
  isUp: boolean;
  overrideColor?: string;
};

export type BarRendererData = {
  items: BarItem[];
  barWidth: number;
  upColor: string;
  downColor: string;
  mode?: "bars" | "hlc-bars" | "high-low";
};

export class BarRenderer {
  public draw(context: CanvasRenderingContext2D, data: BarRendererData): void {
    const items = data.items;
    const count = items.length;
    if (count === 0) {
      return;
    }

    const tickWidth = Math.max(3, Math.floor(data.barWidth / 2));
    const mode = data.mode ?? "bars";

    context.save();
    context.lineWidth = 1;

    for (const isUpBucket of [true, false]) {
      context.strokeStyle = isUpBucket ? data.upColor : data.downColor;
      context.beginPath();
      let drawn = false;
      for (let i = 0; i < count; i += 1) {
        const item = items[i]!;
        if (item.isUp !== isUpBucket || item.overrideColor !== undefined) continue;
        drawn = true;
        const x = Math.round(item.x) + 0.5;
        const openX = x - tickWidth;
        const closeX = x + tickWidth;
        context.moveTo(x, Math.round(item.highY) + 0.5);
        context.lineTo(x, Math.round(item.lowY) + 0.5);
        if (mode === "bars") {
          const openY = Math.round(item.openY) + 0.5;
          context.moveTo(openX, openY);
          context.lineTo(x, openY);
        }
        if (mode !== "high-low") {
          const closeY = Math.round(item.closeY) + 0.5;
          context.moveTo(x, closeY);
          context.lineTo(closeX, closeY);
        }
      }
      if (drawn) {
        context.stroke();
      }
    }

    for (let i = 0; i < count; i += 1) {
      const item = items[i]!;
      if (item.overrideColor === undefined) continue;
      context.strokeStyle = item.overrideColor;
      context.beginPath();
      const x = Math.round(item.x) + 0.5;
      const openX = x - tickWidth;
      const closeX = x + tickWidth;
      context.moveTo(x, Math.round(item.highY) + 0.5);
      context.lineTo(x, Math.round(item.lowY) + 0.5);
      if (mode === "bars") {
        const openY = Math.round(item.openY) + 0.5;
        context.moveTo(openX, openY);
        context.lineTo(x, openY);
      }
      if (mode !== "high-low") {
        const closeY = Math.round(item.closeY) + 0.5;
        context.moveTo(x, closeY);
        context.lineTo(closeX, closeY);
      }
      context.stroke();
    }

    context.restore();
  }
}
