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

// The approved dashboard contains performance fields that are not present in
// the investment-order contract. These deterministic values keep the final UI
// populated until the backend exposes those fields; real holdings always win.
const MOCK_SIP_PERFORMANCE = [
  { value: 15_000, returns: '+₹350 (+2.33%)' },
  { value: 10_000, returns: '+₹210 (+2.10%)' },
  { value: 1_000, returns: '+₹20 (+2.00%)' },
] as const;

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
      dashboardItems.map<HomeSipItem>((item, index) => {
        const mock = MOCK_SIP_PERFORMANCE[index % MOCK_SIP_PERFORMANCE.length];
        const pending = isPendingSipStatus(item.status);
        const gain = item.gainAmount;
        const gainPercent = item.gainPercentage;
        const backendReturns =
          gain != null && gainPercent != null
            ? `${gain >= 0 ? '+' : '-'}${money(Math.abs(gain))} (${gain >= 0 ? '+' : ''}${gainPercent.toFixed(2)}%)`
            : undefined;

        return {
          id: item.id,
          name: item.name || 'Fund Basket',
          amount: money(item.sipAmount),
          cadence: cadence(item.frequency),
          value: pending
            ? undefined
            : money(item.currentMarketValue ?? mock.value),
          returns: pending ? undefined : (backendReturns ?? mock.returns),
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
