import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useFundsQuery,
  usePortfolioSummaryQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { InvestmentOrderListItem } from '@/api/types/wealth';
import type {
  HomeSipItem,
  HomeSipStatusTone,
} from '@/components/app/home/sip-basket-card';
import { useGrowOrders } from '@/hooks/home/useGrowOrders';
import { summaryNeedsHistory } from '@/hooks/home/useGrowPayments';
import { useRefetchOnRefocus, useSubmitGuard } from '@/hooks/shared';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { homeRoute, sipDetailsRoute } from '@/lib/routes';
import type { WealthDashboardSipItem } from '@/lib/wealth/dashboard-model';
import { buildDashboardSipItems } from '@/lib/wealth/dashboard-model';
import { ordersCarryFundAlias } from '@/lib/wealth/fund-display-name';
import {
  GROW_ORDER_LABEL,
  growMoney,
  orderDateNote,
  orderFirstPaymentDate,
  orderStoppedLine,
  orderValue,
} from '@/lib/wealth/grow-dashboard-model';
import {
  isLiveSipStatus,
  isTerminalSipStatus,
} from '@/lib/wealth/sip-order-status';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

const FLOW = 'wealth_dashboard';
const ORDER_STATE_TONE: Record<string, HomeSipStatusTone> = {
  getting_invested: 'info',
  needs_you: 'danger',
  under_review: 'muted',
  starts: 'muted',
  stopped: 'muted',
  not_collecting: 'muted',
};

function formatDashboardAmount(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

function formatInvestmentCadence(value: string, isSip: boolean): string {
  if (!isSip) return 'One-time';
  const normalized = value.trim().toLowerCase();
  if (!normalized) return 'Daily';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function useWealthDashboard() {
  const summary = usePortfolioSummaryQuery();
  const growOrders = useGrowOrders({
    historyWanted: summaryNeedsHistory(summary.data),
  });
  const orders = growOrders.query;
  const orderRows = growOrders.data;
  // The catalogue is read for one thing here: the alias on each row. A list
  // that names its own aliases makes that read unnecessary, so it waits for the
  // list to say — the rows are not drawn before the list lands anyway.
  const funds = useFundsQuery({
    enabled:
      orders.data !== undefined && !ordersCarryFundAlias(orders.data.data),
  });
  const [retrying, setRetrying] = useState(false);

  useRefetchOnRefocus(orders.refetch);

  const openOrder = useCallback((item: WealthDashboardSipItem) => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_SIP_RESUMED, {
      status: item.status,
    });
    router.push(sipDetailsRoute(item.id, { returnTo: homeRoute('invest') }));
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
    orderRows?.filter((order) => !order.id?.trim()).length ?? 0;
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
    () => buildDashboardSipItems(orderRows ?? [], funds.data),
    [orderRows, funds.data],
  );

  const items = useMemo(() => {
    const ordersById = new Map<string, InvestmentOrderListItem>();
    for (const order of orderRows ?? []) {
      if (!ordersById.has(order.id)) ordersById.set(order.id, order);
    }
    return dashboardItems.map<HomeSipItem>((item) => {
      const setup = item.listSetup;
      const order = ordersById.get(item.id);
      const state = item.orderState;
      const notStarted = state === 'starts';
      const value = order && !notStarted ? orderValue(order) : null;

      return {
        id: item.id,
        name: item.name || 'Fund Basket',
        displayName: item.displayName || item.name || 'Fund Basket',
        amount: formatDashboardAmount(item.sipAmount),
        cadence: formatInvestmentCadence(item.frequency, item.isSip),
        dateNote: order ? orderDateNote(order) : null,
        firstPayment: order ? orderFirstPaymentDate(order) : null,
        value: value === null ? undefined : growMoney(value),
        dateLine: order ? orderStoppedLine(order) : null,
        status: notStarted
          ? undefined
          : {
              label: state ? GROW_ORDER_LABEL[state] : item.statusLabel,
              tone: (state && ORDER_STATE_TONE[state]) || item.statusTone,
            },
        setup: setup
          ? {
              label: setup.label,
              tone: setup.tone,
              step: setup.step,
              onResume: () => openOrder(item),
            }
          : undefined,
      };
    });
  }, [dashboardItems, openOrder, orderRows]);

  /**
   * Setups the user can still finish — never the ones that are over.
   *
   * A terminal order (`order_failed`, `payment_expired`, `order_cancelled`)
   * has nothing left to resume: the only way forward is a new
   * order, which the empty state and the invest CTA already offer. Listing one
   * under "Pending SIP" behind a **Resume** button offers a continuation that
   * does not exist. The record of it is not lost — the investment list still
   * carries it, under its own Failed filter.
   *
   * A status this build does not recognise stays here rather than vanishing
   * from both buckets: unknown is not the same claim as finished.
   */
  const pending = useMemo(
    () =>
      items.filter((_, index) => {
        const status = dashboardItems[index]?.status;
        return !isLiveSipStatus(status) && !isTerminalSipStatus(status);
      }),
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
    orders: orderRows,
    history: growOrders.history,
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
