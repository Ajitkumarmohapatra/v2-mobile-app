import { useFundInDepthList } from '@/api/queries/wealth/useFundInDepth';
import {
  useFundsQuery,
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { useWealthDashboard } from '@/hooks/home/useWealthDashboard';
import { useRefetchOnRefocus, useSubmitGuard } from '@/hooks/shared';
import {
  buildActivityOtherInvestment,
  buildActivitySipItems,
  buildCadenceBuckets,
  buildMonthlySavings,
  buildReturnsLine,
  buildTotalValue,
  type ActivityCadenceBucket,
  type ActivityMonthlySavings,
  type ActivityOtherInvestment,
  type ActivityReturnsLine,
  type ActivitySipItem,
  type ActivityTotalValue,
} from '@/lib/home/activity-model';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { ordersCarryFundAlias } from '@/lib/wealth/fund-display-name';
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
  otherInvestment: ActivityOtherInvestment | null;
  /**
   * Unfinished setups, already carrying their stage label and resume handler.
   * Borrowed from the Invest dashboard so both screens describe a half-finished
   * SIP in exactly the same words. Terminal orders are not among them — the
   * dashboard drops them, and this screen lists them in the cadence tabs.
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
  const funds = useFundsQuery({
    enabled:
      orders.data !== undefined && !ordersCarryFundAlias(orders.data.data),
  });
  const dashboard = useWealthDashboard();
  const [retrying, setRetrying] = useState(false);

  const items = useMemo(
    () =>
      buildActivitySipItems(
        dashboard.orders ?? orders.data?.data ?? [],
        funds.data,
      ),
    [dashboard.orders, orders.data?.data, funds.data],
  );

  const otherInvestment = buildActivityOtherInvestment(orders.data?.other);

  // A screen a user can sit on across a webhook or the 2 AM reconcile. The
  // orders key is shared, so this refetch settles every mounted observer.
  useRefetchOnRefocus(orders.refetch);

  const cadences = useMemo(() => buildCadenceBuckets(items), [items]);

  const needsAttention = dashboard.pending;

  const isins = useMemo(
    () =>
      items.filter((item) => item.statusKey != null).map((item) => item.isin),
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
    ] as const) {
      if (!error) continue;
      logApiError(error, {
        api,
        flow: FLOW,
        screen: 'list',
        action: 'load',
      });
    }
  }, [orders.error, summary.error]);

  const summaryUnavailable = isQueryUnavailable(summary);
  const ordersUnavailable = isQueryUnavailable(orders);
  const runRetry = useCallback(async () => {
    setRetrying(true);
    try {
      await refetchUnavailableQueries([summary, orders]);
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
  }, [orders, summary]);
  const guardedRetry = useSubmitGuard(runRetry);
  const retry = useCallback(async () => {
    await guardedRetry();
  }, [guardedRetry]);

  return {
    totalValue: buildTotalValue(summary.data ?? {}),
    savings: buildMonthlySavings(activeItems),
    cadences,
    otherInvestment,
    needsAttention,
    returnsFor,
    loading:
      (summary.data === undefined && summary.isLoading) ||
      (orders.data === undefined && orders.isLoading),
    fatalError: ordersUnavailable,
    hasError: summaryUnavailable || ordersUnavailable,
    error:
      (summaryUnavailable ? summary.error : undefined) ??
      (ordersUnavailable ? orders.error : undefined),
    refreshing: retrying || summary.isFetching || orders.isFetching,
    retry,
  };
}
