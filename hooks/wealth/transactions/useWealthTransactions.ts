import {
  useTransactionsQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type {
  WealthTransactionItem,
  WealthTransactionMonth,
} from '@/api/types/wealth';
import { logWarn } from '@/lib/observability';
import {
  getTransactionDayKey,
  getTransactionMonth,
  isWithdrawal,
  sumTransactionMovement,
  TRANSACTION_STATUS_FILTER_OPTIONS,
} from '@/lib/wealth/transaction-display';
import {
  belongsToOrder,
  getTransactionFundLabel,
  statusToken,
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
  /** A `TRANSACTION_STATUS_FILTER_OPTIONS` value, or '' for all. */
  status: string;
  /** Inclusive IST day bounds as `YYYY-MM-DD`; '' for open-ended. */
  dateFrom: string;
  dateTo: string;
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
  totalMovement: number | null;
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
  status: '',
  dateFrom: '',
  dateTo: '',
  fund: '',
  orderId: '',
};

/** The date range counts once: one filter, whether one bound is set or both. */
export function countActiveTransactionFilters(
  filters: WealthTransactionFilters,
): number {
  return [
    filters.type,
    filters.status,
    filters.dateFrom || filters.dateTo,
    filters.fund,
    filters.orderId,
  ].filter(Boolean).length;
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

function matchesStatusFilter(
  transaction: WealthTransactionItem,
  selectedStatus: string,
): boolean {
  if (!selectedStatus) return true;
  const option = TRANSACTION_STATUS_FILTER_OPTIONS.find(
    ({ value }) => value === selectedStatus,
  );
  return option?.statuses.includes(statusToken(transaction.status)) ?? false;
}

/**
 * Compared on the IST day the row displays, so a row dated 17 Sept is inside a
 * 17 Sept bound whatever the device clock says. A row with no readable date
 * cannot be claimed to be in any range.
 */
function matchesDateFilter(
  transaction: WealthTransactionItem,
  dateFrom: string,
  dateTo: string,
): boolean {
  if (!dateFrom && !dateTo) return true;
  const day = getTransactionDayKey(transaction.date);
  if (!day) return false;
  return (!dateFrom || day >= dateFrom) && (!dateTo || day <= dateTo);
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
      matchesStatusFilter(transaction, filters.status) &&
      matchesDateFilter(transaction, filters.dateFrom, filters.dateTo) &&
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
  const rowsByMonth = new Map<
    string,
    { title: string; data: WealthTransactionItem[] }
  >();

  for (const transaction of transactions) {
    const { key, title } = getMonthInfo(transaction);
    const month = rowsByMonth.get(key) ?? { title, data: [] };
    month.data.push(transaction);
    rowsByMonth.set(key, month);
  }

  return sortSections(
    [...rowsByMonth].map(([monthKey, { title, data }]) => ({
      title,
      monthKey,
      transactionCount: data.length,
      totalMovement: sumTransactionMovement(data),
      data,
    })),
  );
}

function sortSections(
  sections: WealthTransactionSection[],
): WealthTransactionSection[] {
  return sections.sort((left, right) => {
    if (left.monthKey === UNKNOWN_MONTH_KEY) return 1;
    if (right.monthKey === UNKNOWN_MONTH_KEY) return -1;
    return right.monthKey.localeCompare(left.monthKey);
  });
}

function withoutMovement(
  sections: WealthTransactionSection[],
): WealthTransactionSection[] {
  return sections.map((section) => ({ ...section, totalMovement: null }));
}

function withKnownMonths(
  sections: WealthTransactionSection[],
  months: WealthTransactionMonth[],
  partialMonthKey: string | null,
): WealthTransactionSection[] {
  const countByMonth = new Map(
    months.map(({ month, count }) => [month, count]),
  );
  const loadedKeys = new Set(sections.map((section) => section.monthKey));

  const known = sections.map((section) => {
    const count = countByMonth.get(section.monthKey);
    if (count !== undefined) return withKnownCount(section, count);
    if (section.monthKey !== partialMonthKey) return section;
    return { ...section, totalMovement: null };
  });

  const placeholders = months
    .filter(({ month }) => !loadedKeys.has(month))
    .flatMap(({ month, count }) => {
      const info = getTransactionMonth(`${month}-01`);
      if (!info) return [];
      return [
        {
          title: info.title,
          monthKey: month,
          transactionCount: count,
          totalMovement: null,
          data: [],
        },
      ];
    });

  return sortSections([...known, ...placeholders]);
}

function withKnownCount(
  section: WealthTransactionSection,
  count: number,
): WealthTransactionSection {
  return {
    ...section,
    transactionCount: count,
    totalMovement: section.data.length === count ? section.totalMovement : null,
  };
}

export interface WealthTransactionsInitialFilters {
  orderId?: string | null;
  type?: string | null;
  status?: string | null;
  from?: string | null;
  to?: string | null;
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

function dayKeyParam(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? '';
  return DAY_KEY.test(trimmed) ? trimmed : '';
}

/**
 * A route names a status; the drawer selects an option. Statuses that share a
 * label share one option (`submitted` and `processing` are both "Processing"),
 * so the deep link resolves to that option's value, and a status this build
 * does not know drops rather than filtering every row out.
 */
function statusFilterParam(value: string | null | undefined): string {
  const selected = statusToken(value);
  if (!selected) return '';
  return (
    TRANSACTION_STATUS_FILTER_OPTIONS.find(({ statuses }) =>
      statuses.includes(selected),
    )?.value ?? ''
  );
}

/** The filters a route can own. Anything else stays local drawer state. */
function routeOwnedFilters(
  initial?: WealthTransactionsInitialFilters,
): Pick<
  WealthTransactionFilters,
  'orderId' | 'type' | 'status' | 'dateFrom' | 'dateTo'
> {
  return {
    orderId: initial?.orderId?.trim() || '',
    type: initial?.type?.trim().toLowerCase() || '',
    status: statusFilterParam(initial?.status),
    dateFrom: dayKeyParam(initial?.from),
    dateTo: dayKeyParam(initial?.to),
  };
}

function buildInitialFilters(
  initial?: WealthTransactionsInitialFilters,
): WealthTransactionFilters {
  return { ...DEFAULT_TRANSACTION_FILTERS, ...routeOwnedFilters(initial) };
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
  const [filters, setFilters] = useState<WealthTransactionFilters>(() =>
    buildInitialFilters(initial),
  );
  const routeFilters = routeOwnedFilters(initial);
  const routeOwnsFilters = Object.values(routeFilters).some(Boolean);
  const routePreviouslyOwnedFilters = useRef(routeOwnsFilters);
  const { orderId: routeOrderId, type: routeType } = routeFilters;
  const { status: routeStatus, dateFrom: routeFrom } = routeFilters;
  const { dateTo: routeTo } = routeFilters;

  useEffect(() => {
    // Drawer filters are local History state. Leave them alone while the URL
    // has never owned a filter; if a filtered deep link is opened or cleared,
    // however, every route-owned filter must move with it.
    if (!routeOwnsFilters && !routePreviouslyOwnedFilters.current) return;
    routePreviouslyOwnedFilters.current = routeOwnsFilters;
    const next = {
      orderId: routeOrderId,
      type: routeType,
      status: routeStatus,
      dateFrom: routeFrom,
      dateTo: routeTo,
    };

    setFilters((current) => {
      if (
        current.orderId === next.orderId &&
        current.type === next.type &&
        current.status === next.status &&
        current.dateFrom === next.dateFrom &&
        current.dateTo === next.dateTo
      ) {
        return current;
      }
      return { ...current, ...next };
    });
  }, [
    routeOwnsFilters,
    routeOrderId,
    routeType,
    routeStatus,
    routeFrom,
    routeTo,
  ]);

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

  const {
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    fetchNextPage: fetchNextQueryPage,
  } = query;
  const activeFilterCount = countActiveTransactionFilters(filters);
  const knownMonths = query.data?.pages[0]?.meta.months;
  const oldestLoaded = transactions.at(-1);
  const oldestLoadedDay = oldestLoaded
    ? getTransactionDayKey(oldestLoaded.date)
    : null;
  const reachedDateStart = Boolean(
    filters.dateFrom && oldestLoadedDay && oldestLoadedDay < filters.dateFrom,
  );
  const canLoadMore = hasNextPage && !reachedDateStart;
  const filterPagesPending = activeFilterCount > 0 && canLoadMore;
  const drainingPagesForFilter = filterPagesPending && !isFetchNextPageError;

  const sections = useMemo(() => {
    const loaded = buildTransactionSections(filteredTransactions);
    if (activeFilterCount) {
      return filterPagesPending ? withoutMovement(loaded) : loaded;
    }
    const partialMonthKey =
      hasNextPage && oldestLoaded ? getMonthInfo(oldestLoaded).key : null;
    return withKnownMonths(loaded, knownMonths ?? [], partialMonthKey);
  }, [
    activeFilterCount,
    filterPagesPending,
    filteredTransactions,
    hasNextPage,
    knownMonths,
    oldestLoaded,
  ]);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_TRANSACTION_FILTERS);
  }, []);

  const fetchNextPage = useCallback((): void => {
    if (!hasNextPage || isFetching) return;
    void fetchNextQueryPage({ cancelRefetch: false });
  }, [fetchNextQueryPage, hasNextPage, isFetching]);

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
    filterPagesPending,
    canLoadMore,
    supportsMonthNavigation: knownMonths !== undefined,
    total: loadedTransactionsTotal(query.data),
    isRefreshing: query.isRefetching && !query.isFetchingNextPage,
    fetchNextPage,
  };
}
