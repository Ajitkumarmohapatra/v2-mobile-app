import { router } from 'expo-router';

import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';

/** Full initial skeleton while the active-fund list is loading. */
export function CreateSipLoadingScreen() {
  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        leftContent={
          <IconButton variant="back" onPress={() => router.back()} />
        }
        rightContent={<IconButton variant="help" onPress={() => {}} />}
      />
      <Stepper currentStep={1} totalSteps={7} />
      <CardSkeleton height={7} />
      <CardSkeleton height={10} />
      <CardSkeleton height={5} />
      <CardSkeleton height={7} />
      <CardSkeleton height={7} />
      <PageFooter>
        <CardSkeleton height={3.5} radius={1.75} />
      </PageFooter>
    </Page>
  );
}
