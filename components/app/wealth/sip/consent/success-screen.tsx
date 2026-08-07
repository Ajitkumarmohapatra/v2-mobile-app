import { useState, type ReactNode } from 'react';

import { WealthOrderStatus } from '@/api/types/wealth';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { InvestmentFailedScreen } from '@/components/app/wealth/sip/consent/failure-screen';
import { SipSettlingState } from '@/components/app/wealth/sip/consent/settling-state';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import {
  useSipOrderOutcome,
  useSipOrderSummary,
} from '@/hooks/wealth/sip/invest/confirm';
import { AppRoute, href } from '@/lib/routes';

import { CongratulationsCard } from '@/components/app/wealth/sip/invest/confirm/congratulations-card';
import { ImportantNotesCard } from '@/components/app/wealth/sip/invest/confirm/important-notes-card';
import { InvestmentLiveBanner } from '@/components/app/wealth/sip/invest/confirm/investment-live-banner';
import { ProjectionCard } from '@/components/app/wealth/sip/invest/confirm/projection-card';

const FLOW = 'wealth_sip_consent';

/**
 * Post-consent outcome view (`5723:20336`) — shown after the SIP OTP is
 * verified. It polls the order and renders the success view only once the
 * backend has actually activated the SIP.
 */
export function InvestmentSuccessScreen({
  investmentOrderId,
}: {
  investmentOrderId: string;
}) {
  const outcome = useSipOrderOutcome(investmentOrderId);
  const summary = useSipOrderSummary(investmentOrderId);
  const [helpVisible, setHelpVisible] = useState(false);
  // Consent is done whatever the order's outcome, so leaving is always safe —
  // but going *back* would return into a flow the user has just completed.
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
      supportContext={{ flow: FLOW, screen: 'sip_success' }}
      visible={helpVisible}
      onClose={() => setHelpVisible(false)}
    />
  );

  // While the order is still settling the only honest action is to wait, so the
  // footer says what is happening instead of offering a way out mid-confirm.
  const footer = (waiting: boolean) => (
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
      <Page contentClassName="gap-6">
        {header}
        {content}
        {footer(waiting)}
      </Page>
      {help}
    </>
  );

  // Consent places the order; the backend decides afterwards whether it becomes
  // a SIP. Until that verdict lands, neither congratulations nor a failure can
  // be claimed — so wait on the poll rather than asserting either.
  if (outcome.outcome === 'settling' && !outcome.error) {
    if (outcome.loading || outcome.polling) {
      return shell(<SipSettlingState />, true);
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
    return shell(
      <>
        <CardSkeleton height={12} />
        <CardSkeleton height={8} />
        <CardSkeleton height={10} />
      </>,
    );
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
      <CongratulationsCard
        amount={summary.amountLabel}
        frequency={summary.frequencyLabel}
        fundName={summary.fundName ?? 'your fund'}
        nextPaymentDate={summary.firstPaymentDate}
      />
      <InvestmentLiveBanner />
      <ImportantNotesCard />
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
