<script lang="ts">
  import {
    resolveOrderBookLadderMessages,
    resolveOrderBookLadderModel,
    type OrderBookLadderMessages,
    type OrderBookLadderModel,
    type OrderBookLadderResolvedRow,
    type OrderBookLadderRowSide,
  } from "../public/order-book-ladder-surface";
  import type { ChartxLocale } from "../visual-theme";

  const EMPTY_MODEL: OrderBookLadderModel = {
    symbol: "--",
    depthMode: "level-5",
    levels: [],
  };

  type Props = {
    model?: OrderBookLadderModel;
    locale?: ChartxLocale;
    messages?: Partial<OrderBookLadderMessages>;
    onSelectPrice?: (price: number, side: OrderBookLadderRowSide) => void;
  };

  let { model = EMPTY_MODEL, locale = "zh-CN", messages, onSelectPrice }: Props = $props();
  const msg = $derived(resolveOrderBookLadderMessages(locale, messages));
  const resolved = $derived(resolveOrderBookLadderModel(model, locale));

  function rowClass(row: OrderBookLadderResolvedRow): string {
    return [
      "ladder-row",
      row.side,
      onSelectPrice ? "interactive" : "",
      row.isBestBid ? "best-bid" : "",
      row.isBestAsk ? "best-ask" : "",
      row.isLastPrice ? "last-price" : "",
      row.isPositionPrice ? "position-price" : "",
      row.workingOrderQty > 0 ? "has-working" : "",
    ].filter(Boolean).join(" ");
  }
</script>

<section
  class="order-book-ladder"
  data-order-book-ladder
  data-order-book-locale={locale}
  data-depth-mode={resolved.depthMode}
>
  <header>
    <strong>{resolved.symbol}</strong>
    <span>{resolved.depthLabel}</span>
    <span>{msg.last} {resolved.lastPriceLabel}</span>
  </header>

  {#if resolved.rows.length === 0}
    <div class="empty">{model.emptyLabel ?? msg.waitingDepth}</div>
  {:else}
    <div class="ladder" role="table" aria-label={`${resolved.symbol} order book ladder`}>
      <div class="head">{msg.askSize}</div>
      <div class="head price">{msg.price}</div>
      <div class="head">{msg.bidSize}</div>
      {#each resolved.rows as row (row.price)}
        <div
          class={rowClass(row)}
          role="row"
          tabindex={onSelectPrice ? 0 : undefined}
          data-ladder-price={row.price}
          data-ladder-side={row.side}
          onclick={() => onSelectPrice?.(row.price, row.side)}
          onkeydown={(event) => {
            if (!onSelectPrice) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelectPrice(row.price, row.side);
            }
          }}
        >
          <span class="cell ask-cell">
            <i style={`width: ${row.askPercent}%`}></i>
            {#if row.workingOrderQty > 0}
              <em class="work-tag" title={msg.workingTitle}>{msg.workingBadge}{row.workingOrderQty}</em>
            {/if}
            <b>{row.askSizeLabel}</b>
          </span>
          <strong class="cell price-cell">
            {#if row.isPositionPrice}
              <em class="pos-tag" title={msg.positionTitle}>{msg.positionBadge}</em>
            {/if}
            {row.priceLabel}
          </strong>
          <span class="cell bid-cell">
            <i style={`width: ${row.bidPercent}%`}></i>
            <b>{row.bidSizeLabel}</b>
          </span>
        </div>
      {/each}
    </div>
  {/if}
</section>

<style>
  .order-book-ladder {
    min-width: 0;
    min-height: 0;
    display: grid;
    grid-template-rows: 26px minmax(0, 1fr);
    background: var(--chartx-surface-canvas, #0b0e14);
    color: var(--chartx-text-primary, #e6eaf2);
    overflow: hidden;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
  }

  header {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 8px;
    border-bottom: 1px solid var(--chartx-border, rgba(255, 255, 255, 0.12));
    padding: 0 8px;
    color: var(--chartx-text-muted, #91a6ad);
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
  }

  header strong {
    min-width: 0;
    color: var(--chartx-text-primary, #f2f7f7);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .empty {
    display: grid;
    place-items: center;
    color: var(--chartx-text-muted, #91a6ad);
    font-size: 11px;
    font-weight: 800;
  }

  .ladder {
    min-width: 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 54px minmax(0, 1fr);
    align-content: start;
    overflow: hidden;
    font-size: 11px;
  }

  .head {
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    border-right: 1px solid rgba(255, 255, 255, 0.08);
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    padding: 0 5px;
    color: #789098;
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
    font-size: 10px;
    font-weight: 900;
  }

  .head.price {
    justify-content: center;
  }

  .ladder-row {
    display: contents;
  }

  .cell {
    position: relative;
    min-width: 0;
    height: 22px;
    display: flex;
    align-items: center;
    border-right: 1px solid rgba(255, 255, 255, 0.08);
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    overflow: hidden;
  }

  .ask-cell {
    justify-content: flex-start;
    color: var(--chartx-market-ask, #089981);
  }

  .bid-cell {
    justify-content: flex-end;
    color: var(--chartx-market-bid, #f23645);
  }

  .price-cell {
    justify-content: center;
    color: var(--chartx-text-primary, #f2f7f7);
    background: rgba(255, 255, 255, 0.04);
    font-weight: 900;
  }

  .cell i {
    position: absolute;
    top: 3px;
    bottom: 3px;
    opacity: 0.28;
    pointer-events: none;
  }

  .ask-cell i {
    left: 0;
    background: var(--chartx-market-ask, #089981);
  }

  .bid-cell i {
    right: 0;
    background: var(--chartx-market-bid, #f23645);
  }

  .cell b {
    position: relative;
    z-index: 1;
    min-width: 0;
    padding: 0 5px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .best-ask .price-cell {
    color: var(--chartx-market-ask, #089981);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--chartx-market-ask, #089981) 50%, transparent);
  }

  .best-bid .price-cell {
    color: var(--chartx-market-bid, #f23645);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--chartx-market-bid, #f23645) 50%, transparent);
  }

  .last-price .price-cell::after {
    width: 5px;
    height: 5px;
    margin-left: 4px;
    border-radius: 999px;
    background: #f5c15c;
    content: "";
  }

  .ladder-row.interactive .cell {
    cursor: pointer;
  }

  .ladder-row.interactive:hover .cell {
    background: rgba(41, 98, 255, 0.16);
  }

  .position-price .price-cell {
    box-shadow: inset 0 0 0 1px rgba(245, 193, 92, 0.75);
  }

  .pos-tag,
  .work-tag {
    position: relative;
    z-index: 2;
    font-style: normal;
    font-size: 9px;
    line-height: 12px;
    padding: 0 3px;
    border-radius: 2px;
    margin-right: 3px;
    font-weight: 700;
  }

  .pos-tag {
    background: rgba(245, 193, 92, 0.24);
    color: #fbbf24;
  }

  .work-tag {
    background: rgba(41, 98, 255, 0.28);
    color: #93c5fd;
    margin-left: 3px;
  }
</style>
