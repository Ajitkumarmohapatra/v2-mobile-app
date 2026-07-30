import { IconButton } from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';

/**
 * Full initial skeleton while the active-fund list is loading.
 *
 * `onBack` is required and comes from the loaded screen, so the skeleton and
 * the screen it stands in for can never send Back to different places.
 */
export function CreateSipLoadingScreen({ onBack }: { onBack: () => void }) {
  return (
    <Page contentClassName="gap-space-24">
      <PageHeader
        leftContent={<IconButton variant="back" onPress={onBack} />}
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
