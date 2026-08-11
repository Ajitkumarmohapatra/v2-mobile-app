import { useTransactionsQuery } from '@/api/queries/wealth/useWealthQueries';
import type { WealthTransactionItem } from '@/api/types/wealth';
import {
  belongsToOrder,
  getTransactionFundLabel,
  getTransactionIdentity,
  getTransactionOrderId,
} from '@/lib/wealth/transaction-identity';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type WealthTransactionTypeFilter = 'all' | 'sip' | 'withdrawal';

export interface WealthTransactionFilters {
  type: WealthTransactionTypeFilter;
  fund: string;
  orderId: string;
}

export interface WealthTransactionFundOption {
  value: string;
  label: string;
  count: number;
}

export interface WealthTransactionOrderOption {
  value: string;
  label: string;
  count: number;
}

export interface WealthTransactionSection {
  title: string;
  monthKey: string;
  totalAmount: number;
  transactionCount: number;
  data: WealthTransactionItem[];
}

export const DEFAULT_TRANSACTION_FILTERS: WealthTransactionFilters = {
  type: 'all',
  fund: '',
  orderId: '',
};

const UNKNOWN_MONTH_KEY = 'undated';
const UNKNOWN_MONTH_TITLE = 'Undated';

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

function normalizeFundName(value: string): string {
  return normalizeText(value).replace(/\s+/g, ' ');
}

export { getTransactionFundLabel, getTransactionOrderId };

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

function applyTransactionFilters(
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

function buildOrderOptions(
  transactions: WealthTransactionItem[],
): WealthTransactionOrderOption[] {
  const optionMap = new Map<string, WealthTransactionOrderOption>();

  for (const transaction of transactions) {
    const value = getTransactionOrderId(transaction);
    if (!value) continue;

    const current = optionMap.get(value);
    optionMap.set(value, {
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
      current.totalAmount += transaction.amount;
      current.transactionCount += 1;
      continue;
    }

    sectionMap.set(monthInfo.key, {
      title: monthInfo.title,
      monthKey: monthInfo.key,
      totalAmount: transaction.amount,
      transactionCount: 1,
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
 * Only the *order* and the *type* can be preselected from a route. A fund can
 * only be filtered from the drawer, whose options are built from the rows on
 * screen — the fund filter compares names exactly, so a name sourced from
 * anywhere but these rows matches nothing. See `activityTransactionsRoute`.
 */
export function useWealthTransactions(
  initial?: WealthTransactionsInitialFilters,
) {
  const query = useTransactionsQuery();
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
    // Drawer filters are local Activity state. Leave them alone while the URL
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

  const orderOptions = useMemo(
    () => buildOrderOptions(transactions),
    [transactions],
  );

  const filteredTransactions = useMemo(
    () => applyTransactionFilters(transactions, filters),
    [filters, transactions],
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
    filters,
    setFilters,
    resetFilters,
    activeFilterCount:
      (filters.type === 'all' ? 0 : 1) +
      (filters.fund ? 1 : 0) +
      (filters.orderId ? 1 : 0),
    isRefreshing: query.isRefetching,
    fetchNextPage,
    hasNextPage: false,
    isFetchingNextPage: false,
  };
}
