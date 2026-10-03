import { IconButton } from '@/components/app/_shared';
import type { ButtonStatus } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageHeader } from '@/components/ui-v2/page';
import type { FAQPage } from '@/lib/faq';
import type { ReactNode } from 'react';

export function WithdrawPageHeader({
  faqPage,
  pageName,
  onBack,
}: {
  faqPage: FAQPage;
  pageName: string;
  onBack: (() => void) | undefined;
}) {
  return (
    <PageHeader
      faqPage={faqPage}
      pageName={pageName}
      leftContent={<IconButton variant="back" onPress={onBack} />}
    />
  );
}

export function WithdrawLoadingPage({
  header,
  skeletonHeights = [10, 14],
}: {
  header: ReactNode;
  skeletonHeights?: readonly number[];
}) {
  return (
    <Page contentClassName="gap-6">
      {header}
      {skeletonHeights.map((height, index) => (
        <CardSkeleton key={index} height={height} />
      ))}
    </Page>
  );
}

export function actionButtonStatus(
  isLoading: boolean,
  isEnabled: boolean,
): ButtonStatus {
  if (isLoading) return 'loading';
  return isEnabled ? 'default' : 'disabled';
}
