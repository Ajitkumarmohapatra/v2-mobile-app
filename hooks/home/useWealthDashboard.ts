import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  useHoldingsQuery,
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { HomeSipItem } from '@/components/app/home/sip-basket-card';
import { useSubmitGuard } from '@/hooks/shared';
import { logApiError } from '@/lib/observability';
import { buildDashboardSipItems } from '@/lib/wealth/dashboard-model';
import {
  isActiveSipStatus,
  isPendingSipStatus,
} from '@/lib/wealth/sip-order-status';

const FLOW = 'wealth_dashboard';

function money(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

function cadence(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return 'Daily';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function useWealthDashboard() {
  const summary = usePortfolioSummaryQuery();
  const orders = useWealthOrdersQuery();
  const holdings = useHoldingsQuery();
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    for (const [api, error] of [
      ['wealth/portfolio/summary', summary.error],
      ['wealth/investment-order', orders.error],
      ['wealth/holdings', holdings.error],
    ] as const) {
      if (!error) continue;
      logApiError(error, {
        api,
        flow: FLOW,
        screen: 'home',
        action: 'load',
      });
    }
  }, [holdings.error, orders.error, summary.error]);

  const invalidOrderCount =
    orders.data?.data.filter((order) => !order.id?.trim()).length ?? 0;
  useEffect(() => {
    if (!invalidOrderCount) return;
    logApiError(new Error('Malformed investment-order response'), {
      api: 'wealth/investment-order',
      flow: FLOW,
      screen: 'home',
      action: 'normalize',
      safePayload: { invalid_order_count: invalidOrderCount },
    });
  }, [invalidOrderCount]);

  const dashboardItems = useMemo(
    () =>
      buildDashboardSipItems(
        orders.data?.data ?? [],
        holdings.data?.holdings ?? [],
      ),
    [holdings.data?.holdings, orders.data?.data],
  );

  const items = useMemo(
    () =>
      dashboardItems.map<HomeSipItem>((item) => {
        const pending = isPendingSipStatus(item.status);
        const gain = item.gainAmount;
        const gainPercent = item.gainPercentage;
        const backendReturns =
          gain != null && gainPercent != null
            ? `${gain >= 0 ? '+' : '-'}${money(Math.abs(gain))} (${gain >= 0 ? '+' : ''}${gainPercent.toFixed(2)}%)`
            : undefined;

        // Value and returns are the user's real money. When the backend has
        // not supplied them — a brand-new SIP, or a failed holdings fetch —
        // they are left undefined and the card omits those rows, exactly as it
        // already does for a pending mandate. Never substitute a stand-in
        // figure: an invented balance reads as fact.
        return {
          id: item.id,
          name: item.name || 'Fund Basket',
          amount: money(item.sipAmount),
          cadence: cadence(item.frequency),
          value:
            pending || item.currentMarketValue == null
              ? undefined
              : money(item.currentMarketValue),
          returns: pending ? undefined : backendReturns,
          status: pending ? 'mandate-pending' : undefined,
        };
      }),
    [dashboardItems],
  );

  const pending = useMemo(
    () =>
      items.filter((_, index) =>
        isPendingSipStatus(dashboardItems[index]?.status),
      ),
    [dashboardItems, items],
  );
  const active = useMemo(
    () =>
      items.filter((_, index) =>
        isActiveSipStatus(dashboardItems[index]?.status),
      ),
    [dashboardItems, items],
  );

  const runRetry = useCallback(async () => {
    setRetrying(true);
    try {
      await Promise.all([
        summary.refetch({ throwOnError: true }),
        orders.refetch({ throwOnError: true }),
        holdings.refetch({ throwOnError: true }),
      ]);
    } catch (error) {
      logApiError(error, {
        api: 'wealth/dashboard',
        flow: FLOW,
        screen: 'home',
        action: 'retry',
      });
    } finally {
      setRetrying(false);
    }
  }, [holdings, orders, summary]);
  const guardedRetry = useSubmitGuard(runRetry);
  const retry = useCallback(async () => {
    await guardedRetry();
  }, [guardedRetry]);

  const summaryUnavailable = summary.isError && !summary.data;
  const ordersUnavailable = orders.isError && !orders.data;

  return {
    summary: summary.data,
    pending,
    active,
    loading:
      (!summary.data && summary.isLoading) ||
      (!orders.data && orders.isLoading),
    fatalError: summaryUnavailable && ordersUnavailable,
    hasError: summary.isError || orders.isError || holdings.isError,
    ordersUnavailable,
    error: summary.error ?? orders.error ?? holdings.error,
    retry,
    refreshing:
      retrying ||
      summary.isFetching ||
      orders.isFetching ||
      holdings.isFetching,
  };
}
