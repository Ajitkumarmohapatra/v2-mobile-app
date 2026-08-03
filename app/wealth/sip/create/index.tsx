import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, ChevronRight } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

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
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBack } from '@/hooks/shared';
import {
  SIP_FREQUENCY_OPTIONS,
  useCreateSip,
} from '@/hooks/wealth/sip/invest/create';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, fundDetailsRoute, href } from '@/lib/routes';
import {
  intentRouteFromAmount,
  parseProductInterestNeededParam,
  parseSignupEntryParam,
  PRODUCT_INTEREST_NEEDED_PARAM,
  SIGNUP_ENTRY_PARAM,
} from '@/lib/signup/onboarding-flow';
import { cn } from '@/lib/utils';
import { GROWTH_BENCHMARKS, INFLATION_RATE } from '@/lib/wealth/benchmarks';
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
import { FundBasketCard } from '@/components/app/wealth/sip/invest/create/fund-basket-card';
import { FundOptionCard } from '@/components/app/wealth/sip/invest/create/fund-option-card';
import { InvestDayRow } from '@/components/app/wealth/sip/invest/create/invest-day-row';
import { CreateSipLoadingScreen } from '@/components/app/wealth/sip/invest/create/loading-screen';
import { SIP_HELP_ITEMS } from '@/components/app/wealth/sip/invest/create/sip-help-items';

const GOALS: GoalOption[] = [
  { id: 'freedom', label: '⛓️‍💥 Freedom' },
  { id: 'startup', label: '🚀 Startup' },
  { id: 'gadgets', label: '💻 Gadgets' },
  { id: 'emergencies', label: '🚨 Emergencies' },
  { id: 'car', label: '🚗 Car' },
  { id: 'vacation', label: '🌴 Vacation' },
];

const PROJECTION_YEARS = [1, 5, 10, 30] as const;
const FEATURED_PROJECTION_YEARS = 5;
const COMPARISON_YEARS = 3;
/** Long enough for the push to commit, short enough to feel unblocked. */
const DETAILS_PUSH_COOLDOWN_MS = 700;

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
  const [fundPickerOpen, setFundPickerOpen] = useState(false);
  const { investmentOrderId, route: sipRoute } = useSipInvestmentOrderRoute();
  const sip = useCreateSip(investmentOrderId);
  const routeParams = useLocalSearchParams();
  // The amount screen is where a SIP begins, so its Back is the dashboard —
  // except on the one entry that does have a step behind it, signup intent,
  // which says so in the route because these screens `replace` rather than push.
  const fromIntent =
    parseSignupEntryParam(
      routeParams[SIGNUP_ENTRY_PARAM] as string | string[] | undefined,
    ) === 'intent';
  const { onBack } = useScreenBack(
    fromIntent
      ? intentRouteFromAmount(
          parseProductInterestNeededParam(
            routeParams[PRODUCT_INTEREST_NEEDED_PARAM] as
              string | string[] | undefined,
          ),
        )
      : href(AppRoute.Home),
  );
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

  // The fact sheet's own wording wins when it publishes one — it is rendered
  // verbatim everywhere else in the app. Otherwise the resolved rate is stated
  // plainly, with the assumption disclosed under the amount field.
  const returnsLabel = sip.selectedFundDetails?.summary.returns
    ? `${sip.selectedFundDetails.summary.returns} p.a.*`
    : `~${sip.annualReturn.percent.toFixed(0)}% p.a.*`;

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

    const nextBars: ComparisonBar[] = GROWTH_BENCHMARKS.map((benchmark) => {
      const projection = project(benchmark.rate);
      return {
        value: projection.futureValue,
        investedAmount: projection.investedAmount,
        labelLines: benchmark.labelLines,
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

  if (sip.loading) return <CreateSipLoadingScreen onBack={onBack} />;

  return (
    <>
      <Page contentClassName="gap-6">
        <PageHeader
          leftContent={<IconButton variant="back" onPress={onBack} />}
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
            <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-semantic-error">
              <Numerals>{sip.amountError}</Numerals>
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
        </View>

        <View className="gap-space-8">
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-heading">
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
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-heading">
              Saving in
            </Text>
            {sip.refreshing ? (
              <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                Refreshing…
              </Text>
            ) : (
              <Pressable
                accessibilityRole="button"
                className="flex-row items-center gap-1"
                onPress={() => setFundPickerOpen(true)}
              >
                <Text
                  className={cn(
                    'underline',
                    'font-mulish-bold text-mobile-body-text leading-[150%] text-brand-secondary',
                  )}
                >
                  Explore more funds
                </Text>
                <NativeWindLucideIcon
                  className="text-brand-secondary"
                  icon={ChevronRight}
                  size={16}
                />
              </Pressable>
            )}
          </View>

          {sip.fetchError || sip.empty || !sip.selectedFund ? (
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
            <FundBasketCard
              allocation={sip.selectedFund.allocation}
              amount={sip.amount}
              fundName={sip.selectedFund.schemeName}
              manager={sip.selectedFundDetails?.manager}
              recommended={sip.selectedFund.fundId === sip.funds[0]?.fundId}
              returnsLabel={returnsLabel}
              onPress={() =>
                openFundDetails(sip.selectedFund?.isin ?? '', true)
              }
            />
          )}
        </View>

        <ComparisonChart
          bars={comparisonBars}
          inflationValue={inflationValue}
        />
        <Text className="h-fit w-full text-left text-mobile-secondary-text leading-[150%] text-text-tertiary">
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
            <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-semantic-error">
              <Numerals>{sip.submitError}</Numerals>
            </Text>
          ) : null}
        </PageFooter>
      </Page>

      <HelpDrawer
        items={SIP_HELP_ITEMS}
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
      />

      <DrawerSheet
        subtitle="Your SIP amount, goal and projections follow whichever fund you pick."
        title="Explore funds"
        visible={fundPickerOpen}
        onClose={() => setFundPickerOpen(false)}
      >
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
              onDetails={() => {
                setFundPickerOpen(false);
                openFundDetails(fund.isin, supported);
              }}
              onSelect={() => {
                sip.selectFund(fund.fundId);
                setFundPickerOpen(false);
              }}
            />
          ))}
        </View>
      </DrawerSheet>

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
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          Your existing SIP is unaffected either way.
        </Text>
      </DrawerSheet>
    </>
  );
}
