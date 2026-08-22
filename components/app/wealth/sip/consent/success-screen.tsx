import { WealthOrderStatus } from '@/api/types/wealth';
import { FeedbackState, IconButton } from '@/components/app/_shared';
import { InvestmentFailedScreen } from '@/components/app/wealth/sip/consent/failure-screen';
import { SipSettlingState } from '@/components/app/wealth/sip/consent/settling-state';
import { CustodyNoteCard } from '@/components/app/wealth/sip/invest/confirm/custody-note-card';
import { GoodToKnowCard } from '@/components/app/wealth/sip/invest/confirm/good-to-know-card';
import { InvestmentLiveBanner } from '@/components/app/wealth/sip/invest/confirm/investment-live-banner';
import { OrderTimelineCard } from '@/components/app/wealth/sip/invest/confirm/order-timeline-card';
import { SipDetailsCard } from '@/components/app/wealth/sip/invest/confirm/sip-details-card';
import { SipFundCard } from '@/components/app/wealth/sip/invest/confirm/sip-fund-card';
import { SipLiveHero } from '@/components/app/wealth/sip/invest/confirm/sip-live-hero';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import {
  useSipOrderOutcome,
  useSipOrderSummary,
} from '@/hooks/wealth/sip/invest/confirm';
import { FAQPage } from '@/lib/faq';
import { homeRoute, sipDetailsRoute, sipOrderLiveRoute } from '@/lib/routes';
import { DISTRIBUTOR_FOOTER_LINE } from '@/lib/wealth/distributor';
import { type SipLiveEntry } from '@/lib/wealth/sip-live-entry';
import {
  buildSipBalanceReminder,
  buildSipLiveSubtitle,
  buildSipOrderTimeline,
} from '@/lib/wealth/sip-success-timeline';
import { router } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Text } from 'react-native';

/**
 * The live-order view (`5723:20336`).
 *
 * Reached two ways, and it renders as the arrival it was given (see
 * {@link SipLiveEntry}). Straight out of consent it polls the order and only
 * congratulates once the backend has actually activated the SIP; reopened from
 * the recent-orders carousel it is the same record without the flow's exit
 * button or its first-investment education.
 */
