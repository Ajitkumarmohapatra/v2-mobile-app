import { IconButton } from '@/components/app/_shared';
import { ListInvestments } from '@/components/app/wealth/sip/list-investments';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { PageFrame, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { homeRoute } from '@/lib/routes';

const FLOW = 'wealth_sip_list';

function ListInvestmentsFlow() {
  const { onBack } = useScreenBack(homeRoute('invest'));

  return (
    <PageFrame>
      <PageHeader
        pageName="List Investments"
        leftContent={<IconButton variant="back" onPress={onBack} />}
      />
      <ListInvestments />
    </PageFrame>
  );
}

export default function ListInvestmentsScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="list">
      <ListInvestmentsFlow />
    </ErrorBoundary>
  );
}
