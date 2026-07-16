import {
  useHoldingsQuery,
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { HomeSipItem } from '@/lib/mock/home-data';
import { logApiError } from '@/lib/observability';
import { useEffect, useMemo } from 'react';

const pendingStatuses = new Set([
  'amount_selected',
  'bank_linked',
  'mandate_pending',
  'consent_pending',
  'consent_verified',
]);
function money(value: number) {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}
function toItem(order: {
  id: string;
  fundName: string;
  sipAmount: number;
  frequency: string;
  currentMarketValue: number;
  gainsOrLoss: number;
  percentageGainsOrLoss: number;
  status: string;
}): HomeSipItem {
  const pending = pendingStatuses.has(order.status.toLowerCase());
  return {
    id: order.id,
    name: order.fundName,
    amount: money(order.sipAmount),
    cadence:
      order.frequency.charAt(0).toUpperCase() +
      order.frequency.slice(1).toLowerCase(),
    value:
      order.currentMarketValue > 0
        ? money(order.currentMarketValue)
        : undefined,
    returns: order.gainsOrLoss
      ? `${money(order.gainsOrLoss)} (${order.percentageGainsOrLoss.toFixed(2)}%)`
      : undefined,
    status: pending ? 'mandate-pending' : undefined,
  };
}
export function useWealthDashboard() {
  const summary = usePortfolioSummaryQuery();
  const orders = useWealthOrdersQuery();
  const holdings = useHoldingsQuery();
  useEffect(() => {
    for (const [api, query] of [
      ['wealth/portfolio/summary', summary],
      ['wealth/investment-order', orders],
      ['wealth/holdings', holdings],
    ] as const) {
      if (query.error)
        logApiError(query.error, {
          api,
          flow: 'wealth_dashboard',
          screen: 'home',
          action: 'initial_load',
          safePayload: {},
        });
    }
    // Query result objects are unstable; error identities are the intended signal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdings.error, orders.error, summary.error]);
  const items = useMemo(
    () => (orders.data?.data ?? []).map(toItem),
    [orders.data],
  );
  const pending = items.filter((_, index) =>
    pendingStatuses.has((orders.data?.data[index]?.status ?? '').toLowerCase()),
  );
  const active = items.filter(
    (_, index) =>
      !pendingStatuses.has(
        (orders.data?.data[index]?.status ?? '').toLowerCase(),
      ) &&
      !['order_cancelled', 'order_failed'].includes(
        (orders.data?.data[index]?.status ?? '').toLowerCase(),
      ),
  );
  return {
    summary: summary.data,
    pending,
    active,
    loading: summary.isLoading || orders.isLoading || holdings.isLoading,
    hasError: summary.isError || orders.isError || holdings.isError,
    retry: () =>
      Promise.all([summary.refetch(), orders.refetch(), holdings.refetch()]),
    refreshing: summary.isFetching || orders.isFetching || holdings.isFetching,
  };
}
