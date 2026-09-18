import { readCachedOrderHydration } from '@/api/queries/wealth/read-order-hydration';
import {
  useFundsQuery,
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { HomeSipItem } from '@/components/app/home/sip-basket-card';
import { useRefetchOnRefocus, useSubmitGuard } from '@/hooks/shared';
import {
  buildActivityCards,
  buildActivityOverview,
  isSetupOrder,
  type ActivityCard,
  type ActivityOverview,
} from '@/lib/home/activity-model';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { buildDashboardSipItems } from '@/lib/wealth/dashboard-model';
import { ordersCarryFundAlias } from '@/lib/wealth/fund-display-name';
import { openSipDetails } from '@/lib/wealth/sip-navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';

const FLOW = 'wealth_sip_list';

export interface UseActivityScreen {
  overview: ActivityOverview;
  cards: ActivityCard[];
  /** Terminal orders must not offer a setup resume action. */
  setups: HomeSipItem[];
  loading: boolean;
  /** Order membership is unavailable, so no list or empty state is truthful. */
  fatalError: boolean;
  hasError: boolean;
  error: unknown;
  refreshing: boolean;
  retry: () => Promise<void>;
}

function formatAmount(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

function formatCadence(frequency: string, isSip: boolean): string {
  if (!isSip) return 'One-time';
  const normalized = frequency.trim().toLowerCase();
  if (!normalized) return 'Daily';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

/** Share dashboard queries; read optional enrichment from cache to avoid fan-out. */
export function useActivityScreen(): UseActivityScreen {
  const queryClient = useQueryClient();
  const summary = usePortfolioSummaryQuery();
  const orders = useWealthOrdersQuery();
  // The catalogue is read only for a name the list did not carry itself.
  const funds = useFundsQuery({
    enabled:
      orders.data !== undefined && !ordersCarryFundAlias(orders.data.data),
  });
  const [retrying, setRetrying] = useState(false);

  // A screen a user can sit on across a webhook or the 2 AM reconcile. The
  // orders key is shared, so this refetch settles every mounted observer.
  useRefetchOnRefocus(orders.refetch);

  const rawOrders = orders.data?.data;
  const hydrated = useMemo(
    () => (rawOrders ? readCachedOrderHydration(queryClient, rawOrders) : []),
    // Re-read the cache whenever the list itself changes; a detail or history
    // read that lands later is picked up on the next list refresh, which the
    // refocus refetch above provides.
    [queryClient, rawOrders],
  );

  // A setup still in progress is a resume card above the list, never a card
  // in it — the backend files it under `needs_you` like a failed order, and
  // without this split it would be drawn twice.
  const cards = useMemo(
    () =>
      buildActivityCards(
        hydrated.filter((order) => !isSetupOrder(order)),
        {
          funds: funds.data,
          pending: summary.data?.pendingPayments,
        },
      ),
    [hydrated, funds.data, summary.data?.pendingPayments],
  );

  const overview = useMemo(
    () => buildActivityOverview(summary.data, hydrated, cards),
    [summary.data, hydrated, cards],
  );

  const setups = useMemo<HomeSipItem[]>(
    () =>
      buildDashboardSipItems(hydrated.filter(isSetupOrder), funds.data).map(
        (item) => ({
          id: item.id,
          name: item.name || 'Fund Basket',
          displayName: item.displayName || item.name || 'Fund Basket',
          amount: formatAmount(item.sipAmount),
          cadence: formatCadence(item.frequency, item.isSip),
          setup: item.listSetup
            ? {
                label: item.listSetup.label,
                tone: item.listSetup.tone,
                step: item.listSetup.step,
                onResume: () => openSipDetails(item.id),
              }
            : undefined,
        }),
      ),
    [hydrated, funds.data],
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
    overview,
    cards,
    setups,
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
