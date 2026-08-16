import { IconButton } from '@/components/app/_shared';
import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';

/**
 * Full initial skeleton while the active-fund list is loading.
 *
 * `onBack` is required and comes from the loaded screen, so the skeleton and
 * the screen it stands in for can never send Back to different places.
 */
export function CreateSipLoadingScreen({ onBack }: { onBack: () => void }) {
  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.SIP_CREATE}
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />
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
