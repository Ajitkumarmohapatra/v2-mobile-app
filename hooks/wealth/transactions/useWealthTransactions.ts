import {
  useTransactionsQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { WealthTransactionItem } from '@/api/types/wealth';
import { logWarn } from '@/lib/observability';
import {
  belongsToOrder,
  getTransactionFundLabel,
  getTransactionIdentity,
} from '@/lib/wealth/transaction-identity';
import {
  buildFrequencyOptions,
  buildOrderOptions,
  EMPTY_ORDER_INDEX,
  indexOrders,
  orderFrequency,
  resolveOrder,
  type OrderIndex,
  type WealthTransactionFrequencyFilter,
} from '@/lib/wealth/transaction-orders';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type WealthTransactionTypeFilter = 'all' | 'sip' | 'withdrawal';

export interface WealthTransactionFilters {
  type: WealthTransactionTypeFilter;
  /**
   * The cadence of the SIP a row was debited for.
   *
   * Read from the *order*, not the row: `GET /wealth/transactions` publishes no
   * frequency, so this is resolved by joining each row to its investment order.
   * Selecting one implies `type: 'sip'` — a withdrawal has no cadence to be
   * daily or monthly, so the two filters would otherwise intersect to nothing.
   * See {@link withFrequencyFilter}.
   */
  frequency: WealthTransactionFrequencyFilter;
  fund: string;
  orderId: string;
}

export interface WealthTransactionFundOption {
  value: string;
  label: string;
  count: number;
}

export interface WealthTransactionSection {
  title: string;
  monthKey: string;
  data: WealthTransactionItem[];
}

export const DEFAULT_TRANSACTION_FILTERS: WealthTransactionFilters = {
  type: 'all',
  frequency: '',
  fund: '',
  orderId: '',
};

/**
 * Set the cadence, and the movement type it implies.
 *
 * Picking a cadence is picking SIP instalments — nothing else has one — so the
 * type moves with it rather than leaving the user to discover that
 * `Withdrawals + Daily` lists nothing. Clearing the cadence leaves the type
 * alone: they asked for SIPs, and they are still on SIPs.
 */
export function withFrequencyFilter(
  filters: WealthTransactionFilters,
  frequency: WealthTransactionFrequencyFilter,
): WealthTransactionFilters {
  return {
    ...filters,
    frequency,
    type: frequency ? 'sip' : filters.type,
  };
}

export function countActiveTransactionFilters(
  filters: WealthTransactionFilters,
): number {
  return (
    (filters.type === 'all' ? 0 : 1) +
    (filters.frequency ? 1 : 0) +
    (filters.fund ? 1 : 0) +
    (filters.orderId ? 1 : 0)
  );
}

const UNKNOWN_MONTH_KEY = 'undated';
const UNKNOWN_MONTH_TITLE = 'Undated';

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

function normalizeFundName(value: string): string {
  return normalizeText(value).replace(/\s+/g, ' ');
}

export {
  getTransactionFundLabel,
  getTransactionOrderId,
} from '@/lib/wealth/transaction-identity';
export type {
  WealthTransactionFrequencyFilter,
  WealthTransactionFrequencyOption,
  WealthTransactionOrderOption,
} from '@/lib/wealth/transaction-orders';

export function isSipTransaction(transaction: WealthTransactionItem): boolean {
  const type = normalizeText(transaction.type);
  return (
    type === 'sip' ||
    type === 'investment' ||
    type.includes('sip') ||
    type.includes('purchase') ||
    type.includes('investment')
  );
}

function isWithdrawalTransaction(transaction: WealthTransactionItem): boolean {
  const type = normalizeText(transaction.type);
  return (
    type === 'withdrawal' ||
    type.includes('withdraw') ||
    type.includes('redeem') ||
    type.includes('redemption')
  );
}

function getTransactionTimestamp(transaction: WealthTransactionItem): number {
  const timestamp = Date.parse(transaction.date);
  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

function dedupeTransactions(
  transactions: WealthTransactionItem[],
): WealthTransactionItem[] {
  const seen = new Set<string>();

  return transactions.filter((transaction) => {
    const key = getTransactionIdentity(transaction);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function getMonthInfo(transaction: WealthTransactionItem): {
  key: string;
  title: string;
} {
  const timestamp = getTransactionTimestamp(transaction);
  if (!Number.isFinite(timestamp)) {
    return { key: UNKNOWN_MONTH_KEY, title: UNKNOWN_MONTH_TITLE };
  }

  const date = new Date(timestamp);
  return {
    key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
      2,
      '0',
    )}`,
    title: new Intl.DateTimeFormat('en-IN', {
      month: 'short',
      year: 'numeric',
    }).format(date),
  };
}

function matchesTypeFilter(
  transaction: WealthTransactionItem,
  type: WealthTransactionTypeFilter,
): boolean {
  if (type === 'all') return true;
  if (type === 'sip') return isSipTransaction(transaction);
  return isWithdrawalTransaction(transaction);
}

function matchesFundFilter(
  transaction: WealthTransactionItem,
  selectedFund: string,
): boolean {
  if (!selectedFund) return true;

  const fundName = normalizeFundName(getTransactionFundLabel(transaction));
  if (!fundName) return false;

  return normalizeFundName(selectedFund) === fundName;
}

function matchesOrderFilter(
  transaction: WealthTransactionItem,
  selectedOrderId: string,
): boolean {
  if (!selectedOrderId) return true;
  // `belongsToOrder`, not `===`: the same order id comes back in different
  // casing depending on which endpoint produced it, and the SIP card sums its
  // instalments through the same helper. A stricter compare here is how a SIP
  // showing ₹x invested could open a transactions list showing nothing.
  return belongsToOrder(transaction, selectedOrderId);
}

/**
 * The cadence of the order a row was debited for.
 *
 * Resolved through the same join the option labels use, so a row can never be
 * filtered under a cadence its own label does not print. `''` covers both "not
 * a SIP" and "we cannot tell" — a row whose order the list omits (a cancelled
 * one) joins to nothing — and both are excluded, which is the honest outcome:
 * the alternative is listing a row under a cadence the app is guessing at.
 */
function matchesFrequencyFilter(
  transaction: WealthTransactionItem,
  frequency: WealthTransactionFrequencyFilter,
  orders: OrderIndex,
): boolean {
  if (!frequency) return true;
  return (
    orderFrequency(resolveOrder(transaction, orders)?.frequency) === frequency
  );
}

function applyTransactionFilters(
  transactions: WealthTransactionItem[],
  filters: WealthTransactionFilters,
  orders: OrderIndex,
): WealthTransactionItem[] {
  // A cadence is a SIP-only property, so it carries the type with it even if a
  // stale `type` survived in state — see `withFrequencyFilter`.
  const type = filters.frequency ? 'sip' : filters.type;

  return transactions.filter(
    (transaction) =>
      matchesTypeFilter(transaction, type) &&
      matchesFrequencyFilter(transaction, filters.frequency, orders) &&
      matchesFundFilter(transaction, filters.fund) &&
      matchesOrderFilter(transaction, filters.orderId),
  );
}

function buildFundOptions(
  transactions: WealthTransactionItem[],
): WealthTransactionFundOption[] {
  const optionMap = new Map<string, WealthTransactionFundOption>();

  for (const transaction of transactions) {
    const label = getTransactionFundLabel(transaction);
    if (!label) continue;

    const value = label.trim();
    const current = optionMap.get(normalizeFundName(value));
    optionMap.set(normalizeFundName(value), {
      value,
      label: value,
      count: (current?.count ?? 0) + 1,
    });
  }

  return [...optionMap.values()].sort((left, right) =>
    left.label.localeCompare(right.label, 'en-IN'),
  );
}

function groupTransactionsByMonth(
  transactions: WealthTransactionItem[],
): WealthTransactionSection[] {
  const sectionMap = new Map<string, WealthTransactionSection>();

  for (const transaction of transactions) {
    const monthInfo = getMonthInfo(transaction);
    const current = sectionMap.get(monthInfo.key);

    if (current) {
      current.data.push(transaction);
      continue;
    }

    sectionMap.set(monthInfo.key, {
      title: monthInfo.title,
      monthKey: monthInfo.key,
      data: [transaction],
    });
  }

  return [...sectionMap.values()].sort((left, right) => {
    if (left.monthKey === UNKNOWN_MONTH_KEY) return 1;
    if (right.monthKey === UNKNOWN_MONTH_KEY) return -1;
    return right.monthKey.localeCompare(left.monthKey);
  });
}

export interface WealthTransactionsInitialFilters {
  orderId?: string | null;
  type?: string | null;
}

/**
 * A route's `type` is untrusted text: anything but the two real filters has to
 * fall back to `all`, or a typo'd deep link would render an empty list that
 * looks like "you have no transactions".
 */
function normalizeTypeFilter(
  value: string | null | undefined,
): WealthTransactionTypeFilter {
  const type = normalizeText(value);
  if (type === 'sip' || type === 'withdrawal') return type;
  return 'all';
}

function buildInitialFilters(
  initial?: WealthTransactionsInitialFilters,
): WealthTransactionFilters {
  return {
    ...DEFAULT_TRANSACTION_FILTERS,
    orderId: initial?.orderId?.trim() || '',
    type: normalizeTypeFilter(initial?.type),
  };
}

/**
 * The transactions list and its filters.
 *
 * Only the *order* and the *type* can be preselected from a route. A fund or a
 * cadence can only be filtered from the drawer, whose options are built from
 * the rows on screen — the fund filter compares names exactly, so a name
 * sourced from anywhere but these rows matches nothing. See `historyRoute`.
 *
 * The orders list is read alongside the transactions: it is the only source of
 * an order's amount and cadence, which is what makes the order filter pickable
 * and the cadence filter possible at all. It is a shared query key the Invest
 * and SIP-list screens already hold, so this costs no extra request, and the
 * screen degrades rather than fails when it is unavailable — every row still
 * lists, and the cadence filter simply has nothing to offer.
 */
export function useWealthTransactions(
  initial?: WealthTransactionsInitialFilters,
) {
  const query = useTransactionsQuery();
  const ordersQuery = useWealthOrdersQuery();
  const initialOrderId = initial?.orderId;
  const initialType = initial?.type;
  const [filters, setFilters] = useState<WealthTransactionFilters>(() =>
    buildInitialFilters(initial),
  );
  const routePreviouslyOwnedFilters = useRef(
    Boolean(initialOrderId?.trim() || initialType?.trim()),
  );

  useEffect(() => {
    const routeOwnsFilters = Boolean(
      initialOrderId?.trim() || initialType?.trim(),
    );
    // Drawer filters are local History state. Leave them alone while the URL
    // has never owned a filter; if a filtered deep link is opened or cleared,
    // however, both route-owned dimensions must move together so a stale
    // withdrawal/order filter cannot intersect the new target.
    if (!routeOwnsFilters && !routePreviouslyOwnedFilters.current) return;
    routePreviouslyOwnedFilters.current = routeOwnsFilters;
    const next = routeOwnsFilters
      ? buildInitialFilters({ orderId: initialOrderId, type: initialType })
      : DEFAULT_TRANSACTION_FILTERS;

    setFilters((current) => {
      if (current.orderId === next.orderId && current.type === next.type) {
        return current;
      }
      return { ...current, orderId: next.orderId, type: next.type };
    });
  }, [initialOrderId, initialType]);

  const transactions = useMemo(
    () =>
      dedupeTransactions(query.data?.data ?? [])
        .slice()
        .sort(
          (left, right) =>
            getTransactionTimestamp(right) - getTransactionTimestamp(left),
        ),
    [query.data],
  );

  const fundOptions = useMemo(
    () => buildFundOptions(transactions),
    [transactions],
  );

  const orders = useMemo(
    () =>
      ordersQuery.data?.data
        ? indexOrders(ordersQuery.data.data)
        : EMPTY_ORDER_INDEX,
    [ordersQuery.data?.data],
  );

  const orderOptions = useMemo(
    () => buildOrderOptions(transactions, orders),
    [orders, transactions],
  );

  /**
   * The join going quiet is otherwise invisible: every label still renders, it
   * simply loses its amount and cadence, and the cadence filter disables itself
   * with nothing on screen to say why. The two ways that happens need different
   * fixes — no orders came back at all, or they came back and nothing matched —
   * so dev says which, rather than leaving both to look like the same silence.
   */
  useEffect(() => {
    if (!__DEV__ || !ordersQuery.isSuccess || !orderOptions.length) return;
    if (!orders.count) {
      logWarn(
        '[wealth] GET /wealth/investment-order returned no orders while the ' +
          'history list has rows — order labels lose their amount and cadence, ' +
          'and the frequency filter has nothing to offer.',
      );
      return;
    }
    if (orderOptions.some((option) => option.frequency)) return;
    logWarn(
      `[wealth] no history row resolved to any of ${orders.count} investment ` +
        'orders. Check that GET /wealth/transactions publishes ' +
        'investmentOrderId or isin, and that its isin matches the orders list.',
    );
  }, [orderOptions, orders.count, ordersQuery.isSuccess]);

  const frequencyOptions = useMemo(
    () => buildFrequencyOptions(orderOptions),
    [orderOptions],
  );

  const filteredTransactions = useMemo(
    () => applyTransactionFilters(transactions, filters, orders),
    [filters, orders, transactions],
  );

  const sections = useMemo(
    () => groupTransactionsByMonth(filteredTransactions),
    [filteredTransactions],
  );

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_TRANSACTION_FILTERS);
  }, []);

  const fetchNextPage = useCallback(() => {
    return undefined;
  }, []);

  return {
    ...query,
    transactions,
    filteredTransactions,
    sections,
    fundOptions,
    orderOptions,
    frequencyOptions,
    filters,
    setFilters,
    resetFilters,
    activeFilterCount: countActiveTransactionFilters(filters),
    isRefreshing: query.isRefetching,
    fetchNextPage,
    hasNextPage: false,
    isFetchingNextPage: false,
  };
}
