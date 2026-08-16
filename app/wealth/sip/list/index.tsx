import { IconButton } from '@/components/app/_shared';
import { ListInvestments } from '@/components/app/wealth/sip/list-investments';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { FAQPage } from '@/lib/faq';
import { homeRoute } from '@/lib/routes';

const FLOW = 'wealth_sip_list';

function ListInvestmentsFlow() {
  const { onBack } = useScreenBack(homeRoute('invest'));

  return (
    <Page className="px-0" contentClassName="px-0 py-4">
      <PageHeader
        faqPage={FAQPage.SIP_LIST}
        pageName="List Investments"
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />
      <ListInvestments />
    </Page>
  );
}

export default function ListInvestmentsScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="list">
      <ListInvestmentsFlow />
    </ErrorBoundary>
  );
}
