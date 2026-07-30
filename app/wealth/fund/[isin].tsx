import type { FundFact } from '@/api/types/wealth';
import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { FundDetailsContent } from '@/components/app/wealth/sip/invest/fund-details/fund-details-content';
import { FundDetailsTabs } from '@/components/app/wealth/sip/invest/fund-details/fund-details-tabs';
import { FundHoldingsContent } from '@/components/app/wealth/sip/invest/fund-details/fund-holdings-content';
import { FundOverviewContent } from '@/components/app/wealth/sip/invest/fund-details/fund-overview-content';
import { FundSummaryHeader } from '@/components/app/wealth/sip/invest/fund-details/fund-summary-header';
import { Button } from '@/components/ui-v2/button';
import { CardSkeleton } from '@/components/ui-v2/card';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import {
  useFundDetailsFlow,
  type FundDetailsState,
} from '@/hooks/wealth/sip/invest/fund-details';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { resolveAmcLogoSource } from '@/lib/assets';
import { AppRoute, sipDetailsRoute } from '@/lib/routes';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

const HEADING_CLASS =
  'font-helvetica-medium text-mobile-heading-1 leading-[32px] text-text-primary';
interface FailureCopy {
  title: string;
  description: string;
  /** Absent when retrying cannot help — a 404 is a verdict, not a blip. */
  retryable: boolean;
}

const FAILURE_COPY: Record<string, FailureCopy> = {
  invalid: {
    title: 'Invalid fund link',
    description: 'This link does not point at a fund we can open.',
    retryable: false,
  },
  'not-found': {
    title: 'Fund unavailable',
    description: 'This fund is no longer offered, or has no details published.',
    retryable: false,
  },
  unauthorized: {
    title: 'Session expired',
    description: 'Sign in again to view this fund.',
    retryable: false,
  },
  offline: {
    title: "Couldn't load fund details",
    description: 'No internet connection. Check your network and try again.',
    retryable: true,
  },
  timeout: {
    title: "Couldn't load fund details",
    description: 'This is taking longer than usual. Try again.',
    retryable: true,
  },
  'rate-limited': {
    title: 'Too many requests',
    description: 'Please wait a moment, then try again.',
    retryable: false,
  },
  'contract-error': {
    title: "Couldn't load fund details",
    description: 'This fund’s details are incomplete. Try again shortly.',
    retryable: true,
  },
  error: {
    title: "Couldn't load fund details",
    description: 'Something went wrong. Please try again.',
    retryable: true,
  },
};

/** `stats` is free-form; the fund house is whichever row is labelled as one. */
function fundHouseFrom(stats: FundFact[]): string | null {
  const row = stats.find((stat) => /fund\s*house|amc/i.test(stat.label));
  return row?.value ?? null;
}

/** App screen — Fund details (`4960:22271`). Thin: data/flow in useFundDetailsFlow. */
export default function FundDetailsScreen() {
  const { route: sipRoute } = useSipInvestmentOrderRoute();
  const { sipId } = useLocalSearchParams<{ sipId?: string | string[] }>();
  const [helpVisible, setHelpVisible] = useState(false);
  const { state, allocation, refreshing, refetch, activeTab, setActiveTab } =
    useFundDetailsFlow();

  // `sipId` names the order this fund was opened from, so back returns to that
  // SIP; without one, the fund was being browsed while choosing a scheme, and
  // the amount screen is where that choice belongs. Deliberately not gated on
  // history: a warm entry and a cold deep link must land in the same place.
  const fromOrderId = Array.isArray(sipId) ? sipId[0] : sipId;
  const { onBack: goBack } = useScreenBack(
    fromOrderId ? sipDetailsRoute(fromOrderId) : sipRoute(AppRoute.SipCreate),
  );

  return (
    <>
      <Page contentClassName="gap-space-24 pb-space-16">
        <PageHeader
          leftContent={<IconButton variant="back" onPress={goBack} />}
          rightContent={
            <IconButton variant="help" onPress={() => setHelpVisible(true)} />
          }
        />
        <Text className={HEADING_CLASS}>
          <Text className="font-helvetica-bold-italic text-brand-secondary">
            Fund{' '}
          </Text>
          <Text className="font-helvetica-bold text-text-primary">Details</Text>
        </Text>
        {renderBody({
          state,
          allocation,
          activeTab,
          setActiveTab,
          refreshing,
          refetch,
          goBack,
        })}

        {state.kind === 'ready' ? (
          <PageFooter>
            <Button
              icon={ArrowRight}
              size="lg"
              widthStyle="fill"
              onPress={() => router.replace(sipRoute(AppRoute.SipCreate))}
            >
              Start building wealth
            </Button>
          </PageFooter>
        ) : null}
      </Page>

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />
    </>
  );
}

function renderBody({
  state,
  allocation,
  activeTab,
  setActiveTab,
  refreshing,
  refetch,
  goBack,
}: {
  state: FundDetailsState;
  allocation: ReturnType<typeof useFundDetailsFlow>['allocation'];
  activeTab: ReturnType<typeof useFundDetailsFlow>['activeTab'];
  setActiveTab: ReturnType<typeof useFundDetailsFlow>['setActiveTab'];
  refreshing: boolean;
  refetch: () => void;
  goBack: () => void;
}) {
  if (state.kind === 'loading') {
    return (
      <View className="w-full gap-space-16 px-space-16">
        <CardSkeleton height={11} />
        <CardSkeleton height={7} />
        <CardSkeleton height={9} />
      </View>
    );
  }

  if (state.kind !== 'ready') {
    const copy = FAILURE_COPY[state.kind] ?? FAILURE_COPY.error;
    return (
      <FeedbackState
        actionLabel={copy.retryable ? 'Retry' : 'View funds'}
        className="mx-space-16"
        description={copy.description}
        loading={refreshing}
        title={copy.title}
        onAction={copy.retryable ? refetch : goBack}
      />
    );
  }

  const { data } = state;

  return (
    <>
      <FundSummaryHeader
        category={data.summary.category}
        logo={resolveAmcLogoSource(
          fundHouseFrom(data.stats) ?? data.summary.title,
        )}
        returns={data.summary.returns}
        returnsSuffix={data.summary.returnsSuffix}
        riskProfile={data.summary.riskProfile}
        title={data.summary.title}
      />

      <FundDetailsTabs value={activeTab} onValueChange={setActiveTab} />

      {activeTab === 'overview' ? (
        <FundOverviewContent
          about={data.about}
          details={data.details}
          manager={data.manager}
          riskProfile={data.summary.riskProfile}
          stats={data.stats}
        />
      ) : null}
      {activeTab === 'holdings' ? (
        <FundHoldingsContent allocation={allocation} holdings={data.holdings} />
      ) : null}
      {activeTab === 'details' ? (
        <FundDetailsContent details={data.details} />
      ) : null}
    </>
  );
}
