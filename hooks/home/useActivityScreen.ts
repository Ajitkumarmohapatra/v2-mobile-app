import { useFundInDepthList } from '@/api/queries/wealth/useFundInDepth';
import {
  useHoldingsQuery,
  useInvestmentOrderMoney,
  usePortfolioSummaryQuery,
  useTransactionsQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { useWealthDashboard } from '@/hooks/home/useWealthDashboard';
import {
  buildActivitySipItems,
  buildMonthlySavings,
  buildReturnsLine,
  buildTotalValue,
  countByStatus,
  groupByCadence,
  ungroupedItems,
  type ActivityCadenceGroup,
  type ActivityMonthlySavings,
  type ActivityReturnsLine,
  type ActivitySipItem,
  type ActivityStatusKey,
  type ActivityTotalValue,
} from '@/lib/home/activity-model';
import { logApiError } from '@/lib/observability';
import {
  resolveFundAnnualReturn,
  type FundAnnualReturn,
} from '@/lib/wealth/fund-returns';
import { useEffect, useMemo } from 'react';

const FLOW = 'activity';

export interface ActivityBucket {
  items: ActivitySipItem[];
  groups: ActivityCadenceGroup[];
  /** Orders whose frequency is neither daily nor monthly. */
  ungrouped: ActivitySipItem[];
}

export interface UseActivityScreen {
  totalValue: ActivityTotalValue;
  savings: ActivityMonthlySavings;
  counts: Record<ActivityStatusKey, number>;
  buckets: Record<ActivityStatusKey, ActivityBucket>;
  /**
   * Unfinished setups and failed orders, already carrying their stage label and
   * resume handler. Borrowed wholesale from the Invest dashboard so both
   * screens describe a half-finished SIP in exactly the same words.
   */
  needsAttention: ReturnType<typeof useWealthDashboard>['pending'];
  /** The `≈x% p.a. · vs FD` line for one SIP, or null when its ISIN is unknown. */
  returnsFor: (item: ActivitySipItem) => ActivityReturnsLine | null;
  loading: boolean;
  /** Neither the summary nor the order list survived — nothing to render. */
  fatalError: boolean;
  /** Something failed, but enough arrived to draw the screen. */
  hasError: boolean;
  error: unknown;
  refreshing: boolean;
  retry: () => Promise<void>;
}

/**
 * Everything the Activity section of the home shell renders.
 *
 * Every query here is one the Invest dashboard already holds, keyed identically,
 * so mounting Activity beside it costs no extra requests — only the per-fund
 * fact sheets, which are fetched once per ISIN and shared with the SIP create
 * and detail screens through the same cache key.
 */
export function useActivityScreen(): UseActivityScreen {
  const summary = usePortfolioSummaryQuery();
  const orders = useWealthOrdersQuery();
  const holdings = useHoldingsQuery();
  const transactions = useTransactionsQuery();
  const dashboard = useWealthDashboard();

  // Per-order money for every order the screen lists. One read each, keyed the
  // same way the detail screen keys its own, so opening a card hits a warm
  // cache rather than refetching what this list already asked for.
  const orderIds = useMemo(
    () => (orders.data?.data ?? []).map((order) => order.id).filter(Boolean),
    [orders.data?.data],
  );
  const orderMoney = useInvestmentOrderMoney(orderIds);

  const items = useMemo(
    () =>
      buildActivitySipItems(
        orders.data?.data ?? [],
        holdings.data?.holdings ?? [],
        transactions.data?.data ?? [],
        orderMoney,
      ),
    [
      holdings.data?.holdings,
      orderMoney,
      orders.data?.data,
      transactions.data?.data,
    ],
  );

  // Fact sheets are only ever read for SIPs the screen actually lists, and a
  // cancelled order's trailing return is not a figure anyone acts on.
  const isins = useMemo(
    () =>
      items
        .filter(
          (item) => item.statusKey === 'active' || item.statusKey === 'paused',
        )
        .map((item) => item.isin),
    [items],
  );
  const fundDetails = useFundInDepthList(isins);

  const buckets = useMemo<Record<ActivityStatusKey, ActivityBucket>>(() => {
    const bucketOf = (key: ActivityStatusKey): ActivityBucket => {
      const bucketItems = items.filter((item) => item.statusKey === key);
      return {
        items: bucketItems,
        groups: groupByCadence(bucketItems),
        ungrouped: ungroupedItems(bucketItems),
      };
    };
    return {
      active: bucketOf('active'),
      paused: bucketOf('paused'),
      cancelled: bucketOf('cancelled'),
    };
  }, [items]);

  const returnsFor = useMemo(() => {
    const cache = new Map<string, ActivityReturnsLine>();
    return (item: ActivitySipItem): ActivityReturnsLine | null => {
      const isin = item.isin?.trim().toUpperCase();
      if (!isin) return null;
      const cached = cache.get(isin);
      if (cached) return cached;
      // A missing sheet is not a missing line: `resolveFundAnnualReturn` falls
      // back to the house rate and marks it, so the card can say the figure is
      // indicative instead of dropping the comparison altogether.
      const annual: FundAnnualReturn = resolveFundAnnualReturn(
        fundDetails[isin],
      );
      const line = buildReturnsLine(annual);
      cache.set(isin, line);
      return line;
    };
  }, [fundDetails]);

  useEffect(() => {
    for (const [api, error] of [
      ['wealth/portfolio/summary', summary.error],
      ['wealth/investment-order', orders.error],
      ['wealth/holdings', holdings.error],
      ['wealth/transactions', transactions.error],
    ] as const) {
      if (!error) continue;
      logApiError(error, {
        api,
        flow: FLOW,
        screen: 'home',
        action: 'load',
      });
    }
  }, [holdings.error, orders.error, summary.error, transactions.error]);

  const summaryUnavailable = summary.isError && !summary.data;
  const ordersUnavailable = orders.isError && !orders.data;

  return {
    totalValue: buildTotalValue(summary.data ?? {}),
    savings: buildMonthlySavings(buckets.active.items),
    counts: countByStatus(items),
    buckets,
    needsAttention: dashboard.pending,
    returnsFor,
    loading:
      (!summary.data && summary.isLoading) ||
      (!orders.data && orders.isLoading),
    fatalError: summaryUnavailable && ordersUnavailable,
    hasError:
      summary.isError ||
      orders.isError ||
      holdings.isError ||
      transactions.isError,
    error:
      summary.error ?? orders.error ?? holdings.error ?? transactions.error,
    // The dashboard hook owns the refetch: it invalidates the per-order mandate
    // queries too, which the "Needs attention" strip reads its stage from.
    refreshing: dashboard.refreshing,
    retry: dashboard.retry,
  };
}
