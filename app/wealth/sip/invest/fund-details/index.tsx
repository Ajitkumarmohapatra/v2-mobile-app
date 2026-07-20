import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useFundDetailsFlow } from '@/hooks/wealth/sip/invest/fund-details';
import { AppRoute, href } from '@/lib/routes';

import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { FundDetailsContent } from '@/components/app/wealth/sip/invest/fund-details/fund-details-content';
import { FundDetailsTabs } from '@/components/app/wealth/sip/invest/fund-details/fund-details-tabs';
import { FundHoldingsContent } from '@/components/app/wealth/sip/invest/fund-details/fund-holdings-content';
import { FundOverviewContent } from '@/components/app/wealth/sip/invest/fund-details/fund-overview-content';
import { FundSummaryHeader } from '@/components/app/wealth/sip/invest/fund-details/fund-summary-header';

/** App screen — Fund details (`4960:22271`). Thin: data/flow in useFundDetailsFlow. */
export default function FundDetailsScreen() {
  const [helpVisible, setHelpVisible] = useState(false);
  const { data, loading, error, refetch, activeTab, setActiveTab } =
    useFundDetailsFlow();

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

        {loading ? (
          <View className="w-full gap-space-16 px-space-16">
            <CardSkeleton height={11} />
            <CardSkeleton height={7} />
            <CardSkeleton height={9} />
          </View>
        ) : error || !data ? (
          <FeedbackState
            actionLabel="Retry"
            className="mx-space-16"
            description="Check your connection and try again."
            title="Couldn't load fund details"
            onAction={refetch}
          />
        ) : (
          <>
            <FundSummaryHeader
              category={data.summary.category}
              returns={data.summary.returns}
              returnsSuffix={data.summary.returnsSuffix}
              riskProfile={data.summary.riskProfile}
              title={data.summary.title}
            />

            <FundDetailsTabs value={activeTab} onValueChange={setActiveTab} />

            {activeTab === 'overview' ? (
              <FundOverviewContent
                about={data.about}
                manager={data.manager}
                stats={data.stats}
              />
            ) : null}
            {activeTab === 'holdings' ? (
              <FundHoldingsContent
                allocation={data.allocation}
                holdings={data.holdings}
              />
            ) : null}
            {activeTab === 'details' ? (
              <FundDetailsContent details={data.details} />
            ) : null}
          </>
        )}

        <PageFooter>
          <Button
            icon={ArrowRight}
            size="lg"
            widthStyle="fill"
            onPress={() => router.replace(href(AppRoute.SipInvestCreate))}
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
