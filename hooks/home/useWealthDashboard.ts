import { useCallback, useEffect, useMemo, useState } from 'react';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useHoldingsQuery,
  useMandateStatuses,
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
  WEALTH_QUERY_KEYS,
} from '@/api/queries/wealth/useWealthQueries';
import { getSipDetailsApi } from '@/api/services/wealth/investment-order.service';
import type { HomeSipItem } from '@/components/app/home/sip-basket-card';
import { useSubmitGuard } from '@/hooks/shared';
import { logApiError } from '@/lib/observability';
import type { WealthDashboardSipItem } from '@/lib/wealth/dashboard-model';
import {
  buildDashboardSipItems,
  refineMandateStatus,
} from '@/lib/wealth/dashboard-model';
import { sipInvestmentOrderRoute } from '@/lib/wealth/sip-navigation';
import {
  isActiveSipStatus,
  isPendingSipStatus,
  isSetupIncompleteSipStatus,
} from '@/lib/wealth/sip-order-status';
import { seedSipResumeDraft } from '@/lib/wealth/sip-resume';
import {
  getSipStageModel,
  SIP_SETUP_STEPS,
  type SipResumeRoute,
} from '@/lib/wealth/sip-stage';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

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
  const queryClient = useQueryClient();
  const summary = usePortfolioSummaryQuery();
  const orders = useWealthOrdersQuery();
  const holdings = useHoldingsQuery();
  const [retrying, setRetrying] = useState(false);
  const [resumingOrderId, setResumingOrderId] = useState<string>();
  const [resumeErrors, setResumeErrors] = useState<Record<string, string>>({});

  const resumeSip = useCallback(
    async (item: WealthDashboardSipItem, route: SipResumeRoute) => {
      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_SIP_RESUMED, {
        status: item.status,
      });
      setResumingOrderId(item.id);
      setResumeErrors((current) => {
        if (!current[item.id]) return current;
        const next = { ...current };
        delete next[item.id];
        return next;
      });
      try {
        const order = await queryClient.fetchQuery({
          queryKey: WEALTH_QUERY_KEYS.order(item.id),
          queryFn: () => getSipDetailsApi(item.id),
        });
        seedSipResumeDraft(order);
        router.push(sipInvestmentOrderRoute(route, order.investmentOrderId));
      } catch (error) {
        logApiError(error, {
          api: 'wealth/investment-order/:id',
          flow: FLOW,
          screen: 'home',
          action: 'resume_sip',
          safePayload: { investment_order_id: item.id },
        });
        setResumeErrors((current) => ({
          ...current,
          [item.id]:
            "We couldn't load this investment. Check your connection and try again.",
        }));
      } finally {
        setResumingOrderId((current) =>
          current === item.id ? undefined : current,
        );
      }
    },
    [queryClient],
  );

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

  // Only orders parked on `mandate_pending` need the extra call; everything
  // else already carries a status that distinguishes it.
  const mandatePendingIds = useMemo(
    () =>
      dashboardItems
        .filter((item) => item.status === 'mandate_pending')
        .map((item) => item.id),
    [dashboardItems],
  );
  const mandateStatuses = useMandateStatuses(mandatePendingIds);

  const items = useMemo(
    () =>
      dashboardItems.map<HomeSipItem>((item) => {
        const pending = isPendingSipStatus(item.status);
        const incomplete = isSetupIncompleteSipStatus(item.status);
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
        const stage = incomplete
          ? getSipStageModel(item.status, mandateStatuses[item.id])
          : null;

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
          // The chip carries this order's own status. Collapsing every pending
          // order to one label hid the difference between a mandate the bank
          // has approved and one still waiting on it.
          status: pending
            ? (refineMandateStatus(item.status, mandateStatuses[item.id]) ?? {
                label: item.statusLabel,
                tone: item.statusTone,
              })
            : undefined,
          setup: stage
            ? {
                label: stage.label,
                subtext: stage.subtext,
                tone: stage.tone,
                step: stage.step,
                totalSteps: SIP_SETUP_STEPS,
                ctaLabel: stage.ctaLabel,
                resuming: resumingOrderId === item.id,
                resumeError: resumeErrors[item.id],
                onResume: stage.route
                  ? () => void resumeSip(item, stage.route as SipResumeRoute)
                  : undefined,
              }
            : undefined,
        };
      }),
    [dashboardItems, mandateStatuses, resumeErrors, resumeSip, resumingOrderId],
  );

  const pending = useMemo(
    () =>
      items.filter((_, index) =>
        isSetupIncompleteSipStatus(dashboardItems[index]?.status),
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
      // Mandate statuses are per-order queries, so they refresh by
      // invalidation rather than through a refetch handle of their own.
      void queryClient.invalidateQueries({
        queryKey: ['wealth', 'mandate-status'],
      });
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
  }, [holdings, orders, queryClient, summary]);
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
