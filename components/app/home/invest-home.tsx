import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState } from '@/components/app/_shared';
import { AllSetCard } from '@/components/app/home/all-set-card';
import { ConfirmBanner } from '@/components/app/home/confirm-banner';
import {
  GrowPaymentSheets,
  GrowStrip,
  type GrowSheet,
} from '@/components/app/home/grow-payment-sheets';
import { HomeActionButtons } from '@/components/app/home/home-action-buttons';
import { HOME_BODY } from '@/components/app/home/home-body';
import { HomeFaq } from '@/components/app/home/home-faq';
import { InvestmentsSection } from '@/components/app/home/investments-section';
import { LookingAhead } from '@/components/app/home/looking-ahead';
import { type HomeSipItem } from '@/components/app/home/sip-basket-card';
import { TotalValueCard } from '@/components/app/home/total-value-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { PageScroll } from '@/components/ui-v2/page';
import { useTotalValueCard, useWealthDashboard } from '@/hooks/home';
import { useGrowPayments } from '@/hooks/home/useGrowPayments';
import { errorCopy } from '@/lib/errors';
import { sipDetailsRoute } from '@/lib/routes';
import {
  growDate,
  growMoney,
  nextDebitDate,
} from '@/lib/wealth/grow-dashboard-model';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

function DashboardSkeleton() {
  return (
    <PageScroll {...HOME_BODY} contentClassName="gap-4">
      <CardSkeleton height={4} />
      <CardSkeleton height={7} />
      <CardSkeleton height={7} />
      <CardSkeleton height={10} />
    </PageScroll>
  );
}

function openSip(item: HomeSipItem, isPending = false): void {
  logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_SIP_OPENED, {
    is_pending: isPending,
  });
  // Only the order id travels. The screen resolves the fund itself, so a stale
  // display name from the dashboard can never become its title.
  router.push(sipDetailsRoute(item.id));
}

/**
 * Pending and live SIPs are the same row and the same tap: both open the
 * order's own page. A pending one goes through its resume handler so the
 * dashboard still records the resume, and falls back to a plain open so no card
 * can ever be listed and be dead.
 */
function pressSip(item: HomeSipItem, isPending: boolean): void {
  if (isPending && item.setup?.onResume) {
    item.setup.onResume();
    return;
  }
  openSip(item, isPending);
}

