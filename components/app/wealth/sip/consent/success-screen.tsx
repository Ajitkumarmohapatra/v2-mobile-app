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
import { SipRatingDrawer } from '@/components/app/wealth/sip/rating/sip-rating-drawer';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import {
  useSipOrderOutcome,
  useSipOrderSummary,
} from '@/hooks/wealth/sip/invest/confirm';
import { useSipOrderRating } from '@/hooks/wealth/sip/rating/useSipOrderRating';
import { FAQPage } from '@/lib/faq';
import {
  AppRoute,
  homeRoute,
  sipDetailsRoute,
  sipOrderLiveRoute,
} from '@/lib/routes';
import { DISTRIBUTOR_FOOTER_LINE } from '@/lib/wealth/distributor';
import { type SipLiveEntry } from '@/lib/wealth/sip-live-entry';
import { sipOrderScopedRoute } from '@/lib/wealth/sip-navigation';
import {
  buildInvestmentLiveSubtitle,
  buildInvestmentOrderTimeline,
  buildSipBalanceReminder,
} from '@/lib/wealth/sip-success-timeline';
import { router } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Text } from 'react-native';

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
  const { isSip } = summary;
  const isLumpsum = !isSip;
  const { onBack: goHome } = useScreenBack(homeRoute('invest'));
  const paymentPending =
    outcome.status?.trim().toLowerCase() === WealthOrderStatus.PAYMENT_PENDING;
  const rating = useSipOrderRating(investmentOrderId, {
    enabled:
      !paymentPending &&
      outcome.outcome === 'succeeded' &&
      !outcome.error &&
      !summary.loading &&
      !summary.error,
  });

  const openOrderDetails = useCallback(() => {
    router.push(
      sipDetailsRoute(investmentOrderId, {
        returnTo: sipOrderLiveRoute(investmentOrderId, entry),
      }),
    );
  }, [entry, investmentOrderId]);

  const openPaymentScreen = useCallback(() => {
    router.push(sipOrderScopedRoute(AppRoute.SipPayment, investmentOrderId));
  }, [investmentOrderId]);

  const header = (
    <PageHeader
      faqPage={FAQPage.SIP_ORDER_SUCCESS}
      pageName="Investment status"
      leftContent={<IconButton variant="back" onPress={goHome} />}
      stepper={false}
    />
  );

  const renderFooter = (waiting: boolean) =>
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

  const renderScreen = (content: ReactNode, waiting = false) => (
    <Page contentClassName="gap-6 py-6">
      {header}
      {content}
      {renderFooter(waiting)}
    </Page>
  );

  const skeleton = (
    <>
      <CardSkeleton height={12} />
      <CardSkeleton height={8} />
      <CardSkeleton height={10} />
    </>
  );

  if (paymentPending) {
    return (
      <Page contentClassName="gap-6 py-6">
        {header}
        <FeedbackState
          description="Your consent is done. This is a one-time investment, so there's no auto-debit to collect it — pay once and we place the order with the fund house."
          title="Complete your payment"
        />
        <PageFooter>
          <Button size="lg" widthStyle="fill" onPress={openPaymentScreen}>
            Complete payment
          </Button>
        </PageFooter>
      </Page>
    );
  }

  if (outcome.outcome === 'held' && !outcome.error) {
    return renderScreen(
      <FeedbackState
        title={isSip ? 'SIP confirmed' : 'Investment confirmed'}
        description={
          isSip
            ? "Your consent is confirmed. We'll start this SIP once your KYC is approved. You can check its status from Home."
            : 'Your consent is confirmed. Once your KYC is approved, return to this order from Home to complete payment.'
        }
      />,
    );
  }

  if (outcome.outcome === 'settling' && !outcome.error) {
    if (outcome.loading || outcome.polling) {
      return fromCarousel
        ? renderScreen(skeleton)
        : renderScreen(<SipSettlingState />, true);
    }
    return renderScreen(
      <FeedbackState
        actionLabel="Check again"
        description="It's taking longer than usual. Your order is still being processed — check again, or view it from Home."
        title="Still setting up"
        onAction={() => void outcome.retry()}
      />,
    );
  }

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

  if (outcome.error) {
    return renderScreen(
      <FeedbackState
        actionLabel="Retry"
        description="Your consent went through. We couldn't check the order's status just now."
        title="Couldn't confirm your investment"
        onAction={() => void outcome.retry()}
      />,
    );
  }

  if (summary.loading) {
    return renderScreen(skeleton);
  }

  if (summary.error) {
    return renderScreen(
      <FeedbackState
        actionLabel="Retry"
        description={
          isSip
            ? "Your SIP is set up. We couldn't load its details right now."
            : "Your order is placed. We couldn't load its details right now."
        }
        title="Investment active"
        onAction={() => void summary.retry()}
      />,
    );
  }

  return renderScreen(
    <>
      <SipLiveHero
        subtitle={buildInvestmentLiveSubtitle(
          summary.contributionLabel,
          summary.goalLabel,
        )}
        title={isLumpsum ? 'Order placed' : undefined}
      />
      <SipFundCard
        cadenceLabel={summary.frequencyChipLabel}
        category={summary.fundCategory}
        fundName={summary.fundName}
        onPress={openOrderDetails}
      />
      <OrderTimelineCard
        milestones={buildInvestmentOrderTimeline({
          firstInvestmentDateLabel: summary.firstInvestmentDateLabel,
          isFirstInvestmentDone: summary.isFirstInvestmentDone,
          isSip,
          mandateConfirmedLabel: summary.mandateConfirmedLabel,
          activatedAtLabel: summary.activatedAtLabel,
          unitAllocationDate: summary.unitAllocationDate,
          hasUnitsAllotted: summary.hasUnitsAllotted,
        })}
        reminder={
          isSip
            ? buildSipBalanceReminder({
                amountLabel: summary.amountLabel,
                firstPaymentDate: summary.firstPaymentDate,
              })
            : undefined
        }
      />
      {fromCarousel ? (
        <CustodyNoteCard isSip={isSip} />
      ) : (
        <>
          <InvestmentLiveBanner />
          {isSip ? <GoodToKnowCard /> : null}
        </>
      )}
      <SipDetailsCard
        amountLabel={
          isSip
            ? `${summary.amountLabel} • ${summary.frequencyLabel}`
            : summary.amountLabel
        }
        bankLabel={summary.bankLabel}
        fundName={summary.fundName}
        goalLabel={summary.goalLabel}
        nextPaymentDate={isSip ? summary.firstPaymentDate : null}
        orderId={investmentOrderId}
        title={isLumpsum ? 'Order details' : undefined}
        unitAllocationDate={summary.unitAllocationDate}
      />
      {fromCarousel ? (
        <Text className="w-full pt-2 text-center font-mulish text-mobile-tertiary-text leading-[150%] text-text-tertiary">
          {DISTRIBUTOR_FOOTER_LINE}
        </Text>
      ) : null}
      <SipRatingDrawer
        error={rating.error}
        open={rating.open}
        submitting={rating.submitting}
        onClose={rating.dismiss}
        onSubmit={rating.submit}
      />
    </>,
  );
}
