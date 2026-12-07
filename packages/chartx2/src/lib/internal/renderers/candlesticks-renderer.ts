import type { Coordinate } from "../model";

export type CandlestickItem = {
  x: Coordinate;
  openY: Coordinate;
  highY: Coordinate;
  lowY: Coordinate;
  closeY: Coordinate;
  isUp: boolean;
  bodyWidth?: number;
  overrideColor?: string;
};

export type CandlesticksRendererData = {
  items: CandlestickItem[];
  barWidth: number;
  upColor: string;
  downColor: string;
  wickColor: string;
  bodyMode?: "filled" | "hollow";
};

export class CandlesticksRenderer {
  public draw(
    context: CanvasRenderingContext2D,
    data: CandlesticksRendererData,
  ): void {
    const items = data.items;
    const count = items.length;
    if (count === 0) {
      return;
    }

    const bodyMode = data.bodyMode ?? "filled";
    const defaultBodyWidth = Math.max(3, Math.floor(data.barWidth));

    // Pass 1: batch all wicks into a single Canvas2D path.
    if (data.wickColor !== "rgba(0, 0, 0, 0)" && data.wickColor !== "transparent") {
      context.strokeStyle = data.wickColor;
      context.lineWidth = 1;
      context.beginPath();
      for (let i = 0; i < count; i += 1) {
        const item = items[i]!;
        const x = Math.round(item.x) + 0.5;
        context.moveTo(x, Math.round(item.highY) + 0.5);
        context.lineTo(x, Math.round(item.lowY) + 0.5);
      }
      context.stroke();
    }

    // Pass 2: draw up-candle bodies with a single style assignment.
    if (bodyMode === "hollow") {
      context.strokeStyle = data.upColor;
      context.lineWidth = 1;
      for (let i = 0; i < count; i += 1) {
        const item = items[i]!;
        if (!item.isUp || item.overrideColor !== undefined) continue;
        const bodyTop = Math.min(item.openY, item.closeY);
        const bodyHeight = Math.max(1, Math.max(item.openY, item.closeY) - bodyTop);
        const bodyWidth = item.bodyWidth !== undefined ? Math.max(3, Math.floor(item.bodyWidth)) : defaultBodyWidth;
        const x = Math.round(item.x);
        context.strokeRect(
          Math.round(x - bodyWidth / 2) + 0.5,
          Math.round(bodyTop) + 0.5,
          Math.max(1, bodyWidth - 1),
          Math.max(1, Math.round(bodyHeight) - 1),
        );
      }
    } else {
      context.fillStyle = data.upColor;
      for (let i = 0; i < count; i += 1) {
        const item = items[i]!;
        if (!item.isUp || item.overrideColor !== undefined) continue;
        const bodyTop = Math.min(item.openY, item.closeY);
        const bodyHeight = Math.max(1, Math.max(item.openY, item.closeY) - bodyTop);
        const bodyWidth = item.bodyWidth !== undefined ? Math.max(3, Math.floor(item.bodyWidth)) : defaultBodyWidth;
        const x = Math.round(item.x);
        context.fillRect(
          Math.round(x - bodyWidth / 2),
          Math.round(bodyTop),
          bodyWidth,
          Math.round(bodyHeight),
        );
      }
    }

    // Pass 3: draw down-candle bodies with a single style assignment.
    context.fillStyle = data.downColor;
    for (let i = 0; i < count; i += 1) {
      const item = items[i]!;
      if (item.isUp || item.overrideColor !== undefined) continue;
      const bodyTop = Math.min(item.openY, item.closeY);
      const bodyHeight = Math.max(1, Math.max(item.openY, item.closeY) - bodyTop);
      const bodyWidth = item.bodyWidth !== undefined ? Math.max(3, Math.floor(item.bodyWidth)) : defaultBodyWidth;
      const x = Math.round(item.x);
      context.fillRect(
        Math.round(x - bodyWidth / 2),
        Math.round(bodyTop),
        bodyWidth,
        Math.round(bodyHeight),
      );
    }

    // Pass 4: strategy/indicator per-bar override colors (`barcolor`).
    for (let i = 0; i < count; i += 1) {
      const item = items[i]!;
      if (item.overrideColor === undefined) continue;
      const bodyTop = Math.min(item.openY, item.closeY);
      const bodyHeight = Math.max(1, Math.max(item.openY, item.closeY) - bodyTop);
      const bodyWidth = item.bodyWidth !== undefined ? Math.max(3, Math.floor(item.bodyWidth)) : defaultBodyWidth;
      const x = Math.round(item.x);
      context.fillStyle = item.overrideColor;
      context.fillRect(
        Math.round(x - bodyWidth / 2),
        Math.round(bodyTop),
        bodyWidth,
        Math.round(bodyHeight),
      );
    }
  }
}
