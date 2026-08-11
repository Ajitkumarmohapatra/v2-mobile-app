import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  useAdditionalDetailsEvaluationQuery,
  useHoldingsQuery,
  useMandateStatuses,
  usePortfolioSummaryQuery,
  useTransactionsQuery,
  useWealthKycEvaluationQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { HomeSipItem } from '@/components/app/home/sip-basket-card';
import { useSubmitGuard } from '@/hooks/shared';
import { logApiError } from '@/lib/observability';
import type { WealthDashboardSipItem } from '@/lib/wealth/dashboard-model';
import {
  buildDashboardSipItems,
  refineMandateStatus,
  selectSipCardValue,
} from '@/lib/wealth/dashboard-model';
import { openSipDetails } from '@/lib/wealth/sip-navigation';
import {
  isActiveSipStatus,
  isPendingSipStatus,
  isSetupIncompleteSipStatus,
} from '@/lib/wealth/sip-order-status';
import { getSipStageModel } from '@/lib/wealth/sip-stage';
import { useQueryClient } from '@tanstack/react-query';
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
  const queryClient = useQueryClient();
  const summary = usePortfolioSummaryQuery();
  const orders = useWealthOrdersQuery();
  const holdings = useHoldingsQuery();
  const transactions = useTransactionsQuery();
  const [retrying, setRetrying] = useState(false);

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
        transactions.data?.data ?? [],
      ),
    [holdings.data?.holdings, orders.data?.data, transactions.data?.data],
  );

  // `bank_linked` is also ambiguous: provider creation can succeed before the
  // order transition lands, so an existing mandate must win over restarting
  // bank selection.
  const mandateLookupIds = useMemo(
    () =>
      dashboardItems
        .filter(
          (item) =>
            item.status === 'bank_linked' || item.status === 'mandate_pending',
        )
        .map((item) => item.id),
    [dashboardItems],
  );
  const mandateStatuses = useMandateStatuses(mandateLookupIds);
  const needsPostMandateReadiness = dashboardItems.some(
    (item) =>
      item.status === 'consent_pending' ||
      mandateStatuses[item.id]?.lookup === 'approved',
  );
  const additionalDetails = useAdditionalDetailsEvaluationQuery({
    enabled: needsPostMandateReadiness,
  });
  // Read on its own condition, never derived from the details gate: a user can
  // owe details with KYC already done, or the reverse.
  const kyc = useWealthKycEvaluationQuery({
    enabled: needsPostMandateReadiness,
  });

  const items = useMemo(
    () =>
      dashboardItems.map<HomeSipItem>((item) => {
        const pending = isPendingSipStatus(item.status);
        const incomplete = isSetupIncompleteSipStatus(item.status);
        const gain = item.gainAmount;
        const gainPercent = item.gainPercentage;
        const sipValue = selectSipCardValue(item);
        const backendReturns =
          gain != null && gainPercent != null
            ? `${gain >= 0 ? '+' : '-'}${money(Math.abs(gain))} (${gain >= 0 ? '+' : ''}${gainPercent.toFixed(2)}%)`
            : undefined;

        // Value and returns are the user's real money. When the backend has
        // not supplied them — a brand-new SIP, or a failed holdings fetch —
        // they are left undefined and the card omits those rows, exactly as it
        // already does for a pending mandate. Never substitute a stand-in
        // figure: an invented balance reads as fact.
        const mandate = mandateStatuses[item.id];
        const stage = incomplete
          ? getSipStageModel(item.status, {
              mandateLookup: mandate?.lookup,
              mandateStatus: mandate?.status,
              additionalDetailsComplete:
                additionalDetails.data?.complete ?? null,
              kycNeeded: kyc.data?.kycNeeded ?? null,
            })
          : null;

        return {
          id: item.id,
          name: item.name || 'Fund Basket',
          amount: money(item.sipAmount),
          cadence: cadence(item.frequency),
          value: pending || sipValue == null ? undefined : money(sipValue),
          returns: pending ? undefined : backendReturns,
          // The chip carries this order's own status — a live SIP says "Active"
          // as plainly as a pending one says what it is waiting on. Collapsing
          // every pending order to one label hid the difference between a
          // mandate the bank has approved and one still waiting on it.
          status: (pending
            ? refineMandateStatus(item.status, mandate?.status)
            : null) ?? {
            label: item.statusLabel,
            tone: item.statusTone,
          },
          setup: stage
            ? {
                label: stage.label,
                tone: stage.tone,
                // Always available: opening the order's own page is valid even
                // for a stage with no user action, and it is where the next step
                // is decided.
                onResume: () => resumeSip(item),
              }
            : undefined,
        };
      }),
    [
      additionalDetails.data?.complete,
      dashboardItems,
      kyc.data?.kycNeeded,
      mandateStatuses,
      resumeSip,
    ],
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
        // Shared with the total-value card, so one refetch refreshes both its
        // streak and every active order's accumulated SIP value.
        transactions.refetch({ throwOnError: true }),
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
  }, [holdings, orders, queryClient, summary, transactions]);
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
    hasError:
      summary.isError ||
      orders.isError ||
      holdings.isError ||
      transactions.isError,
    ordersUnavailable,
    error:
      summary.error ?? orders.error ?? holdings.error ?? transactions.error,
    retry,
    refreshing:
      retrying ||
      summary.isFetching ||
      orders.isFetching ||
      holdings.isFetching ||
      transactions.isFetching,
  };
}
