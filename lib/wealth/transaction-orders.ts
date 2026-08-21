import type {
  InvestmentOrderListItem,
  WealthTransactionItem,
} from '@/api/types/wealth';
import { formatTransactionAmount } from '@/lib/wealth/transaction-display';
import {
  getTransactionFundLabel,
  getTransactionOrderId,
  token,
} from '@/lib/wealth/transaction-identity';

/**
 * Joining a history row to the investment order it was debited for.
 *
 * Kept free of React and of the query layer, like the other model files, so the
 * thing most likely to be wrong here — which row meets which order — can be
 * exercised without mounting a screen. It has already been wrong once: an
 * id-only join silently produced order labels with no amount and no cadence,
 * and a frequency filter that disabled itself, with nothing on screen saying
 * why.
 */

/** `''` is every cadence, not "no cadence". Only SIPs carry one at all. */
export type WealthTransactionFrequencyFilter = '' | 'daily' | 'monthly';

export const FREQUENCY_LABEL: Record<
  Exclude<WealthTransactionFrequencyFilter, ''>,
  string
> = {
  daily: 'Daily',
  monthly: 'Monthly',
};

/** One cadence the drawer can offer, with how many rows sit behind it. */
export interface WealthTransactionFrequencyOption {
  value: Exclude<WealthTransactionFrequencyFilter, ''>;
  label: string;
  count: number;
}

export interface WealthTransactionOrderOption {
  /** The order id, which is what the filter actually matches on. */
  value: string;
  /** `{order id} · {amount} · {frequency} · {fund name}`. */
  label: string;
  count: number;
  /** `''` when the row resolved to no order — see {@link resolveOrder}. */
  frequency: WealthTransactionFrequencyFilter;
}

/** The cadence an order runs on, or `''` for one this app does not name. */
export function orderFrequency(
  frequency: string | null | undefined,
): WealthTransactionFrequencyFilter {
  const value = token(frequency);
  if (value === 'daily' || value === 'monthly') return value;
  return '';
}

/**
 * The orders list, indexed every way a transaction row identifies its order.
 *
 * The two endpoints do not agree on that identity, and never have:
 *
 *  - `investmentOrderId` is the field that means it, and is frequently absent;
 *  - when it is absent the row's own `id` has historically *been* the order id,
 *    which is why `getTransactionOrderId` falls back to it — but a build whose
 *    transactions endpoint mints a real per-transaction id breaks that;
 *  - the ISIN is the one identifier both endpoints always publish.
 *
 * So all three are indexed. The ISIN index is deliberately partial: it holds
 * only funds with exactly one order, because two SIPs on one scheme make the
 * ISIN ambiguous, and attributing a row to whichever of them was indexed last
 * would print an amount and a cadence belonging to the wrong SIP.
 */
export interface OrderIndex {
  byId: Map<string, InvestmentOrderListItem>;
  /** ISIN → its order, only where exactly one order feeds that fund. */
  byIsin: Map<string, InvestmentOrderListItem>;
  /** How many orders were indexed at all, for the caller's diagnostics. */
  count: number;
}

export const EMPTY_ORDER_INDEX: OrderIndex = {
  byId: new Map(),
  byIsin: new Map(),
  count: 0,
};

export function indexOrders(
  orders: readonly InvestmentOrderListItem[],
): OrderIndex {
  const byId = new Map<string, InvestmentOrderListItem>();
  const perIsin = new Map<string, InvestmentOrderListItem[]>();

  for (const order of orders) {
    const id = token(order.id);
    if (id) byId.set(id, order);

    const isin = token(order.isin);
    if (!isin) continue;
    const existing = perIsin.get(isin);
    if (existing) existing.push(order);
    else perIsin.set(isin, [order]);
  }

  const byIsin = new Map<string, InvestmentOrderListItem>();
  for (const [isin, list] of perIsin) {
    if (list.length === 1) byIsin.set(isin, list[0]);
  }

  return { byId, byIsin, count: orders.length };
}

/** The order a row was debited for, or undefined when nothing identifies it. */
export function resolveOrder(
  transaction: WealthTransactionItem,
  orders: OrderIndex,
): InvestmentOrderListItem | undefined {
  const declared = token(transaction.investmentOrderId);
  if (declared) {
    const hit = orders.byId.get(declared);
    if (hit) return hit;
  }

  const rowId = token(transaction.id);
  if (rowId) {
    const hit = orders.byId.get(rowId);
    if (hit) return hit;
  }

  const isin = token(transaction.isin);
  return isin ? orders.byIsin.get(isin) : undefined;
}

/**
 * The investment-order filter's options.
 *
 * An order id alone is unpickable — it is a machine key, and a user with three
 * SIPs cannot tell which is which from it. Each option therefore names the
 * order the way the user knows it: `{id} · {amount} · {frequency} · {fund}`,
 * with every part the join can answer.
 *
 * Built from the rows on screen rather than from the orders list, so the filter
 * can only ever offer an order that has transactions. An order the list omits —
 * a cancelled one — still gets an option, labelled with whatever the row itself
 * knows, because its transactions are still on screen and still filterable.
 */
export function buildOrderOptions(
  transactions: readonly WealthTransactionItem[],
  orders: OrderIndex,
): WealthTransactionOrderOption[] {
  const optionMap = new Map<string, WealthTransactionOrderOption>();

  for (const transaction of transactions) {
    const value = getTransactionOrderId(transaction);
    if (!value) continue;

    const key = token(value);
    const current = optionMap.get(key);
    if (current) {
      current.count += 1;
      continue;
    }

    const order = resolveOrder(transaction, orders);
    const frequency = orderFrequency(order?.frequency);
    const fundName =
      order?.fundName?.trim() || getTransactionFundLabel(transaction);
    const label = [
      value,
      order ? formatTransactionAmount(order.sipAmount) : '',
      frequency ? FREQUENCY_LABEL[frequency] : '',
      fundName,
    ]
      .filter(Boolean)
      .join(' · ');

    optionMap.set(key, { value, label, count: 1, frequency });
  }

  return [...optionMap.values()].sort((left, right) =>
    left.label.localeCompare(right.label, 'en-IN'),
  );
}

/**
 * The cadences worth offering, and how many rows each covers.
 *
 * Derived from the options rather than from the orders list, so the filter can
 * only offer a cadence some row on screen actually resolved to. Offering
 * `Daily` off the back of an order whose transactions cannot be recognised is
 * offering a control that empties the list.
 */
export function buildFrequencyOptions(
  orderOptions: readonly WealthTransactionOrderOption[],
): WealthTransactionFrequencyOption[] {
  const counts = new Map<WealthTransactionFrequencyFilter, number>();

  for (const option of orderOptions) {
    if (!option.frequency) continue;
    counts.set(
      option.frequency,
      (counts.get(option.frequency) ?? 0) + option.count,
    );
  }

  return (['daily', 'monthly'] as const)
    .filter((value) => counts.has(value))
    .map((value) => ({
      value,
      label: FREQUENCY_LABEL[value],
      count: counts.get(value) ?? 0,
    }));
}
