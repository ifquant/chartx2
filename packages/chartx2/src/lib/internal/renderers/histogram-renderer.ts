import type { Coordinate } from "../model";

export type HistogramItem = {
  x: Coordinate;
  valueY: Coordinate;
  baseY: Coordinate;
  isUp: boolean;
  color?: string;
};

export type HistogramRendererData = {
  items: HistogramItem[];
  barWidth: number;
  upColor: string;
  downColor: string;
};

export class HistogramRenderer {
  public draw(context: CanvasRenderingContext2D, data: HistogramRendererData): void {
    const items = data.items;
    const count = items.length;
    if (count === 0) {
      return;
    }

    const bodyWidth = Math.max(2, Math.floor(data.barWidth));
    const halfWidth = bodyWidth / 2;
    let hasCustomColors = false;

    // Pass 1: default up-color bars.
    context.fillStyle = data.upColor;
    for (let i = 0; i < count; i += 1) {
      const item = items[i]!;
      if (item.color !== undefined) {
        hasCustomColors = true;
        continue;
      }
      if (!item.isUp) continue;
      const top = Math.min(item.valueY, item.baseY);
      const height = Math.max(1, Math.max(item.valueY, item.baseY) - top);
      context.fillRect(Math.round(item.x - halfWidth), Math.round(top), bodyWidth, Math.round(height));
    }

    // Pass 2: default down-color bars.
    context.fillStyle = data.downColor;
    for (let i = 0; i < count; i += 1) {
      const item = items[i]!;
      if (item.color !== undefined || item.isUp) continue;
      const top = Math.min(item.valueY, item.baseY);
      const height = Math.max(1, Math.max(item.valueY, item.baseY) - top);
      context.fillRect(Math.round(item.x - halfWidth), Math.round(top), bodyWidth, Math.round(height));
    }

    // Pass 3: custom-color overrides (if any), minimizing fillStyle switches.
    if (hasCustomColors) {
      let currentColor = data.downColor;
      for (let i = 0; i < count; i += 1) {
        const item = items[i]!;
        if (item.color === undefined) continue;
        if (item.color !== currentColor) {
          currentColor = item.color;
          context.fillStyle = currentColor;
        }
        const top = Math.min(item.valueY, item.baseY);
        const height = Math.max(1, Math.max(item.valueY, item.baseY) - top);
        context.fillRect(Math.round(item.x - halfWidth), Math.round(top), bodyWidth, Math.round(height));
      }
    }
  }
}
