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
import { useCallback, useMemo, useRef, useState } from 'react';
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
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { fundDetailsRoute } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import {
  formatCompactSipAmount,
  projectRecurringInvestment,
  projectSipGrowth,
} from '@/lib/wealth/sip-summary';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  ComparisonChart,
  type ComparisonBar,
} from '@/components/app/wealth/sip/invest/create/comparison-chart';
import { EnterAmountCard } from '@/components/app/wealth/sip/invest/create/enter-amount-card';
import { FundOptionCard } from '@/components/app/wealth/sip/invest/create/fund-option-card';
import { CreateSipLoadingScreen } from '@/components/app/wealth/sip/invest/create/loading-screen';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';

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
const COMPARISON_YEARS = 3;
/** Long enough for the push to commit, short enough to feel unblocked. */
const DETAILS_PUSH_COOLDOWN_MS = 700;

const COMPARISON_OPTIONS = [
  {
    annualReturn: 0.02,
    labelLines: ['Bank', 'Account'] as [string, string],
  },
  {
    annualReturn: 0.07,
    labelLines: ['Fixed', 'Deposit'] as [string, string],
  },
  {
    annualReturn: 0.14,
    labelLines: ['This fund', 'on Blinkmoney'] as [string, string],
    highlighted: true,
  },
] as const;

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
  // Explicit ID only. This screen is the one that can rewrite an order's amount,
  // so a stale persisted draft must never be able to name the order it edits.
  const { investmentOrderId, route: sipRoute } = useSipInvestmentOrderRoute({
    allowDraftFallback: false,
  });
  const sip = useCreateSip(investmentOrderId);
  // Router pushes are async; two quick taps would stack two detail screens.
  const detailsNavigating = useRef(false);

  const openFundDetails = useCallback(
    (isin: string, supported: boolean) => {
      if (detailsNavigating.current) return;
      detailsNavigating.current = true;
      setTimeout(() => {
        detailsNavigating.current = false;
      }, DETAILS_PUSH_COOLDOWN_MS);

      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_FUND_DETAILS_OPENED, {
        is_supported: supported,
      });
      router.push(sipRoute(String(fundDetailsRoute(isin))));
    },
    [sipRoute],
  );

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
  const { comparisonBars, inflationValue } = useMemo(() => {
    const nextBars: ComparisonBar[] = COMPARISON_OPTIONS.map((option) => {
      const projection = projectRecurringInvestment({
        amount: sip.amount,
        frequency: sip.frequency,
        years: COMPARISON_YEARS,
        annualReturn: option.annualReturn,
      });

      return {
        value: projection.futureValue,
        investedAmount: projection.investedAmount,
        labelLines: option.labelLines,
        highlighted: 'highlighted' in option && option.highlighted,
      };
    });

    return {
      comparisonBars: nextBars,
      inflationValue: projectRecurringInvestment({
        amount: sip.amount,
        frequency: sip.frequency,
        years: COMPARISON_YEARS,
        annualReturn: 0.06,
      }).futureValue,
    };
  }, [sip.amount, sip.frequency]);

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
            // Chips and stepper bounds come from the selected fund, so no
            // offered value can contradict the minimum shown below the field.
            max={sip.amountMax}
            min={sip.amountMin}
            onAmountChange={sip.setAmount}
            onExpandedChange={sip.setAmountExpanded}
            presets={sip.amountPresets}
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
                  onDetails={() => openFundDetails(fund.isin, supported)}
                  onSelect={() => sip.selectFund(fund.fundId)}
                />
              ))}
            </View>
          )}
        </View>

        <ComparisonChart
          bars={comparisonBars}
          inflationValue={inflationValue}
        />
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