/** The Invest state of the home shell — `/?tab=invest`. */
export function InvestHome() {
  const dashboard = useWealthDashboard();
  const totalValue = useTotalValueCard();
  const payments = useGrowPayments(dashboard.summary);
  const [sheet, setSheet] = useState<{
    type: Exclude<GrowSheet, null>;
    open: boolean;
  } | null>(null);
  const nextDebit = nextDebitDate(dashboard.orders ?? []);
  const allSetNextDebit =
    totalValue.invested.kind === 'amount' && totalValue.invested.value === 0
      ? nextDebit
      : null;
  const pendingAmount = dashboard.summary?.pendingInvestmentAmount ?? 0;
  const withdrawals = dashboard.summary?.withdrawalsInProgress;
  const firstExpected =
    dashboard.summary?.earliestExpectedAllotmentAt ??
    payments.pending
      ?.map((payment) => payment.expectedAllotmentAt)
      .filter((date): date is string => !!date)
      .sort()[0];
  const pendingMatches =
    payments.pending !== undefined &&
    Math.abs(
      payments.pending.reduce((sum, payment) => sum + payment.amount, 0) -
        pendingAmount,
    ) < 0.01;
  const pendingPaymentCount = payments.pending?.length ?? 0;
  const latePayment = payments.pending?.find((payment) => payment.late);
  const expectedLabel = growDate(
    latePayment ? latePayment.latestAllotmentAt : firstExpected,
  );
  const openSheet = (value: Exclude<GrowSheet, null>) => {
    const event = {
      transit: ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSIT_OPENED,
      failed: ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_FAILED_OPENED,
      withdrawal: ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_WITHDRAWAL_OPENED,
    }[value];
    logEvent(event);
    setSheet({ type: value, open: true });
  };

  if (dashboard.loading) return <DashboardSkeleton />;

  // A dead dashboard takes over this section and nothing more: the shell's
  // header and tabs stay up, so the user can still reach Borrow and Refer.
  if (dashboard.fatalError) {
    return (
      <PageScroll {...HOME_BODY}>
        <FeedbackState
          actionLabel="Retry"
          description={errorCopy(dashboard.error, {
            api: 'wealth/dashboard',
            fallback: 'Check your connection and try again.',
          })}
          loading={dashboard.refreshing}
          title="Dashboard unavailable"
          onAction={() => {
            logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RETRY, {
              is_terminal: true,
            });
            void dashboard.retry();
          }}
        />
      </PageScroll>
    );
  }

  return (
    <PageScroll {...HOME_BODY} contentClassName="gap-6 py-6">
      <ConfirmBanner orders={dashboard.orders ?? []} />
      {allSetNextDebit ? (
        <AllSetCard nextDebit={allSetNextDebit} />
      ) : (
        <TotalValueCard
          model={totalValue}
          transit={
            pendingAmount > 0 ? (
              <GrowStrip
                title={`${growMoney(pendingAmount)} of this is still getting invested`}
                subtitle={
                  pendingMatches
                    ? `${pendingPaymentCount} ${pendingPaymentCount === 1 ? 'payment' : 'payments'}${expectedLabel ? ` · ${latePayment ? 'with you by' : 'first one invested by'} ${expectedLabel}` : ''}`
                    : 'View payment details'
                }
                onPress={() => openSheet('transit')}
              />
            ) : null
          }
        />
      )}
      {(payments.failedAmount ?? 0) > 0 ? (
        <GrowStrip
          tone="error"
          title={`${growMoney(payments.failedAmount ?? 0)} didn't go through`}
          subtitle={
            payments.failed
              ? `${payments.failed.length} ${payments.failed.length === 1 ? 'payment' : 'payments'} · ${payments.legacyFailures ? 'view details' : 'needs you'}`
              : 'View payment details'
          }
          onPress={() => openSheet('failed')}
        />
      ) : null}
      {withdrawals?.length ? (
        <GrowStrip
          title={`${growMoney(withdrawals.reduce((sum, item) => sum + item.amount, 0))} on its way to you`}
          subtitle={
            withdrawals.length === 1 &&
            growDate(withdrawals[0].expectedCreditOn)
              ? `In your bank by ${growDate(withdrawals[0].expectedCreditOn)}`
              : `${withdrawals.length} withdrawals`
          }
          onPress={() => openSheet('withdrawal')}
        />
      ) : null}
      <GrowPaymentSheets
        sheet={sheet?.type ?? null}
        open={sheet?.open ?? false}
        onClose={() =>
          setSheet((current) => (current ? { ...current, open: false } : null))
        }
        pending={payments.pending}
        failed={payments.failed}
        withdrawals={withdrawals}
        loading={payments.loading}
        refreshing={payments.refreshing}
        error={payments.error}
        retry={() => {
          void payments.retry();
        }}
        legacyFailures={payments.legacyFailures}
      />
      <HomeActionButtons />

      {dashboard.hasError || payments.error ? (
        <View className="gap-2 rounded-xl  bg-semantic-error-bg p-3">
          <Text className="text-mobile-body-text leading-[150%] text-semantic-error">
            Some dashboard data couldn&apos;t be refreshed.
          </Text>
          <Button
            status={
              dashboard.refreshing || payments.refreshing
                ? 'loading'
                : 'default'
            }
            onPress={() => {
              logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_RETRY, {
                is_terminal: false,
              });
              void dashboard.retry();
              if (payments.error) void payments.retry();
            }}
          >
            Retry
          </Button>
        </View>
      ) : null}

      <InvestmentsSection
        active={dashboard.active}
        orders={dashboard.orders ?? []}
        ordersUnavailable={dashboard.ordersUnavailable}
        pending={dashboard.pending}
        onPressSip={pressSip}
      />

      {(dashboard.summary?.totalInvestedAmount ?? 0) > 0 &&
      totalValue.projection ? (
        <LookingAhead projection={totalValue.projection} />
      ) : null}
      <HomeFaq />
    </PageScroll>
  );
}
