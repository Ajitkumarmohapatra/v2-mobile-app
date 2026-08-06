import { useState, type ReactNode } from 'react';

import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import {
  FailureReasonsCard,
  ORDER_CANCELLED_REASONS,
  ORDER_FAILED_REASONS,
} from '@/components/app/wealth/sip/invest/confirm/failure-reasons-card';
import { OrderFailedCard } from '@/components/app/wealth/sip/invest/confirm/order-failed-card';
import { ProjectionCard } from '@/components/app/wealth/sip/invest/confirm/projection-card';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { useSipOrderSummary } from '@/hooks/wealth/sip/invest/confirm';
import { AppRoute, href } from '@/lib/routes';
import { startNewSip } from '@/lib/wealth/sip-navigation';

const FLOW = 'wealth_sip_consent';

export interface InvestmentFailedScreenProps {
  investmentOrderId: string;
  /** `order_cancelled` rather than `order_failed` — different cause, same end. */
  cancelled?: boolean;
}

/**
 * Terminal-order view (`5723:20336`, failure variant) — shown when the polled
 * order comes back `order_failed` or `order_cancelled`.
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
  const [helpVisible, setHelpVisible] = useState(false);
  const { onBack: goHome } = useScreenBack(href(AppRoute.Home));

  const header = (
    <PageHeader
      leftContent={<IconButton variant="back" onPress={goHome} />}
      rightContent={
        <IconButton variant="help" onPress={() => setHelpVisible(true)} />
      }
    />
  );

  const help = (
    <HelpDrawer
      items={SIP_HELP_ITEMS}
      supportContext={{ flow: FLOW, screen: 'sip_failed' }}
      visible={helpVisible}
      onClose={() => setHelpVisible(false)}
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
        Start a new SIP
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
      {help}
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
  const reasons = cancelled ? ORDER_CANCELLED_REASONS : ORDER_FAILED_REASONS;

  // The verdict is known; the order's figures are not. State the verdict, and
  // leave out an amount card that would read `₹0` for the failed investment.
  if (summary.error) {
    return shell(
      <>
        <FeedbackState
          description="This order didn't go through, so no SIP was set up. We couldn't load its details — our team can tell you why."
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
        frequency={summary.frequencyLabel}
        fundName={summary.fundName ?? 'your fund'}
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
