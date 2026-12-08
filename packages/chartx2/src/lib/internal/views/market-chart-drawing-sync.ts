import type {
  PhaseOneDrawingStateSnapshot,
  PhaseOneHorizontalLineDrawingOptions,
  PhaseOneTrendLineDrawingOptions,
} from "./chart-api-types";
import type { PhaseOneMarketChartDrawing } from "../../public/market-chart-surface";

export type EngineDrawingSpec =
  | {
      engineKind: "horizontal-line";
      options: PhaseOneHorizontalLineDrawingOptions;
    }
  | {
      engineKind: "trend-line";
      options: PhaseOneTrendLineDrawingOptions;
    };

export function computeSurfaceDrawingSignature(drawing: PhaseOneMarketChartDrawing): string {
  const common = [
    drawing.id,
    drawing.kind,
    drawing.title ?? "",
    drawing.color ?? "",
    drawing.lineWidth ?? "",
    drawing.lineStyle ?? "",
    drawing.fillColor ?? "",
    drawing.locked || drawing.readOnly ? "1" : "0",
    drawing.visible === false ? "0" : "1",
    drawing.layer ?? "",
  ].join(":");

  switch (drawing.kind) {
    case "horizontal-line":
      return `${common}:${drawing.price}`;
    case "vertical-line":
      return `${common}:${drawing.time}:${drawing.price ?? ""}`;
    case "text-annotation":
      return `${common}:${drawing.time}:${drawing.price}:${drawing.text}`;
    case "fib-retracement":
      return `${common}:${drawing.startTime}:${drawing.startPrice}:${drawing.endTime}:${drawing.endPrice}:${(drawing.fibLevels ?? []).join(",")}`;
    case "parallel-channel":
      return `${common}:${drawing.startTime}:${drawing.startPrice}:${drawing.endTime}:${drawing.endPrice}:${drawing.channelOffsetPrice}`;
    case "long-position":
    case "short-position":
      return `${common}:${drawing.startTime}:${drawing.startPrice}:${drawing.endTime}:${drawing.endPrice}:${drawing.targetPrice}:${drawing.stopPrice}`;
    default:
      return `${common}:${drawing.startTime}:${drawing.startPrice}:${drawing.endTime}:${drawing.endPrice}`;
  }
}

export function computeSurfaceDrawingsSignature(drawings: readonly PhaseOneMarketChartDrawing[]): string {
  return drawings.map(computeSurfaceDrawingSignature).join("|");
}

export function buildEngineDrawingSpecFromSurface(
  drawing: PhaseOneMarketChartDrawing,
  fallbackPrice: number,
  colors: { primary: string; secondary: string },
): EngineDrawingSpec {
  if (drawing.kind === "horizontal-line") {
    return {
      engineKind: "horizontal-line",
      options: {
        price: drawing.price,
        title: drawing.title,
        color: drawing.color ?? colors.primary,
        lineWidth: drawing.lineWidth ?? 1,
        lineStyle: drawing.lineStyle,
        visible: drawing.visible !== false,
        locked: Boolean(drawing.locked || drawing.readOnly),
        externalId: drawing.id,
      },
    };
  }

  if (drawing.kind === "vertical-line") {
    const anchorPrice = drawing.price ?? fallbackPrice;
    return {
      engineKind: "trend-line",
      options: {
        shape: "vertical-line",
        startTime: drawing.time,
        startPrice: anchorPrice,
        endTime: drawing.time,
        endPrice: anchorPrice,
        color: drawing.color ?? colors.secondary,
        lineWidth: drawing.lineWidth ?? 1,
        lineStyle: drawing.lineStyle ?? "dashed",
        visible: drawing.visible !== false,
        locked: Boolean(drawing.locked || drawing.readOnly),
        externalId: drawing.id,
      },
    };
  }

  if (drawing.kind === "text-annotation") {
    return {
      engineKind: "trend-line",
      options: {
        shape: "text-annotation",
        startTime: drawing.time,
        startPrice: drawing.price,
        endTime: drawing.time,
        endPrice: drawing.price,
        color: drawing.color ?? colors.primary,
        lineWidth: drawing.lineWidth ?? 1,
        lineStyle: drawing.lineStyle,
        fillColor: drawing.fillColor,
        text: drawing.text,
        visible: drawing.visible !== false,
        locked: Boolean(drawing.locked || drawing.readOnly),
        externalId: drawing.id,
      },
    };
  }

  return {
    engineKind: "trend-line",
    options: {
      shape: drawing.kind,
      startTime: drawing.startTime,
      startPrice: drawing.startPrice,
      endTime: drawing.endTime,
      endPrice: drawing.endPrice,
      color: drawing.color ?? colors.secondary,
      lineWidth: drawing.lineWidth ?? 1,
      lineStyle: drawing.lineStyle,
      fillColor: drawing.fillColor,
      fibLevels: drawing.kind === "fib-retracement" ? drawing.fibLevels : undefined,
      channelOffsetPrice: drawing.kind === "parallel-channel" ? drawing.channelOffsetPrice : undefined,
      targetPrice:
        drawing.kind === "long-position" || drawing.kind === "short-position"
          ? drawing.targetPrice
          : undefined,
      stopPrice:
        drawing.kind === "long-position" || drawing.kind === "short-position"
          ? drawing.stopPrice
          : undefined,
      visible: drawing.visible !== false,
      locked: drawing.locked ?? false,
      externalId: drawing.id,
    },
  };
}

