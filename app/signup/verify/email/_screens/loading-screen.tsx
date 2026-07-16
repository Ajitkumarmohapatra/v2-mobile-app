import { Stepper } from '@/components/app/signup/_shared';
import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';

/** Initial email-profile skeleton. */
export function EmailOtpLoadingScreen() {
  return (
    <Page contentClassName="gap-space-24">
      <PageHeader logo />
      <Stepper currentStep={2} totalSteps={7} />
      <CardSkeleton height={6} />
      <CardSkeleton height={3.5} />
      <CardSkeleton height={7} />
      <PageFooter>
        <CardSkeleton height={3.5} radius={1.75} />
      </PageFooter>
    </Page>
  );
}
