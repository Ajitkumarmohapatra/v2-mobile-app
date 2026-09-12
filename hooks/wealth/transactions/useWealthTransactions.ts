import {
  useTransactionsQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { WealthTransactionItem } from '@/api/types/wealth';
import { logWarn } from '@/lib/observability';
import {
  getTransactionMonth,
  isWithdrawal,
} from '@/lib/wealth/transaction-display';
import {
  belongsToOrder,
  getTransactionFundLabel,
} from '@/lib/wealth/transaction-identity';
import {
  buildOrderOptions,
  EMPTY_ORDER_INDEX,
  indexOrders,
} from '@/lib/wealth/transaction-orders';
import {
  loadedTransactions,
  loadedTransactionsTotal,
} from '@/lib/wealth/transaction-pages';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface WealthTransactionFilters {
  /** A `TransactionDisplayType`, or '' for all. Every filter is '' when off. */
  type: string;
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
  transactionCount: number;
  totalMovement: number;
  data: WealthTransactionItem[];
}

export function getInitialExpandedMonthKeys(
  sections: Pick<WealthTransactionSection, 'monthKey'>[],
): string[] {
  return sections[0] ? [sections[0].monthKey] : [];
}

export interface TransactionMonthExpansion {
  scope: string;
  monthKeys: ReadonlySet<string>;
}

export function getExpandedMonthKeys(
  sections: Pick<WealthTransactionSection, 'monthKey'>[],
  expansion: TransactionMonthExpansion | null,
  scope: string,
): ReadonlySet<string> {
  return expansion?.scope === scope
    ? expansion.monthKeys
    : new Set(getInitialExpandedMonthKeys(sections));
}

export interface TransactionHistoryListItem {
  key: string;
  section: WealthTransactionSection;
  expanded: boolean;
}

export function buildVisibleTransactionHistoryItems(
  sections: WealthTransactionSection[],
  expandedMonthKeys: ReadonlySet<string>,
): TransactionHistoryListItem[] {
  return sections.map((section) => ({
    key: `month:${section.monthKey}`,
    section,
    expanded: expandedMonthKeys.has(section.monthKey),
  }));
}

export const DEFAULT_TRANSACTION_FILTERS: WealthTransactionFilters = {
  type: '',
  fund: '',
  orderId: '',
};

export function countActiveTransactionFilters(
  filters: WealthTransactionFilters,
): number {
  return [filters.type, filters.fund, filters.orderId].filter(Boolean).length;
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
export type { WealthTransactionOrderOption } from '@/lib/wealth/transaction-orders';

function getTransactionTimestamp(transaction: WealthTransactionItem): number {
  const timestamp = Date.parse(transaction.date);
  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

function getMonthInfo(transaction: WealthTransactionItem): {
  key: string;
  title: string;
} {
  return (
    getTransactionMonth(transaction.date) ?? {
      key: UNKNOWN_MONTH_KEY,
      title: UNKNOWN_MONTH_TITLE,
    }
  );
}

/** Two buckets, withdrawals and everything else, on both sides of the compare. */
function matchesTypeFilter(
  transaction: WealthTransactionItem,
  selectedType: string,
): boolean {
  if (!selectedType) return true;
  return isWithdrawal(transaction.type) === isWithdrawal(selectedType);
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

export function filterTransactions(
  transactions: WealthTransactionItem[],
  filters: WealthTransactionFilters,
): WealthTransactionItem[] {
  return transactions.filter(
    (transaction) =>
      matchesTypeFilter(transaction, filters.type) &&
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

export function buildTransactionSections(
  transactions: WealthTransactionItem[],
): WealthTransactionSection[] {
  const sectionMap = new Map<string, WealthTransactionSection>();

  for (const transaction of transactions) {
    const monthInfo = getMonthInfo(transaction);
    const current = sectionMap.get(monthInfo.key);

    if (current) {
      current.data.push(transaction);
      current.transactionCount += 1;
      if (Number.isFinite(transaction.amount)) {
        current.totalMovement += Math.abs(transaction.amount);
      }
      continue;
    }

    sectionMap.set(monthInfo.key, {
      title: monthInfo.title,
      monthKey: monthInfo.key,
      transactionCount: 1,
      totalMovement: Number.isFinite(transaction.amount)
        ? Math.abs(transaction.amount)
        : 0,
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
}

function buildInitialFilters(
  initial?: WealthTransactionsInitialFilters,
): WealthTransactionFilters {
  return {
    ...DEFAULT_TRANSACTION_FILTERS,
    orderId: initial?.orderId?.trim() || '',
  };
}

/**
 * The transactions list and its filters.
 *
 * Only the investment order can be preselected from a route. Fund options are
 * built from the rows on screen and compare names exactly, so a name sourced
 * from anywhere but these rows would match nothing. See `historyRoute`.
 *
 * The orders list is read alongside the transactions: it is the only source of
 * an order's amount and cadence, which makes the order filter useful. It is a
 * shared query key the Invest and SIP-list screens already hold, so this costs
 * no extra request, and the screen degrades rather than fails when it is
 * unavailable — every row still lists.
 */
export function useWealthTransactions(
  initial?: WealthTransactionsInitialFilters,
) {
  const query = useTransactionsQuery();
  const ordersQuery = useWealthOrdersQuery();
  const initialOrderId = initial?.orderId;
  const [filters, setFilters] = useState<WealthTransactionFilters>(() =>
    buildInitialFilters(initial),
  );
  const routePreviouslyOwnedFilters = useRef(Boolean(initialOrderId?.trim()));

  useEffect(() => {
    const routeOwnsFilters = Boolean(initialOrderId?.trim());
    // Drawer filters are local History state. Leave them alone while the URL
    // has never owned a filter; if a filtered deep link is opened or cleared,
    // however, the route-owned order must move with it.
    if (!routeOwnsFilters && !routePreviouslyOwnedFilters.current) return;
    routePreviouslyOwnedFilters.current = routeOwnsFilters;
    const next = routeOwnsFilters
      ? buildInitialFilters({ orderId: initialOrderId })
      : DEFAULT_TRANSACTION_FILTERS;

    setFilters((current) => {
      if (current.orderId === next.orderId) return current;
      return { ...current, orderId: next.orderId };
    });
  }, [initialOrderId]);

  const transactions = useMemo(
    () =>
      loadedTransactions(query.data).sort(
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
   * simply loses its amount and cadence. The two ways that happens need
   * different fixes — no orders came back at all, or they came back and nothing
   * matched — so dev says which, rather than leaving both to look the same.
   */
  useEffect(() => {
    if (!__DEV__ || !ordersQuery.isSuccess || !orderOptions.length) return;
    if (!orders.count) {
      logWarn(
        '[wealth] GET /wealth/investment-order returned no orders while the ' +
          'history list has rows — order labels lose their amount and cadence.',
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

  const filteredTransactions = useMemo(
    () => filterTransactions(transactions, filters),
    [filters, transactions],
  );

  const sections = useMemo(
    () => buildTransactionSections(filteredTransactions),
    [filteredTransactions],
  );

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_TRANSACTION_FILTERS);
  }, []);

  const {
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    fetchNextPage: fetchNextQueryPage,
  } = query;
  const fetchNextPage = useCallback((): void => {
    if (!hasNextPage || isFetching) return;
    void fetchNextQueryPage({ cancelRefetch: false });
  }, [fetchNextQueryPage, hasNextPage, isFetching]);

  const activeFilterCount = countActiveTransactionFilters(filters);
  const drainingPagesForFilter =
    activeFilterCount > 0 && hasNextPage && !isFetchNextPageError;

  useEffect(() => {
    if (drainingPagesForFilter && !isFetching) fetchNextPage();
  }, [drainingPagesForFilter, fetchNextPage, isFetching]);

  return {
    ...query,
    transactions,
    filteredTransactions,
    sections,
    fundOptions,
    orderOptions,
    filters,
    setFilters,
    resetFilters,
    activeFilterCount,
    total: loadedTransactionsTotal(query.data),
    isRefreshing: query.isRefetching && !query.isFetchingNextPage,
    fetchNextPage,
  };
}
