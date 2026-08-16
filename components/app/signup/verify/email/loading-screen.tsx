import { CardSkeleton } from '@/components/ui-v2/card/card-skeleton';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { FAQPage } from '@/lib/faq';

/** Initial email-profile skeleton. */
export function EmailOtpLoadingScreen() {
  return (
    <Page contentClassName="gap-6">
      <PageHeader faqPage={FAQPage.SIGNUP_EMAIL} logo />
      <CardSkeleton height={6} />
      <CardSkeleton height={3.5} />
      <CardSkeleton height={7} />
      <PageFooter>
        <CardSkeleton height={3.5} radius={1.75} />
      </PageFooter>
    </Page>
  );
}
