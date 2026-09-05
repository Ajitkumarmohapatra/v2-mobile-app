import { IconButton, IconButtonSpacer } from '@/components/app/_shared';
import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';

export function CreateInvestmentLoadingScreen({
  onBack,
}: {
  /** Absent on a first investment, which has no screen behind it. */
  onBack?: () => void;
}) {
  return (
    <Page contentClassName="gap-6">
      <PageHeader
        faqPage={FAQPage.SIP_CREATE}
        pageName="Select Amount"
        leftContent={
          onBack ? (
            <IconButton variant="back" onPress={onBack} />
          ) : (
            <IconButtonSpacer />
          )
        }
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
