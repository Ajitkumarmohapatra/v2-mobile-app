import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { ListInvestments } from '@/components/app/wealth/sip/list-investments';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { PageFrame, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import { homeRoute } from '@/lib/routes';
import { useState } from 'react';

const FLOW = 'wealth_sip_list';

function ListInvestmentsFlow() {
  const { onBack } = useScreenBack(homeRoute('invest'));
  const [helpVisible, setHelpVisible] = useState(false);

  return (
    <>
      <PageFrame>
        <PageHeader
          pageName="List Investments"
          leftContent={<IconButton variant="back" onPress={onBack} />}
          rightContent={
            <IconButton
              variant="help"
              onPress={() => {
                logEvent(ANALYTICS_EVENT_NAMES.ACTIVITY_HELP_OPENED);
                setHelpVisible(true);
              }}
            />
          }
        />
        <ListInvestments />
      </PageFrame>

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        supportContext={{ flow: FLOW, screen: 'list' }}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}

export default function ListInvestmentsScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="list">
      <ListInvestmentsFlow />
    </ErrorBoundary>
  );
}