export function InvestmentSuccessScreen({
  investmentOrderId,
  entry = 'consent',
}: {
  investmentOrderId: string;
  entry?: SipLiveEntry;
}) {
  const outcome = useSipOrderOutcome(investmentOrderId);
  const summary = useSipOrderSummary(investmentOrderId);
  const fromCarousel = entry === 'home_carousel';
  // Consent is done whatever the order's outcome, so leaving is always safe —
  // but going *back* would return into a flow the user has just completed.
  // Opened from the carousel, Back belongs on the tab that carries the card.
  const { onBack: goHome } = useScreenBack(homeRoute('invest'));

  // The fund card opens this order's own detail page. `returnTo` is this
  // screen's durable address rather than whatever mounted it: reached out of
  // consent, the mounting route is a flow screen whose store state is cleared
  // once the order goes live, so Back from details would land on a consent
  // screen with no order to render.
  const openSipDetails = useCallback(() => {
    router.push(
      sipDetailsRoute(investmentOrderId, {
        returnTo: sipOrderLiveRoute(investmentOrderId, entry),
      }),
    );
  }, [entry, investmentOrderId]);

  const header = (
    <PageHeader
      faqPage={FAQPage.SIP_ORDER_SUCCESS}
      leftContent={<IconButton variant="back" onPress={goHome} />}
    />
  );

  // While the order is still settling the only honest action is to wait, so the
  // footer says what is happening instead of offering a way out mid-confirm.
  //
  // Dropped entirely for the carousel arrival: the user opened this from home,
  // so a full-width button back to home is a step they did not ask for.
  const footer = (waiting: boolean) =>
    fromCarousel ? null : (
      <PageFooter>
        <Button
          size="lg"
          status={waiting ? 'loading' : 'default'}
          widthStyle="fill"
          onPress={goHome}
        >
          {waiting ? 'Confirming your order' : 'Go to home'}
        </Button>
      </PageFooter>
    );

  const shell = (content: ReactNode, waiting = false) => (
    <>
      <Page contentClassName="gap-6 py-6">
        {header}
        {content}
        {footer(waiting)}
      </Page>
    </>
  );

  const skeleton = (
    <>
      <CardSkeleton height={12} />
      <CardSkeleton height={8} />
      <CardSkeleton height={10} />
    </>
  );

  // Consent places the order; the backend decides afterwards whether it becomes
  // a SIP. Until that verdict lands, neither congratulations nor a failure can
  // be claimed — so wait on the poll rather than asserting either.
  if (outcome.outcome === 'settling' && !outcome.error) {
    if (outcome.loading || outcome.polling) {
      // "Confirming your order" is the consent flow's story. Reopened from the
      // carousel the order was placed hours ago and is already live — the wait
      // is this screen reading it back, so it reads as a load, not a verdict.
      return fromCarousel ? shell(skeleton) : shell(<SipSettlingState />, true);
    }
    return shell(
      <FeedbackState
        actionLabel="Check again"
        description="It's taking longer than usual. Your order is still being processed — check again, or view it from Home."
        title="Still setting up"
        onAction={() => void outcome.retry()}
      />,
    );
  }

  // Terminal: the order will not become a SIP. Its own screen — the same order
  // summary under a failure verdict, the likely causes, and a fresh start.
  if (outcome.outcome === 'failed') {
    return (
      <InvestmentFailedScreen
        cancelled={
          outcome.status?.trim().toLowerCase() ===
          WealthOrderStatus.ORDER_CANCELLED
        }
        investmentOrderId={investmentOrderId}
      />
    );
  }

  // The status itself could not be read: claim nothing about the order.
  if (outcome.error) {
    return shell(
      <FeedbackState
        actionLabel="Retry"
        description="Your consent went through. We couldn't check the order's status just now."
        title="Couldn't confirm your investment"
        onAction={() => void outcome.retry()}
      />,
    );
  }

  // Every amount formatter renders `₹0` for a missing order, so showing the
  // card before the order loads would congratulate the user on a ₹0 SIP.
  if (summary.loading) {
    return shell(skeleton);
  }

  // The order is live — the status said so — but its figures cannot be read.
  // Say that, rather than presenting ₹0 as the amount they committed to.
  if (summary.error) {
    return shell(
      <FeedbackState
        actionLabel="Retry"
        description="Your SIP is set up. We couldn't load its details right now."
        title="Investment active"
        onAction={() => void summary.retry()}
      />,
    );
  }

  return shell(
    <>
      <SipLiveHero
        subtitle={buildSipLiveSubtitle(
          summary.contributionLabel,
          summary.goalLabel,
        )}
      />
      <SipFundCard
        cadenceLabel={summary.frequencyChipLabel}
        category={summary.fundCategory}
        fundName={summary.fundName}
        onPress={openSipDetails}
      />
      <OrderTimelineCard
        milestones={buildSipOrderTimeline({
          firstPaymentDate: summary.firstPaymentDate,
          mandateConfirmedLabel: summary.mandateConfirmedLabel,
          unitAllocationDate: summary.unitAllocationDate,
        })}
        reminder={buildSipBalanceReminder({
          amountLabel: summary.amountLabel,
          firstPaymentDate: summary.firstPaymentDate,
        })}
      />
      {fromCarousel ? (
        <CustodyNoteCard />
      ) : (
        <>
          <InvestmentLiveBanner />
          <GoodToKnowCard />
        </>
      )}
      <SipDetailsCard
        amountLabel={`${summary.amountLabel} • ${summary.frequencyLabel}`}
        bankLabel={summary.bankLabel}
        fundName={summary.fundName}
        goalLabel={summary.goalLabel}
        nextPaymentDate={summary.firstPaymentDate}
        orderId={investmentOrderId}
        unitAllocationDate={summary.unitAllocationDate}
      />
      {fromCarousel ? (
        <Text className="w-full pt-2 text-center font-mulish text-mobile-tertiary-text leading-[150%] text-text-tertiary">
          {DISTRIBUTOR_FOOTER_LINE}
        </Text>
      ) : null}
    </>,
  );
}
