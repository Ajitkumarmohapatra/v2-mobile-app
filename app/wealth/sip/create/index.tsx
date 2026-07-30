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
  DrawerSheet,
  FeedbackState,
  HelpDrawer,
  IconButton,
} from '@/components/app/_shared';
import { Stepper } from '@/components/app/signup/_shared';
import {
  GoalsPicker,
  type GoalOption,
} from '@/components/app/wealth/sip/invest/create/goals-picker';
import { TopSelection } from '@/components/app/wealth/sip/invest/create/top-selection';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import {
  SIP_FREQUENCY_OPTIONS,
  useCreateSip,
} from '@/hooks/wealth/sip/invest/create';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, fundDetailsRoute, href } from '@/lib/routes';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import {
  formatCompactSipAmount,
  projectRecurringInvestment,
  projectSipGrowth,
} from '@/lib/wealth/sip-summary';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  ComparisonChart,
  type ComparisonBar,
} from '@/components/app/wealth/sip/invest/create/comparison-chart';
import { EnterAmountCard } from '@/components/app/wealth/sip/invest/create/enter-amount-card';
import { FundAllocationRow } from '@/components/app/wealth/sip/invest/create/fund-allocation-row';
import { FundOptionCard } from '@/components/app/wealth/sip/invest/create/fund-option-card';
import { InvestDayRow } from '@/components/app/wealth/sip/invest/create/invest-day-row';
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

/**
 * What the fund is compared against.
 *
 * These two are house assumptions about the alternatives, not fund data — a
 * typical savings rate and a typical FD rate. The fund's own bar is not here:
 * its rate belongs to the selected fund and is resolved from that fund's fact
 * sheet, because a bar labelled "This fund" that never changes with the fund is
 * simply wrong once there is more than one.
 */
const BENCHMARK_OPTIONS = [
  {
    annualReturn: 0.02,
    labelLines: ['Bank', 'Account'] as [string, string],
  },
  {
    annualReturn: 0.07,
    labelLines: ['Fixed', 'Deposit'] as [string, string],
  },
] as const;

/** Assumed inflation, for the reference line. */
const INFLATION_RATE = 0.06;

/**
 * App screen — amount + active-fund selection (`5170:23538`).
 *
 * Mounts immediately. It used to wait on the persisted draft to hydrate, because
 * it seeded the amount and fund from it; now those come from the routed order
 * (or from nothing, for a new SIP). Waiting was actively harmful: while the gate
 * was up, `useCreateSip` had not run, so a routed order that turns out to be
 * locked was not yet redirecting and back was unguarded.
 */
export default function CreateSipScreen() {
  return (
    <ErrorBoundary flow="sip_create" screen="create">
      <CreateSipScreenBody />
    </ErrorBoundary>
  );
}

function CreateSipScreenBody() {
  const [helpVisible, setHelpVisible] = useState(false);
  const { investmentOrderId, route: sipRoute } = useSipInvestmentOrderRoute();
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

  // Every figure below is illustrated at the *selected fund's* rate, so picking
  // a different fund moves all of them together.
  const returnRate = sip.annualReturn.rate;

  const projectionHorizons = PROJECTION_YEARS.map((years) => ({
    label: `${years} Year`,
    value: formatCompactSipAmount(
      projectSipGrowth(sip.amount, sip.frequency, returnRate, years)
        .futureValue,
    ),
  }));
  const projectionTotal = formatCompactSipAmount(
    projectSipGrowth(
      sip.amount,
      sip.frequency,
      returnRate,
      FEATURED_PROJECTION_YEARS,
    ).futureValue,
  ).replace(/(Cr|L|K)$/, ' $1');
  const { comparisonBars, inflationValue } = useMemo(() => {
    const project = (annualReturn: number) =>
      projectRecurringInvestment({
        amount: sip.amount,
        frequency: sip.frequency,
        years: COMPARISON_YEARS,
        annualReturn,
      });

    const nextBars: ComparisonBar[] = BENCHMARK_OPTIONS.map((option) => {
      const projection = project(option.annualReturn);
      return {
        value: projection.futureValue,
        investedAmount: projection.investedAmount,
        labelLines: option.labelLines,
        highlighted: false,
      };
    });

    const fundProjection = project(returnRate);
    nextBars.push({
      value: fundProjection.futureValue,
      investedAmount: fundProjection.investedAmount,
      labelLines: ['This fund', 'on Blinkmoney'],
      highlighted: true,
    });

    return {
      comparisonBars: nextBars,
      inflationValue: project(INFLATION_RATE).futureValue,
    };
  }, [returnRate, sip.amount, sip.frequency]);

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
            <IconButton
              variant="back"
              onPress={() => router.replace(href(AppRoute.Home))}
            />
          }
          rightContent={<IconButton variant="help" onPress={openHelp} />}
        />

        <Stepper currentStep={1} totalSteps={7} />

        {/*
          The scheme this order was created with is no longer in the fund list.
          Saving would upsert the order against whichever fund the screen fell
          back to — silently moving a live SIP to a different scheme.
        */}
        {sip.resumeFundUnavailable ? (
          <FeedbackState
            description="We couldn't load the fund this SIP was set up with, so it can't be edited here. Cancel it from the SIP details screen and start a fresh one."
            title="Original scheme unavailable"
          />
        ) : null}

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
          {/* Monthly money leaves the account on a day the user picks, not one
              the screen chose for them. Gated on the fund supporting monthly
              (`amountMin > 0`) rather than on the amount being valid, so
              typing an out-of-range figure does not make the row disappear. */}
          {sip.frequency === 'monthly' && sip.amountMin > 0 ? (
            <InvestDayRow
              allowedDates={sip.allowedSipDates}
              firstInstallmentDate={sip.firstInstallmentDate}
              selectedDay={sip.sipDay}
              onSelectDay={sip.setSipDay}
            />
          ) : null}
          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-text-secondary',
            })}
          >
            {sip.returnDisclosure}
          </Text>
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
              {sip.fundOptions.map(({ fund, minimum, supported, facts }) => (
                <FundOptionCard
                  key={fund.fundId}
                  facts={facts}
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

        <FundAllocationRow
          allocation={sip.selectedFund?.allocation}
          amount={sip.amount}
        />

        <ComparisonChart
          bars={comparisonBars}
          inflationValue={inflationValue}
        />
        <Text className="h-fit w-full text-left text-sm">*T&amp;C apply</Text>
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

      {/*
        A second SIP on the same day is allowed, but is far more often someone
        who did not realise the first one went through. Nothing server-side
        stops it, so this is the only place it can be caught.
      */}
      <DrawerSheet
        subtitle="You already started a SIP today. Creating another one sets up a separate investment with its own AutoPay."
        title="Start another SIP?"
        visible={sip.duplicateWarningOpen}
        onClose={sip.dismissDuplicateWarning}
        footer={
          <View className="w-full gap-space-8">
            <Button
              size="lg"
              status={sip.submitting ? 'loading' : 'default'}
              widthStyle="fill"
              onPress={() => void sip.confirmDuplicate()}
            >
              Yes, create another SIP
            </Button>
            <Button
              size="lg"
              variant="ghost"
              widthStyle="fill"
              onPress={sip.dismissDuplicateWarning}
            >
              Cancel
            </Button>
          </View>
        }
      >
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-text-secondary',
          })}
        >
          Your existing SIP is unaffected either way.
        </Text>
      </DrawerSheet>
    </>
  );
}
