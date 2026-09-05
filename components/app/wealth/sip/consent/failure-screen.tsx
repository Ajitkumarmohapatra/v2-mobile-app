import { FeedbackState, IconButton } from '@/components/app/_shared';
import {
  FailureReasonsCard,
  LUMPSUM_ORDER_FAILED_REASONS,
  ORDER_CANCELLED_REASONS,
  ORDER_FAILED_REASONS,
} from '@/components/app/wealth/sip/invest/confirm/failure-reasons-card';
import { OrderFailedCard } from '@/components/app/wealth/sip/invest/confirm/order-failed-card';
import { ProjectionCard } from '@/components/app/wealth/sip/invest/confirm/projection-card';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { useSipOrderSummary } from '@/hooks/wealth/sip/invest/confirm';
import { FAQPage } from '@/lib/faq';
import { AppRoute, href } from '@/lib/routes';
import { startNewSip } from '@/lib/wealth/sip-navigation';
import { CircleX } from 'lucide-react-native';
import { type ReactNode } from 'react';

export interface InvestmentFailedScreenProps {
  investmentOrderId: string;
  /** `order_cancelled` rather than `order_failed` — different cause, same end. */
  cancelled?: boolean;
}

/**
 * Terminal-order view (`5723:20336`, failure variant) — shown when the polled
 * order comes back `order_failed` or `order_cancelled`, whether that verdict
 * arrives on the consent screen, at the mandate step, or on the payment screen
 * of a one-time order.
 *
 * The order is dead either way, so the primary action starts a fresh SIP rather
 * than retrying a request that would read the same verdict. Support stays one
 * tap away in the header for anyone who needs to know why.
 */
export function InvestmentFailedScreen({
  investmentOrderId,
  cancelled = false,
}: InvestmentFailedScreenProps) {
  const summary = useSipOrderSummary(investmentOrderId);
  const { onBack: goHome } = useScreenBack(href(AppRoute.Home));
  // Reached by one-time orders too, from the payment screen. `isSip` reads true
  // until the order lands, so the SIP wording is what a still-loading screen
  // shows — the wrong half of the guess to correct after the fact.
  const { isSip } = summary;

  const header = (
    <PageHeader
      faqPage={FAQPage.SIP_ORDER_FAILED}
      pageName={cancelled ? 'Order cancelled' : 'Order failed'}
      leftContent={<IconButton variant="back" onPress={goHome} />}
    />
  );

  /*
    `startNewSip`, not a bare route push: this order is dead, and every store
    still scoped to it — the draft, its mandate session, its consent session —
    has to go with it. Reaching the amount screen with them intact is what let a
    fresh SIP be submitted carrying the dead order's identity. The label says
    what the button does, too: nothing about this order is being retried.
  */
  const footer = (
    <PageFooter>
      <Button size="lg" widthStyle="fill" onPress={startNewSip}>
        {isSip ? 'Start a new SIP' : 'Start a new investment'}
      </Button>
    </PageFooter>
  );

  const shell = (content: ReactNode) => (
    <>
      <Page contentClassName="gap-6">
        {header}
        {content}
        {footer}
      </Page>
    </>
  );

  if (summary.loading) {
    return shell(
      <>
        <CardSkeleton height={12} />
        <CardSkeleton height={8} />
        <CardSkeleton height={10} />
      </>,
    );
  }

  const title = cancelled ? 'Order cancelled' : 'Oops! Order failed';
  let reasons: readonly string[] = ORDER_FAILED_REASONS;
  if (cancelled) reasons = ORDER_CANCELLED_REASONS;
  else if (!isSip) reasons = LUMPSUM_ORDER_FAILED_REASONS;

  if (summary.error) {
    return shell(
      <>
        <FeedbackState
          icon={CircleX}
          tone="error"
          description={
            isSip
              ? "This order didn't go through, so no SIP was set up. We couldn't load its details — our team can tell you why."
              : "This order didn't go through, so nothing was invested. We couldn't load its details — our team can tell you why."
          }
          title={title}
        />
        <FailureReasonsCard reasons={reasons} />
      </>,
    );
  }

  return shell(
    <>
      <OrderFailedCard
        amount={summary.amountLabel}
        /* A one-time order has no cadence to print, and the card's separator
           would otherwise sit beside an empty string. */
        frequency={isSip ? summary.frequencyLabel : 'One-time'}
        fundName={summary.fundName}
        title={title}
      />
      <FailureReasonsCard reasons={reasons} />
      <ProjectionCard
        assumedReturnPercent={summary.projection.annualReturnPercent}
        contributionLabel={summary.contributionLabel}
        disclosure={summary.projection.disclosure}
        futureValueLabel={summary.projection.futureValueLabel}
        years={summary.projection.years}
      />
    </>,
  );
}
