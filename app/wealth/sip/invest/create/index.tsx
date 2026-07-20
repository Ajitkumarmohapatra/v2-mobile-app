import { router } from 'expo-router';
import {
  ArrowRight,
  Car,
  CircleAlert,
  Plane,
  Rocket,
  Smartphone,
  Target,
} from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

import {
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import {
  GoalsPicker,
  type GoalOption,
} from '@/components/app/wealth/sip/invest/create/goals-picker';
import { PromoBannerCarousel } from '@/components/app/wealth/sip/invest/create/promo-banner-carousel';
import { TopSelection } from '@/components/app/wealth/sip/invest/create/top-selection';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import {
  SIP_FREQUENCY_OPTIONS,
  useCreateSip,
} from '@/hooks/wealth/sip/invest/create';
import { fundDetailsRoute } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import {
  formatCompactSipAmount,
  projectSipGrowth,
} from '@/lib/wealth/sip-summary';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { ComparisonChart } from '@/components/app/wealth/sip/invest/create/comparison-chart';
import { EnterAmountCard } from '@/components/app/wealth/sip/invest/create/enter-amount-card';
import { FundOptionCard } from '@/components/app/wealth/sip/invest/create/fund-option-card';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';
import { CreateSipLoadingScreen } from './_screens/loading-screen';

const GOALS: GoalOption[] = [
  { id: 'freedom', label: 'Freedom', icon: Target },
  { id: 'startup', label: 'Startup', icon: Rocket },
  { id: 'gadgets', label: 'Gadgets', icon: Smartphone },
  { id: 'emergencies', label: 'Emergencies', icon: CircleAlert },
  { id: 'car', label: 'Car', icon: Car },
  { id: 'vacation', label: 'Vacation', icon: Plane },
];

const PROJECTION_YEARS = [1, 5, 10, 30] as const;
const FEATURED_PROJECTION_YEARS = 5;

/**
 * App screen — amount + active-fund selection (`5170:23538`).
 *
 * `useCreateSip` seeds its amount/fund from the persisted draft, so it must not
 * mount until that draft has hydrated — otherwise a cold start reads `null` and
 * silently resets the user's saved amount to the fund minimum.
 */
export default function CreateSipScreen() {
  return (
    <ErrorBoundary flow="sip_create" screen="create">
      <CreateSipScreenEntry />
    </ErrorBoundary>
  );
}

function CreateSipScreenEntry() {
  const draftHydrated = useInvestmentOrderFlowStore((s) => s._hasHydrated);
  if (!draftHydrated) return <CreateSipLoadingScreen />;
  return <CreateSipScreenBody />;
}

function CreateSipScreenBody() {
  const [helpVisible, setHelpVisible] = useState(false);
  const sip = useCreateSip();
  const projectionHorizons = PROJECTION_YEARS.map((years) => ({
    label: `${years} Year`,
    value: formatCompactSipAmount(
      projectSipGrowth(sip.amount, sip.frequency, years).futureValue,
    ),
  }));
  const projectionTotal = formatCompactSipAmount(
    projectSipGrowth(sip.amount, sip.frequency, FEATURED_PROJECTION_YEARS)
      .futureValue,
  ).replace(/(Cr|L|K)$/, ' $1');

  const openHelp = () => {
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_HELP_OPENED);
    setHelpVisible(true);
  };

  if (sip.loading) return <CreateSipLoadingScreen />;

  return (
    <>
      <Page contentClassName="gap-6">
        <PageHeader
          leftContent={
            <IconButton variant="back" onPress={() => router.back()} />
          }
          rightContent={<IconButton variant="help" onPress={openHelp} />}
        />

        <Stepper currentStep={1} totalSteps={7} />
        <PromoBannerCarousel />

        <View className="gap-space-8">
          <TopSelection
            options={SIP_FREQUENCY_OPTIONS}
            value={sip.frequency}
            onValueChange={sip.setFrequency}
          />
          <EnterAmountCard
            amount={sip.amount}
            dailyAmountLabel={`₹${sip.amount.toLocaleString('en-IN')} /${sip.frequency === 'monthly' ? 'month' : 'day'}`}
            expanded={sip.amountExpanded}
            horizons={projectionHorizons}
            onAmountChange={sip.setAmount}
            onExpandedChange={sip.setAmountExpanded}
            projectionTotal={projectionTotal}
            projectionYears={FEATURED_PROJECTION_YEARS}
          />
          {sip.amountError ? (
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-semantic-error',
              })}
            >
              {sip.amountError}
            </Text>
          ) : null}
        </View>

        <View className="gap-space-8">
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-heading',
            })}
          >
            Pick a goal
          </Text>
          <GoalsPicker
            goals={GOALS}
            selectedId={sip.goal}
            showAddGoal={false}
            onSelect={sip.setGoal}
          />
        </View>

        <View className="gap-space-8">
          <View className="flex-row items-center justify-between">
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-primary',
              })}
            >
              Choose a fund
            </Text>
            {sip.refreshing ? (
              <Text
                className={textStyleClassName(mobileTextStyles.tertiary, {
                  colorClass: 'text-text-secondary',
                })}
              >
                Refreshing…
              </Text>
            ) : null}
          </View>

          {sip.fetchError || sip.empty ? (
            <FeedbackState
              actionLabel={sip.fetchError ? 'Retry' : 'Refresh'}
              description={
                sip.fetchError
                  ? sip.fetchErrorMessage
                  : 'No funds are available right now.'
              }
              loading={sip.refreshing}
              title={sip.fetchError ? sip.fetchErrorTitle : 'No funds yet'}
              onAction={sip.refetch}
            />
          ) : (
            <View accessibilityRole="radiogroup" className="gap-space-8">
              {sip.fundOptions.map(({ fund, minimum, supported }) => (
                <FundOptionCard
                  key={fund.fundId}
                  minimum={minimum}
                  planType={fund.planType}
                  selected={sip.selectedFundId === fund.fundId}
                  subtitle={fund.fundName}
                  supported={supported}
                  title={fund.schemeName}
                  onDetails={() => {
                    logEvent(
                      ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_FUND_DETAILS_OPENED,
                      { is_supported: supported },
                    );
                    router.push(fundDetailsRoute(fund.isin));
                  }}
                  onSelect={() => sip.selectFund(fund.fundId)}
                />
              ))}
            </View>
          )}
        </View>

        <ComparisonChart />
        <Text className="h-fit w-full text-left text-sm leading-[100%]">
          *T&amp;C apply
        </Text>
        <PageFooter>
          <Button
            icon={ArrowRight}
            className="m-0"
            size="lg"
            status={
              sip.submitting
                ? 'loading'
                : sip.canSubmit
                  ? 'default'
                  : 'disabled'
            }
            widthStyle="fill"
            onPress={sip.submit}
          >
            {sip.ctaLabel}
          </Button>
          {sip.submitError ? (
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-semantic-error',
              })}
            >
              {sip.submitError}
            </Text>
          ) : null}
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
