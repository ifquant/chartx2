import { assertDrawingTargetValid } from "../model";

import { applyDrawingMagnetOverrides } from "./chart-drawing-magnet";
import type {
  PhaseOneDrawingExtras,
  PhaseOneDrawingLineStyle,
  PhaseOneHorizontalLineDrawingOptions,
  PhaseOneTrendLineDrawingOptions,
} from "./chart-api-types";

type PriceLineState = {
  price: number;
  color: string;
  lineWidth: number;
  lineStyle?: PhaseOneDrawingLineStyle;
  title: string;
};

type DrawingMagnetState = {
  magnetEnabled?: boolean;
  magnetTolerancePx?: number;
  timeMagnetEnabled?: boolean;
  timeMagnetPolicy?: "nearest" | "previous" | "next";
  timeMagnetTolerancePx?: number;
  magnetSources?: {
    open?: boolean;
    high?: boolean;
    low?: boolean;
    close?: boolean;
  };
};

type HorizontalLineDrawingState = DrawingMagnetState & {
  line: PriceLineState;
  locked?: boolean;
  externalId?: string;
};

type TrendLineDrawingState = DrawingMagnetState & PhaseOneDrawingExtras & {
  startTime: number;
  startPrice: number;
  endTime: number;
  endPrice: number;
  color: string;
  lineWidth: number;
};

export function applyHorizontalLineDrawingOptions(
  drawing: HorizontalLineDrawingState,
  options: PhaseOneHorizontalLineDrawingOptions,
): void {
  const nextLine = {
    price: options.price ?? drawing.line.price,
    color: options.color ?? drawing.line.color,
    lineWidth: Math.max(1, options.lineWidth ?? drawing.line.lineWidth),
    title: options.title ?? drawing.line.title,
  };
  assertDrawingTargetValid({
    kind: "horizontal-line",
    price: nextLine.price,
    lineWidth: nextLine.lineWidth,
  });

  drawing.line.price = nextLine.price;
  drawing.line.color = nextLine.color;
  drawing.line.lineWidth = nextLine.lineWidth;
  if (options.lineStyle !== undefined) {
    drawing.line.lineStyle = options.lineStyle;
  }
  drawing.line.title = nextLine.title;
  if (options.locked !== undefined) {
    drawing.locked = options.locked;
  }
  if (options.externalId !== undefined) {
    drawing.externalId = options.externalId;
  }
  applyDrawingMagnetOverrides(drawing, options);
}

export function applyTrendLineDrawingOptions(
  drawing: TrendLineDrawingState,
  options: PhaseOneTrendLineDrawingOptions,
): void {
  const nextGeometry = {
    startTime: options.startTime ?? drawing.startTime,
    startPrice: options.startPrice ?? drawing.startPrice,
    endTime: options.endTime ?? drawing.endTime,
    endPrice: options.endPrice ?? drawing.endPrice,
    lineWidth: Math.max(1, options.lineWidth ?? drawing.lineWidth),
  };
  assertDrawingTargetValid({
    kind: "trend-line",
    shape: options.shape ?? drawing.shape,
    ...nextGeometry,
  });

  drawing.startTime = nextGeometry.startTime;
  drawing.startPrice = nextGeometry.startPrice;
  drawing.endTime = nextGeometry.endTime;
  drawing.endPrice = nextGeometry.endPrice;
  if (options.color !== undefined) {
    drawing.color = options.color;
  }
  drawing.lineWidth = nextGeometry.lineWidth;
  if (options.shape !== undefined) drawing.shape = options.shape;
  if (options.lineStyle !== undefined) drawing.lineStyle = options.lineStyle;
  if (options.fillColor !== undefined) drawing.fillColor = options.fillColor;
  if (options.locked !== undefined) drawing.locked = options.locked;
  if (options.text !== undefined) drawing.text = options.text;
  if (options.fibLevels !== undefined) drawing.fibLevels = [...options.fibLevels];
  if (options.channelOffsetPrice !== undefined) drawing.channelOffsetPrice = options.channelOffsetPrice;
  if (options.targetPrice !== undefined) drawing.targetPrice = options.targetPrice;
  if (options.stopPrice !== undefined) drawing.stopPrice = options.stopPrice;
  if (options.externalId !== undefined) drawing.externalId = options.externalId;
  applyDrawingMagnetOverrides(drawing, options);
}
