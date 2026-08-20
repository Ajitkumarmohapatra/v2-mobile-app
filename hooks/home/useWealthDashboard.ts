import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { HomeSipItem } from '@/components/app/home/sip-basket-card';
import { useRefetchOnRefocus, useSubmitGuard } from '@/hooks/shared';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import type { WealthDashboardSipItem } from '@/lib/wealth/dashboard-model';
import { buildDashboardSipItems } from '@/lib/wealth/dashboard-model';
import { openSipDetails } from '@/lib/wealth/sip-navigation';
import { isLiveSipStatus } from '@/lib/wealth/sip-order-status';
import { useCallback, useEffect, useMemo, useState } from 'react';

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
  const [retrying, setRetrying] = useState(false);

  // Order statuses move server-side, on a webhook or the nightly
  // reconciliation, so the list a returning user is shown has to be re-read
  // rather than replayed from cache.
  useRefetchOnRefocus(orders.refetch);

  /**
   * Every pending SIP opens its own details page — never a bare wizard screen.
   *
   * The card used to jump straight to the step it guessed the order was on,
   * which is how a resume could land on a screen that had no idea which order it
   * was for. Details is the one place that reads the exact order back, shows its
   * real mandate state, and owns the "Continue SIP" decision.
   */
  const resumeSip = useCallback((item: WealthDashboardSipItem) => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_SIP_RESUMED, {
      status: item.status,
    });
    openSipDetails(item.id);
  }, []);

  useEffect(() => {
    for (const [api, error] of [
      ['wealth/portfolio/summary', summary.error],
      ['wealth/investment-order', orders.error],
    ] as const) {
      if (!error) continue;
      logApiError(error, {
        api,
        flow: FLOW,
        screen: 'home',
        action: 'load',
      });
    }
  }, [orders.error, summary.error]);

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
    () => buildDashboardSipItems(orders.data?.data ?? []),
    [orders.data?.data],
  );

  const items = useMemo(
    () =>
      dashboardItems.map<HomeSipItem>((item) => {
        // `getSipStageModel` is the details screen's answer: it resolves the
        // exact step from the per-order mandate status and the details/KYC
        // gates. This list reads none of those, and the model called without
        // them returns "Checking AutoPay" / "Resolving next step" — grey
        // non-answers. The list model owns the list's line instead.
        const setup = item.listSetup;

        return {
          id: item.id,
          name: item.name || 'Fund Basket',
          amount: money(item.sipAmount),
          cadence: cadence(item.frequency),
          // Aggregate transactions are paginated and holdings are fund-scoped.
          // Without exact order truth, list cards omit value and returns.
          status: {
            label: item.statusLabel,
            tone: item.statusTone,
          },
          setup: setup
            ? {
                label: setup.label,
                tone: setup.tone,
                // Always available: opening the order's own page is valid even
                // for a stage with no user action, and it is where the next step
                // is decided.
                onResume: () => resumeSip(item),
              }
            : undefined,
        };
      }),
    [dashboardItems, resumeSip],
  );

  /**
   * Everything listed that is not live — the complement of `active`, not a
   * second allow-list.
   *
   * The two buckets are the whole screen, so a status in neither is an order
   * the user cannot see at all. Asking `isSetupIncompleteSipStatus` here left
   * exactly that hole for a status this build does not know: not live by the
   * allow-list, not setup-incomplete by name, and so on no section. Unknown
   * belongs with the orders still working towards something — it claims
   * nothing, and its card still opens the order's own page.
   */
  const pending = useMemo(
    () =>
      items.filter(
        (_, index) => !isLiveSipStatus(dashboardItems[index]?.status),
      ),
    [dashboardItems, items],
  );
  const active = useMemo(
    () =>
      items.filter((_, index) =>
        isLiveSipStatus(dashboardItems[index]?.status),
      ),
    [dashboardItems, items],
  );

  const runRetry = useCallback(async () => {
    setRetrying(true);
    try {
      await refetchUnavailableQueries([summary, orders]);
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
  }, [orders, summary]);
  const guardedRetry = useSubmitGuard(runRetry);
  const retry = useCallback(async () => {
    await guardedRetry();
  }, [guardedRetry]);

  const summaryUnavailable = isQueryUnavailable(summary);
  const ordersUnavailable = isQueryUnavailable(orders);

  return {
    summary: summary.data,
    pending,
    active,
    loading:
      (summary.data === undefined && summary.isLoading) ||
      (orders.data === undefined && orders.isLoading),
    fatalError: summaryUnavailable && ordersUnavailable,
    hasError: summaryUnavailable || ordersUnavailable,
    ordersUnavailable,
    error:
      (summaryUnavailable ? summary.error : undefined) ??
      (ordersUnavailable ? orders.error : undefined),
    retry,
    refreshing: retrying || summary.isFetching || orders.isFetching,
  };
}
