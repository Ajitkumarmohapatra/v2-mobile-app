import { useFundInDepthList } from '@/api/queries/wealth/useFundInDepth';
import {
  useHoldingsQuery,
  useInvestmentOrderMoney,
  usePortfolioSummaryQuery,
  useTransactionsQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { useWealthDashboard } from '@/hooks/home/useWealthDashboard';
import { useRefetchOnRefocus, useSubmitGuard } from '@/hooks/shared';
import {
  buildActivitySipItems,
  buildCadenceBuckets,
  buildMonthlySavings,
  buildReturnsLine,
  buildTotalValue,
  type ActivityCadenceBucket,
  type ActivityMonthlySavings,
  type ActivityReturnsLine,
  type ActivitySipItem,
  type ActivityTotalValue,
} from '@/lib/home/activity-model';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import {
  resolveFundAnnualReturn,
  type FundAnnualReturn,
} from '@/lib/wealth/fund-returns';
import { useCallback, useEffect, useMemo, useState } from 'react';

const FLOW = 'wealth_sip_list';

export interface UseActivityScreen {
  totalValue: ActivityTotalValue;
  savings: ActivityMonthlySavings;
  /** One per cadence tab, in tab order. Empty tabs included, counts and all. */
  cadences: ActivityCadenceBucket[];
  /**
   * Unfinished setups, already carrying their stage label and resume handler.
   * Borrowed from the Invest dashboard so both screens describe a half-finished
   * SIP in exactly the same words — minus the failed orders, which this screen
   * lists in the cadence tabs instead.
   */
  needsAttention: ReturnType<typeof useWealthDashboard>['pending'];
  /** The `≈x% p.a. · vs FD` line for one SIP, or null when its ISIN is unknown. */
  returnsFor: (item: ActivitySipItem) => ActivityReturnsLine | null;
  loading: boolean;
  /** Order membership is unavailable, so no list or empty bucket is truthful. */
  fatalError: boolean;
  /** Something failed, but enough arrived to draw the screen. */
  hasError: boolean;
  error: unknown;
  refreshing: boolean;
  retry: () => Promise<void>;
}

/**
 * Everything the standalone investment-list screen renders.
 *
 * Every query here is one the Invest dashboard already holds, keyed
 * identically, so the duplicate observers share the same aggregate requests.
 */
export function useActivityScreen(): UseActivityScreen {
  const summary = usePortfolioSummaryQuery();
  const orders = useWealthOrdersQuery();
  const holdings = useHoldingsQuery();
  const transactions = useTransactionsQuery();
  const dashboard = useWealthDashboard();
  const [retrying, setRetrying] = useState(false);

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

  // A screen a user can sit on across a webhook or the 2 AM reconcile. The
  // orders key is shared, so this refetch settles every mounted observer.
  useRefetchOnRefocus(orders.refetch);

  const cadences = useMemo(() => buildCadenceBuckets(items), [items]);

  /**
   * Failed orders are listed once, in the cadence tabs — not twice.
   *
   * The dashboard's pending bucket covers unfinished setup *and* failure,
   * which is right on Invest home where nothing else lists a failed order. Here
   * the cadence list carries it under its own Failed filter, so leaving it in
   * the section above too would print one SIP as two.
   */
  const failedIds = useMemo(
    () =>
      new Set(
        items.filter((item) => item.statusKey === 'failed').map((i) => i.id),
      ),
    [items],
  );
  const needsAttention = useMemo(
    () => dashboard.pending.filter((item) => !failedIds.has(item.id)),
    [dashboard.pending, failedIds],
  );

  // Fact sheets are only ever read for SIPs the screen actually lists, and a
  // cancelled order's trailing return is not a figure anyone acts on.
  const isins = useMemo(
    () =>
      items
        .filter((item) => item.statusKey === 'active')
        .map((item) => item.isin),
    [items],
  );
  const fundDetails = useFundInDepthList(isins);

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

  // The savings card speaks for the whole screen, not the open tab: it is what
  // the user is putting away in total, whichever cadence they are looking at.
  const activeItems = useMemo(
    () => items.filter((item) => item.statusKey === 'active'),
    [items],
  );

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
        screen: 'list',
        action: 'load',
      });
    }
  }, [holdings.error, orders.error, summary.error, transactions.error]);

  const summaryUnavailable = isQueryUnavailable(summary);
  const ordersUnavailable = isQueryUnavailable(orders);
  // Money sources, not membership: losing one costs the invested / current
  // columns a figure, so it earns the inline banner but never the whole screen.
  const moneyUnavailable =
    isQueryUnavailable(holdings) || isQueryUnavailable(transactions);

  const runRetry = useCallback(async () => {
    setRetrying(true);
    try {
      await refetchUnavailableQueries([
        summary,
        orders,
        holdings,
        transactions,
      ]);
    } catch (error) {
      logApiError(error, {
        api: 'wealth/activity',
        flow: FLOW,
        screen: 'list',
        action: 'retry',
      });
    } finally {
      setRetrying(false);
    }
  }, [holdings, orders, summary, transactions]);
  const guardedRetry = useSubmitGuard(runRetry);
  const retry = useCallback(async () => {
    await guardedRetry();
  }, [guardedRetry]);

  return {
    totalValue: buildTotalValue(summary.data ?? {}),
    savings: buildMonthlySavings(activeItems),
    cadences,
    needsAttention,
    returnsFor,
    loading:
      (summary.data === undefined && summary.isLoading) ||
      (orders.data === undefined && orders.isLoading),
    fatalError: ordersUnavailable,
    hasError: summaryUnavailable || ordersUnavailable || moneyUnavailable,
    error:
      (summaryUnavailable ? summary.error : undefined) ??
      (ordersUnavailable ? orders.error : undefined),
    refreshing:
      retrying ||
      summary.isFetching ||
      orders.isFetching ||
      holdings.isFetching ||
      transactions.isFetching,
    retry,
  };
}
