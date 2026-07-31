import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSipOrderSummary } from '@/hooks/wealth/sip/invest/confirm';
import { useHaptics } from '@/lib/haptics';
import { AppRoute, href } from '@/lib/routes';

import { CongratulationsCard } from '@/components/app/wealth/sip/invest/confirm/congratulations-card';
import { ImportantNotesCard } from '@/components/app/wealth/sip/invest/confirm/important-notes-card';
import { InvestmentLiveBanner } from '@/components/app/wealth/sip/invest/confirm/investment-live-banner';
import { ProjectionCard } from '@/components/app/wealth/sip/invest/confirm/projection-card';

const FLOW = 'wealth_sip_consent';

/** Investment success view (`5723:20336`) — shown after SIP OTP is verified. */
export function InvestmentSuccessScreen({
  investmentOrderId,
}: {
  investmentOrderId: string;
}) {
  const summary = useSipOrderSummary(investmentOrderId);
  const [helpVisible, setHelpVisible] = useState(false);
  const { success } = useHaptics();

  // The SIP is live by the time this screen exists — true even in the loading
  // and error states below, which only concern reading its figures back. One
  // buzz for the completion; the Blink-coins animation rides this same one.
  useEffect(() => {
    success();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The SIP is already live at this point, so leaving is always safe — but
  // going *back* would return into a flow the user has just completed.
  const goHome = () => router.replace(href(AppRoute.Home));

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

  const footer = (
    <PageFooter>
      <Button haptic={false} size="lg" widthStyle="fill" onPress={goHome}>
        Go to home
      </Button>
    </PageFooter>
  );

  // Every amount formatter renders `₹0` for a missing order, so showing the
  // card before the order loads would congratulate the user on a ₹0 SIP.
  if (summary.loading) {
    return (
      <>
        <Page contentClassName="gap-space-24">
          {header}
          <CardSkeleton height={12} />
          <CardSkeleton height={8} />
          <CardSkeleton height={10} />
          {footer}
        </Page>
        {help}
      </>
    );
  }

  // The order was consented — that much is certain — but its figures cannot be
  // read. Say so rather than presenting ₹0 as the amount they committed to.
  if (summary.error) {
    return (
      <>
        <Page contentClassName="gap-space-24">
          {header}
          <FeedbackState
            actionLabel="Retry"
            description="Your investment is set up. We couldn't load its details right now."
            title="Investment started"
            onAction={() => void summary.retry()}
          />
          {footer}
        </Page>
        {help}
      </>
    );
  }

  return (
    <>
      <Page contentClassName="gap-space-24">
        {header}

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

        {footer}
      </Page>
      {help}
    </>
  );
}
