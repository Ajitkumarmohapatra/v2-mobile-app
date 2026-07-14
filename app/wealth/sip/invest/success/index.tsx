import { ROUTES } from '@/lib/routes';
import { AppButton } from '@/components/ui/button/button';
import { AppPage } from '@/components/ui/page/app-page';
import { BmNavHeader } from '@/components/ui/page/bm-nav-header';
import { router } from 'expo-router';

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
    <AppPage
      className="bg-bg-page"
      contentClassName="gap-space-24"
      footer={
        <AppButton size="large" onPress={() => router.replace(ROUTES.home)}>
          Go to home
        </AppButton>
      }
      header={
        <>
          <BmNavHeader
            showBack
            showDivider
            onBackPress={() => router.back()}
            onHelpPress={() => {}}
          />
        </>
      }
      pinFooter
      scroll
    >
      <CongratulationsCard />
      <InvestmentLiveBanner />
      <ImportantNotesCard />
      <ProjectionCard />
    </AppPage>
  );
}
