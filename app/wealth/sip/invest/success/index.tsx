import { router } from 'expo-router';

import { IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { ROUTES } from '@/lib/routes';

import { CongratulationsCard } from './_components/congratulations-card';
import { ImportantNotesCard } from './_components/important-notes-card';
import { InvestmentLiveBanner } from './_components/investment-live-banner';
import { ProjectionCard } from './_components/projection-card';

/**
 * App screen — investment success (`5723:20336`).
 * Shown after SIP OTP is verified.
 */
export default function InvestmentSuccessScreen() {
  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
        rightContent={<IconButton variant="help" onPress={() => {}} />}
      />

      <CongratulationsCard />
      <InvestmentLiveBanner />
      <ImportantNotesCard />
      <ProjectionCard />

      <PageFooter>
        <Button
          size="lg"
          widthStyle="fill"
          onPress={() => router.replace(ROUTES.home)}
        >
          Go to home
        </Button>
      </PageFooter>
    </Page>
  );
}
