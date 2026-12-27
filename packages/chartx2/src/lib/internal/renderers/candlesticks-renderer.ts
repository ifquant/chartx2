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
  upWickColor?: string;
  downWickColor?: string;
  matchBodyWickColor?: boolean;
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
    const showWicks = data.wickColor !== "rgba(0, 0, 0, 0)" && data.wickColor !== "transparent";
    const matchWicks =
      data.matchBodyWickColor === true ||
      data.wickColor === "match" ||
      data.upWickColor !== undefined ||
      data.downWickColor !== undefined;

    // Pass 1: draw wicks (batched by color for TradingView-grade matched silhouette and minimal stroke calls).
    if (showWicks) {
      context.lineWidth = 1;
      if (matchWicks) {
        const upWick = data.upWickColor ?? data.upColor;
        const downWick = data.downWickColor ?? data.downColor;

        let hasUp = false;
        context.beginPath();
        for (let i = 0; i < count; i += 1) {
          const item = items[i]!;
          if (!item.isUp || item.overrideColor !== undefined) continue;
          hasUp = true;
          const x = Math.round(item.x) + 0.5;
          if (bodyMode === "hollow") {
            const bodyTop = Math.min(item.openY, item.closeY);
            const bodyBot = Math.max(item.openY, item.closeY);
            if (item.highY < bodyTop) {
              context.moveTo(x, Math.round(item.highY) + 0.5);
              context.lineTo(x, Math.round(bodyTop) + 0.5);
            }
            if (item.lowY > bodyBot) {
              context.moveTo(x, Math.round(bodyBot) + 0.5);
              context.lineTo(x, Math.round(item.lowY) + 0.5);
            }
          } else {
            context.moveTo(x, Math.round(item.highY) + 0.5);
            context.lineTo(x, Math.round(item.lowY) + 0.5);
          }
        }
        if (hasUp) {
          context.strokeStyle = upWick;
          context.stroke();
        }

        let hasDown = false;
        context.beginPath();
        for (let i = 0; i < count; i += 1) {
          const item = items[i]!;
          if (item.isUp || item.overrideColor !== undefined) continue;
          hasDown = true;
          const x = Math.round(item.x) + 0.5;
          context.moveTo(x, Math.round(item.highY) + 0.5);
          context.lineTo(x, Math.round(item.lowY) + 0.5);
        }
        if (hasDown) {
          context.strokeStyle = downWick;
          context.stroke();
        }

        for (let i = 0; i < count; i += 1) {
          const item = items[i]!;
          if (item.overrideColor === undefined) continue;
          const x = Math.round(item.x) + 0.5;
          context.strokeStyle = item.overrideColor;
          context.beginPath();
          context.moveTo(x, Math.round(item.highY) + 0.5);
          context.lineTo(x, Math.round(item.lowY) + 0.5);
          context.stroke();
        }
      } else {
        context.strokeStyle = data.wickColor;
        context.beginPath();
        for (let i = 0; i < count; i += 1) {
          const item = items[i]!;
          const x = Math.round(item.x) + 0.5;
          context.moveTo(x, Math.round(item.highY) + 0.5);
          context.lineTo(x, Math.round(item.lowY) + 0.5);
        }
        context.stroke();
      }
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
