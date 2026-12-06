import type { ChartxLocale } from "../visual-theme";

export type OrderBookLadderDepthMode = "level-1" | "level-5" | "full";
export type OrderBookLadderRowSide = "ask" | "bid" | "spread";

export interface OrderBookLadderMessages {
  last: string;
  askSize: string;
  price: string;
  bidSize: string;
  workingBadge: string;
  workingTitle: string;
  positionBadge: string;
  positionTitle: string;
  waitingDepth: string;
  depthLevel1: string;
  depthLevel5: string;
  depthFull: string;
}

export const ORDER_BOOK_LADDER_MESSAGES_BY_LOCALE: Readonly<Record<ChartxLocale, OrderBookLadderMessages>> =
  Object.freeze({
    "zh-CN": Object.freeze({
      last: "最新",
      askSize: "卖量",
      price: "价格",
      bidSize: "买量",
      workingBadge: "挂",
      workingTitle: "本账户挂单",
      positionBadge: "持",
      positionTitle: "持仓均价",
      waitingDepth: "等待盘口深度...",
      depthLevel1: "1档",
      depthLevel5: "5档",
      depthFull: "多档",
    }),
    "en-US": Object.freeze({
      last: "Last",
      askSize: "Ask",
      price: "Price",
      bidSize: "Bid",
      workingBadge: "W",
      workingTitle: "Working orders",
      positionBadge: "P",
      positionTitle: "Avg position price",
      waitingDepth: "Waiting for market depth.",
      depthLevel1: "L1",
      depthLevel5: "L5",
      depthFull: "Full",
    }),
  });

export function resolveOrderBookLadderMessages(
  locale: ChartxLocale = "zh-CN",
  overrides?: Partial<OrderBookLadderMessages>,
): OrderBookLadderMessages {
  const base = ORDER_BOOK_LADDER_MESSAGES_BY_LOCALE[locale] ?? ORDER_BOOK_LADDER_MESSAGES_BY_LOCALE["zh-CN"];
  return overrides ? Object.freeze({ ...base, ...overrides }) : base;
}

export interface OrderBookLadderLevelModel {
  price: number;
  bidSize?: number;
  askSize?: number;
}

export interface OrderBookLadderWorkingOrder {
  price: number;
  qty: number;
  side?: "buy" | "sell";
}

export interface OrderBookLadderModel {
  symbol: string;
  depthMode: OrderBookLadderDepthMode;
  lastPrice?: number;
  priceTick?: number;
  levels: readonly OrderBookLadderLevelModel[];
  workingOrders?: readonly OrderBookLadderWorkingOrder[];
  positionPrice?: number | null;
  emptyLabel?: string;
}

export interface OrderBookLadderResolvedRow {
  price: number;
  priceLabel: string;
  bidSizeLabel: string;
  askSizeLabel: string;
  bidPercent: number;
  askPercent: number;
  side: OrderBookLadderRowSide;
  isBestBid: boolean;
  isBestAsk: boolean;
  isLastPrice: boolean;
  workingOrderQty: number;
  isPositionPrice: boolean;
}

export interface OrderBookLadderResolvedModel {
  symbol: string;
  depthMode: OrderBookLadderDepthMode;
  depthLabel: string;
  lastPriceLabel: string;
  emptyLabel: string;
  rows: readonly OrderBookLadderResolvedRow[];
}

function formatPrice(value: number | undefined, priceTick: number | undefined): string {
  if (value === undefined || Number.isNaN(value)) {
    return "--";
  }
  if (priceTick !== undefined && priceTick > 0 && priceTick < 1) {
    const decimals = Math.max(0, Math.ceil(Math.abs(Math.log10(priceTick))));
    return value.toFixed(decimals);
  }
  return value.toFixed(0);
}

function formatSize(value: number | undefined): string {
  return value === undefined || value <= 0 ? "" : value.toLocaleString("en-US");
}

function depthLabel(depthMode: OrderBookLadderDepthMode, locale: ChartxLocale = "zh-CN"): string {
  const msg = resolveOrderBookLadderMessages(locale);
  if (depthMode === "level-1") {
    return msg.depthLevel1;
  }
  if (depthMode === "level-5") {
    return msg.depthLevel5;
  }
  return msg.depthFull;
}

function bestBid(levels: readonly OrderBookLadderLevelModel[]): number | undefined {
  return levels
    .filter((level) => (level.bidSize ?? 0) > 0)
    .reduce<number | undefined>(
      (bestPrice, level) => (bestPrice === undefined ? level.price : Math.max(bestPrice, level.price)),
      undefined,
    );
}

function bestAsk(levels: readonly OrderBookLadderLevelModel[]): number | undefined {
  return levels
    .filter((level) => (level.askSize ?? 0) > 0)
    .reduce<number | undefined>(
      (bestPrice, level) => (bestPrice === undefined ? level.price : Math.min(bestPrice, level.price)),
      undefined,
    );
}

function rowSide(
  level: OrderBookLadderLevelModel,
  resolvedBestBid: number | undefined,
  resolvedBestAsk: number | undefined,
): OrderBookLadderRowSide {
  if (resolvedBestAsk !== undefined && level.price >= resolvedBestAsk) {
    return "ask";
  }
  if (resolvedBestBid !== undefined && level.price <= resolvedBestBid) {
    return "bid";
  }
  return "spread";
}

export function resolveOrderBookLadderModel(
  model: OrderBookLadderModel,
  locale: ChartxLocale = "zh-CN",
): OrderBookLadderResolvedModel {
  // Hosts provide raw price/size rows; the reusable library owns display-only facts so
  // alpha2 and future shells do not drift on best-price, labels, or depth-bar scaling.
  const maxSize = Math.max(
    1,
    ...model.levels.flatMap((level) => [level.bidSize ?? 0, level.askSize ?? 0]),
  );
  const resolvedBestBid = bestBid(model.levels);
  const resolvedBestAsk = bestAsk(model.levels);
  const priceTolerance = Math.max(1e-6, (model.priceTick ?? 0.01) * 0.25);
  const workingOrders = model.workingOrders ?? [];
  const msg = resolveOrderBookLadderMessages(locale);

  return {
    symbol: model.symbol,
    depthMode: model.depthMode,
    depthLabel: depthLabel(model.depthMode, locale),
    lastPriceLabel: formatPrice(model.lastPrice, model.priceTick),
    emptyLabel: model.emptyLabel ?? msg.waitingDepth,
    rows: model.levels.map((level) => {
      let workingOrderQty = 0;
      for (const ord of workingOrders) {
        if (Math.abs(ord.price - level.price) <= priceTolerance) {
          workingOrderQty += Math.max(0, ord.qty);
        }
      }
      const isPositionPrice =
        model.positionPrice !== undefined &&
        model.positionPrice !== null &&
        Math.abs(model.positionPrice - level.price) <= priceTolerance;
      return {
        price: level.price,
        priceLabel: formatPrice(level.price, model.priceTick),
        bidSizeLabel: formatSize(level.bidSize),
        askSizeLabel: formatSize(level.askSize),
        bidPercent: Math.round(((level.bidSize ?? 0) / maxSize) * 100),
        askPercent: Math.round(((level.askSize ?? 0) / maxSize) * 100),
        side: rowSide(level, resolvedBestBid, resolvedBestAsk),
        isBestBid: resolvedBestBid === level.price,
        isBestAsk: resolvedBestAsk === level.price,
        isLastPrice: model.lastPrice === level.price,
        workingOrderQty,
        isPositionPrice,
      };
    }),
  };
}