export function applyDrawingSnapshotToSurfaceDrawing(
  existing: PhaseOneMarketChartDrawing,
  snapshot: PhaseOneDrawingStateSnapshot,
): PhaseOneMarketChartDrawing {
  if (existing.kind === "horizontal-line" && snapshot.type === "horizontal-line") {
    const opts = snapshot.options;
    return {
      ...existing,
      price: opts.price,
      title: opts.title || existing.title,
      color: opts.color,
      lineWidth: opts.lineWidth,
      lineStyle: opts.lineStyle ?? existing.lineStyle,
      visible: opts.visible,
      locked: opts.locked ?? existing.locked,
    };
  }

  if (snapshot.type !== "trend-line") {
    return existing;
  }

  const opts = snapshot.options;

  if (existing.kind === "vertical-line") {
    return {
      ...existing,
      time: opts.startTime,
      price: opts.startPrice,
      color: opts.color,
      lineWidth: opts.lineWidth,
      lineStyle: opts.lineStyle ?? existing.lineStyle,
      visible: opts.visible,
      locked: opts.locked ?? existing.locked,
    };
  }

  if (existing.kind === "text-annotation") {
    return {
      ...existing,
      time: opts.startTime,
      price: opts.startPrice,
      text: opts.text ?? existing.text,
      color: opts.color,
      lineWidth: opts.lineWidth,
      fillColor: opts.fillColor ?? existing.fillColor,
      visible: opts.visible,
      locked: opts.locked ?? existing.locked,
    };
  }

  if (existing.kind === "parallel-channel") {
    return {
      ...existing,
      startTime: opts.startTime,
      startPrice: opts.startPrice,
      endTime: opts.endTime,
      endPrice: opts.endPrice,
      channelOffsetPrice: opts.channelOffsetPrice ?? existing.channelOffsetPrice,
      color: opts.color,
      lineWidth: opts.lineWidth,
      lineStyle: opts.lineStyle ?? existing.lineStyle,
      fillColor: opts.fillColor ?? existing.fillColor,
      visible: opts.visible,
      locked: opts.locked ?? existing.locked,
    };
  }

  if (existing.kind === "long-position" || existing.kind === "short-position") {
    return {
      ...existing,
      startTime: opts.startTime,
      startPrice: opts.startPrice,
      endTime: opts.endTime,
      endPrice: opts.endPrice,
      targetPrice: opts.targetPrice ?? existing.targetPrice,
      stopPrice: opts.stopPrice ?? existing.stopPrice,
      color: opts.color,
      lineWidth: opts.lineWidth,
      lineStyle: opts.lineStyle ?? existing.lineStyle,
      visible: opts.visible,
      locked: opts.locked ?? existing.locked,
    };
  }

  if (existing.kind === "fib-retracement") {
    return {
      ...existing,
      startTime: opts.startTime,
      startPrice: opts.startPrice,
      endTime: opts.endTime,
      endPrice: opts.endPrice,
      fibLevels: opts.fibLevels ?? existing.fibLevels,
      color: opts.color,
      lineWidth: opts.lineWidth,
      lineStyle: opts.lineStyle ?? existing.lineStyle,
      visible: opts.visible,
      locked: opts.locked ?? existing.locked,
    };
  }

  if (existing.kind === "horizontal-line") {
    return existing;
  }

  return {
    ...existing,
    startTime: opts.startTime,
    startPrice: opts.startPrice,
    endTime: opts.endTime,
    endPrice: opts.endPrice,
    color: opts.color,
    lineWidth: opts.lineWidth,
    lineStyle: opts.lineStyle ?? existing.lineStyle,
    fillColor: opts.fillColor ?? existing.fillColor,
    visible: opts.visible,
    locked: opts.locked ?? existing.locked,
  };
}

export function cloneSurfaceDrawing(
  drawing: PhaseOneMarketChartDrawing,
  nextId: string,
  priceOffset: number,
): PhaseOneMarketChartDrawing {
  const delta = Number.isFinite(priceOffset) ? priceOffset : 0;
  const baseTitle = drawing.title ? `${drawing.title} (copy)` : undefined;
  switch (drawing.kind) {
    case "horizontal-line":
      return {
        ...drawing,
        id: nextId,
        title: baseTitle,
        locked: false,
        price: drawing.price + delta,
      };
    case "vertical-line":
      return {
        ...drawing,
        id: nextId,
        title: baseTitle,
        locked: false,
        time: drawing.time + 60,
      };
    case "text-annotation":
      return {
        ...drawing,
        id: nextId,
        title: baseTitle,
        locked: false,
        price: drawing.price + delta,
      };
    case "parallel-channel":
      return {
        ...drawing,
        id: nextId,
        title: baseTitle,
        locked: false,
        startPrice: drawing.startPrice + delta,
        endPrice: drawing.endPrice + delta,
      };
    case "long-position":
    case "short-position":
      return {
        ...drawing,
        id: nextId,
        title: baseTitle,
        locked: false,
        startPrice: drawing.startPrice + delta,
        endPrice: drawing.endPrice + delta,
        targetPrice: drawing.targetPrice + delta,
        stopPrice: drawing.stopPrice + delta,
      };
    default:
      return {
        ...drawing,
        id: nextId,
        title: baseTitle,
        locked: false,
        startPrice: drawing.startPrice + delta,
        endPrice: drawing.endPrice + delta,
      };
  }
}
