import { useTransactionsQuery } from '@/api/queries/wealth/useWealthQueries';
import type { WealthTransactionItem } from '@/api/types/wealth';
import { useCallback, useEffect, useMemo, useState } from 'react';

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

export function getTransactionFundLabel(
  transaction: WealthTransactionItem,
): string {
  return transaction.fundName?.trim() || transaction.schemeName?.trim() || '';
}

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

export function getTransactionOrderId(
  transaction: WealthTransactionItem,
): string {
  return transaction.investmentOrderId?.trim() || transaction.id?.trim() || '';
}

function getTransactionIdentity(transaction: WealthTransactionItem): string {
  // API reuses the same `id` across distinct dated instalments, so the id
  // alone is not unique — key on the full row signature instead.
  return [
    transaction.id ?? '',
    transaction.date,
    transaction.type,
    transaction.amount,
    getTransactionFundLabel(transaction),
  ].join('|');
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
  return getTransactionOrderId(transaction) === selectedOrderId;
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

function buildInitialFilters(
  initialFundName?: string | null,
  initialOrderId?: string | null,
): WealthTransactionFilters {
  return {
    ...DEFAULT_TRANSACTION_FILTERS,
    fund: initialFundName?.trim() || '',
    orderId: initialOrderId?.trim() || '',
  };
}

export function useWealthTransactions(
  initialFundName?: string | null,
  initialOrderId?: string | null,
) {
  const query = useTransactionsQuery();
  const [filters, setFilters] = useState<WealthTransactionFilters>(() =>
    buildInitialFilters(initialFundName, initialOrderId),
  );

  useEffect(() => {
    const fundName = initialFundName?.trim();
    if (!fundName) return;

    setFilters((current) => {
      if (normalizeFundName(current.fund) === normalizeFundName(fundName)) {
        return current;
      }

      return { ...current, fund: fundName };
    });
  }, [initialFundName]);

  useEffect(() => {
    const orderId = initialOrderId?.trim();
    if (!orderId) return;

    setFilters((current) => {
      if (current.orderId === orderId) return current;
      return { ...current, orderId };
    });
  }, [initialOrderId]);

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
