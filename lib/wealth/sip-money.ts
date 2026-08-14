/**
 * What one SIP has put in and what it is worth now.
 *
 * Three sources can answer this and they do not agree, so the order they are
 * consulted in is the whole point:
 *
 *  1. `GET /wealth/investment-order/:id` → `holdings` — the backend's own
 *     per-order accounting, and the only figure that is both complete and
 *     attributable to this order alone.
 *  2. The ISIN-level holding, but *only* when this order is the sole order on
 *     that fund. A holding belongs to every order feeding it, so with two SIPs
 *     in one fund it describes both of them and neither of them.
 *  3. This order's debits summed off `GET /wealth/transactions`, which is
 *     paginated and returns one page — truthful about attribution, but a floor
 *     rather than a total, and for a long-running daily SIP roughly one
 *     instalment.
 *
 * Invested and current are resolved as a *pair*, never picked independently:
 * a partial page sum printed next to a fund-wide market value produces a gain
 * that describes no real pair of figures. When no coherent pair survives, the
 * best invested figure is still reported and the current value is withheld.
 *
 * Structural inputs on purpose — this stays free of the query layer so the
 * arithmetic can be exercised without a react-query cache.
 */

/** The `holdings` block of an investment order's own details response. */
export interface SipOrderMoney {
  totalInvestedValue: number;
  totalMarketValue: number;
  gainLossAmount: number;
  gainLossPercentage: number;
}

/** The ISIN-level holding this order's fund appears in, if any. */
export interface SipHoldingMoney {
  investedAmount: number;
  currentMarketValue: number;
}

export interface SipMoneySources {
  /** Per-order money, as the backend accounts for it. */
  orderMoney: SipOrderMoney | null | undefined;
  /** This order's debits on the single transactions page the API returns. */
  accumulatedValue: number | null | undefined;
  holding: SipHoldingMoney | null | undefined;
  /** True when no other investment order feeds the same fund. */
  soleOrderOnFund: boolean;
}

export interface SipMoney {
  /**
   * Everything this order has put in. Null only when no source could answer —
   * the display layer renders that as ₹0, never as a dash.
   */
  investedValue: number | null;
  /** Worth of what this order bought. Null unless it pairs with `investedValue`. */
  currentValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
}

interface MoneyPair {
  invested: number;
  current: number;
}

/**
 * A figure worth printing.
 *
 * Zero is rejected for invested amounts: the order normalizer substitutes a
 * zeroed `holdings` block when the response omits one, so a zero there cannot
 * be told apart from a missing figure — and ₹0 invested next to a live SIP
 * reads as a failed payment rather than as "not reported".
 */
function investedFigure(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : null;
}

/** Current value, where zero is a real answer — units can be worth nothing. */
function currentFigure(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

function pairOf(
  invested: number | null | undefined,
  current: number | null | undefined,
): MoneyPair | null {
  const investedValue = investedFigure(invested);
  const currentValue = currentFigure(current);
  return investedValue == null || currentValue == null
    ? null
    : { invested: investedValue, current: currentValue };
}

export function resolveSipMoney({
  orderMoney,
  accumulatedValue,
  holding,
  soleOrderOnFund,
}: SipMoneySources): SipMoney {
  const orderPair = pairOf(
    orderMoney?.totalInvestedValue,
    orderMoney?.totalMarketValue,
  );
  const holdingPair = soleOrderOnFund
    ? pairOf(holding?.investedAmount, holding?.currentMarketValue)
    : null;
  const pair = orderPair ?? holdingPair;

  if (pair) {
    const gainAmount = pair.current - pair.invested;
    return {
      investedValue: pair.invested,
      currentValue: pair.current,
      // Derived from the pair above rather than read off the backend, so the
      // percentage can never describe a different two figures than the ones
      // printed beside it.
      gainAmount,
      gainPercentage: (gainAmount / pair.invested) * 100,
    };
  }

  // No coherent pair. Invested is still answerable on its own; a current value
  // is not, and inventing one out of a different basis is what makes a gain
  // figure lie.
  const investedValue =
    investedFigure(orderMoney?.totalInvestedValue) ??
    investedFigure(accumulatedValue) ??
    (soleOrderOnFund ? investedFigure(holding?.investedAmount) : null);

  return {
    investedValue,
    currentValue: null,
    gainAmount: null,
    gainPercentage: null,
  };
}
