import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';

import { HelpDrawer, IconButton } from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { ROUTES } from '@/lib/routes';

import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { FundDetailsContent } from '@/components/app/wealth/sip/invest/fund-details/fund-details-content';
import {
  FundDetailsTabs,
  type FundDetailsTab,
} from '@/components/app/wealth/sip/invest/fund-details/fund-details-tabs';
import { FundHoldingsContent } from '@/components/app/wealth/sip/invest/fund-details/fund-holdings-content';
import { FundOverviewContent } from '@/components/app/wealth/sip/invest/fund-details/fund-overview-content';
import { FundSummaryHeader } from '@/components/app/wealth/sip/invest/fund-details/fund-summary-header';

/** App screen — Fund details Overview (`4960:22271`). */
export default function FundDetailsScreen() {
  const [activeTab, setActiveTab] = useState<FundDetailsTab>('overview');
  const [helpVisible, setHelpVisible] = useState(false);

  return (
    <>
      <Page contentClassName="gap-space-24 pb-space-16">
        <PageHeader
          pageName="Fund details"
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />

        <FundSummaryHeader />

        <FundDetailsTabs value={activeTab} onValueChange={setActiveTab} />

        {activeTab === 'overview' ? <FundOverviewContent /> : null}
        {activeTab === 'holdings' ? <FundHoldingsContent /> : null}
        {activeTab === 'details' ? <FundDetailsContent /> : null}

        <PageFooter>
          <Button
            icon={ArrowRight}
            size="lg"
            widthStyle="fill"
            onPress={() => router.replace(ROUTES.investCreate)}
          >
            Start building wealth
          </Button>
        </PageFooter>
      </Page>

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}
