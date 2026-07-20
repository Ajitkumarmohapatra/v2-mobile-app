import { router } from 'expo-router';

import { IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useSipOrderSummary } from '@/hooks/wealth/sip/invest/confirm';
import { AppRoute, href } from '@/lib/routes';

import { CongratulationsCard } from '@/components/app/wealth/sip/invest/confirm/congratulations-card';
import { ImportantNotesCard } from '@/components/app/wealth/sip/invest/confirm/important-notes-card';
import { InvestmentLiveBanner } from '@/components/app/wealth/sip/invest/confirm/investment-live-banner';
import { ProjectionCard } from '@/components/app/wealth/sip/invest/confirm/projection-card';

/** Investment success view (`5723:20336`) — shown after SIP OTP is verified. */
export function InvestmentSuccessScreen() {
  const summary = useSipOrderSummary();

  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
        rightContent={<IconButton variant="help" onPress={() => {}} />}
      />

      <CongratulationsCard
        amount={summary.amountLabel}
        frequency={summary.frequencyLabel}
        fundName={summary.fundName ?? 'your fund'}
        nextPaymentDate={summary.firstPaymentDate}
      />
      <InvestmentLiveBanner />
      <ImportantNotesCard />
      <ProjectionCard
        contributionLabel={summary.contributionLabel}
        futureValueLabel={summary.projection.futureValueLabel}
        years={summary.projection.years}
      />

      <PageFooter>
        <Button
          size="lg"
          widthStyle="fill"
          onPress={() => router.replace(href(AppRoute.Home))}
        >
          Go to home
        </Button>
      </PageFooter>
    </Page>
  );
}
