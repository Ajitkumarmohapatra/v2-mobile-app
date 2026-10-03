import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { FeedbackState } from '@/components/app/_shared';
import { AllSetCard } from '@/components/app/home/all-set-card';
import { ConfirmBanner } from '@/components/app/home/confirm-banner';
import { GrowStrip } from '@/components/app/home/grow-strip';
import { HomeActionButtons } from '@/components/app/home/home-action-buttons';
import { HOME_BODY } from '@/components/app/home/home-body';
import { HomeFaq } from '@/components/app/home/home-faq';
import { InvestmentsSection } from '@/components/app/home/investments-section';
import { type HomeSipItem } from '@/components/app/home/sip-basket-card';
import { TotalValueCard } from '@/components/app/home/total-value-card';
import { TransitDrawer } from '@/components/app/home/transit-drawer';
import { WithdrawalDrawer } from '@/components/app/home/withdrawal-drawer';
import { WithdrawalStrips } from '@/components/app/home/withdrawal-strips';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { PageScroll } from '@/components/ui-v2/page';
import { useTotalValueCard, useWealthDashboard } from '@/hooks/home';
import { useGrowPayments } from '@/hooks/home/useGrowPayments';
import {
  openWithdrawalDetails,
  useHomeWithdrawals,
} from '@/hooks/home/useHomeWithdrawals';
import { errorCopy } from '@/lib/errors';
import { homeRoute, sipDetailsRoute } from '@/lib/routes';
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
  router.push(sipDetailsRoute(item.id, { returnTo: homeRoute('invest') }));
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
  const payments = useGrowPayments(
    dashboard.summary,
    dashboard.orders,
    dashboard.history,
  );
  const [transitOpen, setTransitOpen] = useState(false);
  const withdrawals = dashboard.summary?.withdrawals ?? [];
  const homeWithdrawals = useHomeWithdrawals(withdrawals);
  const nextDebit = nextDebitDate(dashboard.orders ?? []);
  const allSetNextDebit =
    totalValue.invested.kind === 'amount' &&
    totalValue.invested.value === 0 &&
    withdrawals.length === 0
      ? nextDebit
      : null;
  const pendingAmount = dashboard.summary?.pendingInvestmentAmount ?? 0;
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

  const openTransit = () => {
    logEvent(ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_TRANSIT_OPENED, {
      pending_count: pendingPaymentCount,
    });
    setTransitOpen(true);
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
            <>
              <WithdrawalStrips
                pendingStripCopy={homeWithdrawals.pendingStripCopy}
                isOpeningPendingWithdrawal={
                  homeWithdrawals.isOpeningPendingWithdrawal
                }
                settledWithdrawals={homeWithdrawals.settledWithdrawals}
                onPendingPress={() =>
                  void homeWithdrawals.openPendingWithdrawals()
                }
                onSettledPress={openWithdrawalDetails}
              />
              {pendingAmount > 0 ? (
                <GrowStrip
                  title={`${growMoney(pendingAmount)} of this is still getting invested`}
                  subtitle={
                    pendingMatches
                      ? `${pendingPaymentCount} ${pendingPaymentCount === 1 ? 'payment' : 'payments'}${expectedLabel ? ` · ${latePayment ? 'with you by' : 'first one invested by'} ${expectedLabel}` : ''}`
                      : 'View payment details'
                  }
                  onPress={openTransit}
                />
              ) : null}
            </>
          }
        />
      )}
      <TransitDrawer
        open={transitOpen}
        onClose={() => setTransitOpen(false)}
        pending={payments.pending}
        amount={pendingAmount}
        orders={dashboard.orders ?? []}
        loading={payments.pending === undefined && !payments.error}
        error={payments.error}
        refreshing={payments.refreshing}
        retry={() => {
          void payments.retry();
        }}
      />
      <WithdrawalDrawer
        open={homeWithdrawals.isDrawerOpen}
        onClose={homeWithdrawals.closeDrawer}
        withdrawals={homeWithdrawals.pendingWithdrawals}
        orders={dashboard.orders ?? []}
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
      <HomeFaq />
    </PageScroll>
  );
}
