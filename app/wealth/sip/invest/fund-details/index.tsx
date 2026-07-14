import { ROUTES } from '@/lib/routes';
import { AppButton } from '@/components/ui/button/button';
import { AppPage } from '@/components/ui/page/app-page';
import { PageHeader } from '@/components/ui/page/page-header';
import { HelpDrawer } from '@/components/ui/sheet/drawer-sheet';
import { router } from 'expo-router';
import { useState } from 'react';

import { SIP_HELP_ITEMS } from '../create/_components/sip-help-items';
import { FundDetailsContent } from './_components/fund-details-content';
import {
  FundDetailsTabs,
  type FundDetailsTab,
} from './_components/fund-details-tabs';
import { FundHoldingsContent } from './_components/fund-holdings-content';
import { FundOverviewContent } from './_components/fund-overview-content';
import { FundSummaryHeader } from './_components/fund-summary-header';

/** App screen — Fund details Overview (`4960:22271`). */
export default function FundDetailsScreen() {
  const [activeTab, setActiveTab] = useState<FundDetailsTab>('overview');
  const [helpVisible, setHelpVisible] = useState(false);

  return (
    <>
      <AppPage
        contentClassName="gap-space-24 px-0 pb-space-16"
        footer={
          <AppButton
            showTrailingArrow
            size="large"
            onPress={() => router.replace(ROUTES.investCreate)}
          >
            Start building wealth
          </AppButton>
        }
        header={
          <PageHeader
            showBack
            title="Fund details"
            onBackPress={() => router.back()}
            onHelpPress={() => setHelpVisible(true)}
          />
        }
      >
        <FundSummaryHeader />

        <FundDetailsTabs value={activeTab} onValueChange={setActiveTab} />

        {activeTab === 'overview' ? <FundOverviewContent /> : null}
        {activeTab === 'holdings' ? <FundHoldingsContent /> : null}
        {activeTab === 'details' ? <FundDetailsContent /> : null}
      </AppPage>

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}
