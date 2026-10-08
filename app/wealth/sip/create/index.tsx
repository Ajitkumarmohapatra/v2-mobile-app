import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  DrawerSheet,
  FeedbackState,
  IconButton,
  IconButtonSpacer,
} from '@/components/app/_shared';
import {
  ComparisonChart,
  type ComparisonBar,
} from '@/components/app/wealth/sip/invest/create/comparison-chart';
import { EnterAmountCard } from '@/components/app/wealth/sip/invest/create/enter-amount-card';
import { FundBasketCard } from '@/components/app/wealth/sip/invest/create/fund-basket-card';
import { FundOptionCard } from '@/components/app/wealth/sip/invest/create/fund-option-card';
import { IncomeSuggestionCard } from '@/components/app/wealth/sip/invest/create/income-suggestion-card';
import { InvestDayRow } from '@/components/app/wealth/sip/invest/create/invest-day-row';
import { CreateInvestmentLoadingScreen } from '@/components/app/wealth/sip/invest/create/loading-screen';
import { TopSelection } from '@/components/app/wealth/sip/invest/create/top-selection';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import {
  INVESTMENT_MODE_OPTIONS,
  useCreateInvestmentOrder,
} from '@/hooks/wealth/sip/invest/create';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import {
  APP_ENTRY_PARAM,
  isLaunchEntryParam,
} from '@/lib/navigation/app-entry-routes';
import { returnToScreen } from '@/lib/navigation/back-routing';
import {
  AppRoute,
  fundDetailsRoute,
  href,
  sipDetailsRoute,
} from '@/lib/routes';
import { cn } from '@/lib/utils';
import { GROWTH_BENCHMARKS, INFLATION_RATE } from '@/lib/wealth/benchmarks';
import { fundDisplayName } from '@/lib/wealth/fund-display-name';
import {
  formatCompactSipAmount,
  projectInvestment,
  projectInvestmentGrowth,
} from '@/lib/wealth/sip-summary';
import { useUserStore } from '@/store/user/useUsersStore';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const FEATURED_PROJECTION_YEARS = 5;
const COMPARISON_YEARS = 15;
const DETAILS_PUSH_COOLDOWN_MS = 700;
/** Round month for the daily-SIP hint. Projections compound on 365/year, so this reads ~1% low by design. */
const DAYS_PER_MONTH = 30;

const RECURRING_COPY = {
  unavailableFund:
    "We couldn't load the fund this SIP was set up with, so it can't be edited here. Cancel it from the SIP details screen and start a fresh one.",
  fundSectionTitle: 'Saving in',
  fundTags: undefined,
  fundPickerSubtitle:
    'Your SIP amount, goal and projections follow whichever fund you pick.',
  duplicateTitle: 'Start another SIP?',
  duplicateSubtitle:
    'You already started a SIP today. Creating another one sets up a separate investment with its own AutoPay.',
  duplicateConfirm: 'Yes, create another SIP',
  duplicateFooter: 'Your existing SIP is unaffected either way.',
};

const ONE_TIME_COPY = {
  unavailableFund:
    "We couldn't load the fund this one-time investment was created with, so it can't be edited here.",
  fundSectionTitle: 'Investing in',
  fundTags: ['Withdraw anytime', 'No lock-in'],
  fundPickerSubtitle:
    'Your investment amount, goal and projections follow whichever fund you pick.',
  duplicateTitle: 'Invest again?',
  duplicateSubtitle:
    'You already started a one-time investment today. Creating another one places a separate investment order.',
  duplicateConfirm: 'Yes, invest again',
  duplicateFooter: 'Your existing investment is unaffected either way.',
};

export default function CreateInvestmentScreen() {
  return (
    <ErrorBoundary flow="sip_create" screen="create">
      <CreateInvestmentForm />
    </ErrorBoundary>
  );
}

function CreateInvestmentForm() {
  const [fundPickerOpen, setFundPickerOpen] = useState(false);
  const [comparisonYears, setComparisonYears] = useState(COMPARISON_YEARS);
  const {
    investmentOrderId,
    route: investmentRoute,
    setupJourney,
  } = useSipInvestmentOrderRoute();
  const investment = useCreateInvestmentOrder(investmentOrderId, setupJourney);
  const isOneTime = investment.investmentMode === 'lumpsum';
  const copy = isOneTime ? ONE_TIME_COPY : RECURRING_COPY;
  const amountSuffix = isOneTime
    ? undefined
    : investment.investmentMode === 'monthly'
      ? '/month'
      : '/day';
  const amountLabel = `₹${investment.amount.toLocaleString('en-IN')}${amountSuffix ?? ''}`;
  const amountNote =
    investment.investmentMode === 'daily'
      ? `Investing about ₹${(investment.amount * DAYS_PER_MONTH).toLocaleString('en-IN')} per month`
      : null;
  const userIncomeSlab = useUserStore((state) => state.user?.incomeSlab);
  const routeParams = useLocalSearchParams();

  const launchEntry = isLaunchEntryParam(
    routeParams[APP_ENTRY_PARAM] as string | string[] | undefined,
  );
  const editingBackHref = investmentOrderId.trim()
    ? sipDetailsRoute(investmentOrderId.trim())
    : null;
  const backHref = editingBackHref ?? href(AppRoute.Home);
  const leave = useCallback(() => {
    if (backHref) returnToScreen(backHref);
  }, [backHref]);
  useScreenBackHandler(backHref ? leave : launchEntry ? undefined : null);
  const onBack = backHref ? leave : undefined;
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
      router.push(investmentRoute(String(fundDetailsRoute(isin))));
    },
    [investmentRoute],
  );

  const returnRate = investment.annualReturn.rate;

  const returnsLabel = investment.selectedFundDetails?.summary.returns
    ? `${investment.selectedFundDetails.summary.returns} p.a.*`
    : `~${investment.annualReturn.percent.toFixed(0)}% p.a.*`;

  const projectionTotal = formatCompactSipAmount(
    projectInvestmentGrowth(
      investment.amount,
      investment.investmentMode,
      returnRate,
      FEATURED_PROJECTION_YEARS,
    ).futureValue,
  ).replace(/(Cr|Lac)$/, ' $1');
  const { comparisonBars, inflationValue } = useMemo(() => {
    const project = (annualReturn: number) =>
      projectInvestment({
        amount: investment.amount,
        mode: investment.investmentMode,
        years: comparisonYears,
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
  }, [
    comparisonYears,
    returnRate,
    investment.amount,
    investment.investmentMode,
  ]);

  if (investment.loading) {
    return <CreateInvestmentLoadingScreen onBack={onBack} />;
  }

  return (
    <>
      <Page keyboardAware={false} contentClassName="gap-6">
        <PageHeader
          faqPage={FAQPage.SIP_CREATE}
          leftContent={
            onBack ? (
              <IconButton variant="back" onPress={onBack} />
            ) : (
              <IconButtonSpacer />
            )
          }
          pageName="Select Amount"
        />

        {investment.resumeFundUnavailable ? (
          <FeedbackState
            description={copy.unavailableFund}
            title="Original scheme unavailable"
          />
        ) : null}

        <View className="gap-2">
          <Text
            accessibilityRole="header"
            className="mb-2 font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-heading"
          >
            Choose{' '}
            <Text className="text-text-highlighted-text">
              investment amount
            </Text>
          </Text>
          <TopSelection
            options={INVESTMENT_MODE_OPTIONS}
            value={investment.investmentMode}
            onValueChange={investment.setInvestmentMode}
          />
          <EnterAmountCard
            amount={investment.amount}
            amountNote={amountNote}
            amountSuffix={amountSuffix}
            error={investment.amountError}
            shakeSignal={investment.amountShakeSignal}
            max={investment.amountMax}
            min={investment.amountMin}
            onAmountChange={investment.setAmount}
            onPresetSelect={(preset) => {
              logEvent(
                ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_PRESET_SELECTED,
                {
                  amount: preset.value,
                  previous_amount: investment.amount,
                  investment_mode: investment.investmentMode,
                  is_popular: Boolean(preset.recommended),
                },
              );
            }}
            presets={investment.amountPresets}
            step={investment.amountStep}
          />
          <ComparisonChart
            className="mt-2"
            title="Compare with bank and FD"
            bars={comparisonBars}
            inflationValue={inflationValue}
            years={comparisonYears}
            onYearsChange={(years) => {
              if (years === comparisonYears) return;
              logEvent(
                ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_YEAR_SELECTED,
                {
                  years,
                  previous_years: comparisonYears,
                  amount: investment.amount,
                  investment_mode: investment.investmentMode,
                },
              );
              setComparisonYears(years);
            }}
            expanded={investment.amountExpanded}
            onExpandedChange={(expanded) => {
              if (expanded && !investment.amountExpanded) {
                logEvent(
                  ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_COMPARISON_OPENED,
                  {
                    years: comparisonYears,
                    amount: investment.amount,
                    investment_mode: investment.investmentMode,
                  },
                );
              }
              investment.setAmountExpanded(expanded);
            }}
            summary={
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-heading">
                <Numerals className="font-mulish-bold">{amountLabel}</Numerals>
                {' can become '}
                <Text className="text-text-highlighted-text">
                  {projectionTotal}
                </Text>
                {` in ${FEATURED_PROJECTION_YEARS} yrs`}
              </Text>
            }
          />
          <IncomeSuggestionCard
            mode={investment.investmentMode}
            minAmount={investment.amountMin}
            maxAmount={investment.amountMax}
            currentAmount={investment.amount}
            className="mt-2"
            daysPerMonth={DAYS_PER_MONTH}
            initialIncomeSlab={userIncomeSlab}
            onUseSuggestion={investment.setAmount}
          />

          {investment.investmentMode === 'monthly' &&
          investment.amountMin > 0 ? (
            <InvestDayRow
              allowedDates={investment.allowedSipDates}
              firstInstallmentDate={investment.firstInstallmentDate}
              selectedDay={investment.sipDay}
              onSelectDay={investment.setSipDay}
            />
          ) : null}
        </View>

        <View className="gap-2">
          <View className="flex-row items-center justify-between">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-heading">
              {copy.fundSectionTitle}
            </Text>
            {investment.refreshing ? (
              <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary">
                Refreshing…
              </Text>
            ) : investment.funds.length > 1 ? (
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
            ) : null}
          </View>

          {investment.fetchError ||
          investment.empty ||
          !investment.selectedFund ? (
            <FeedbackState
              actionLabel={investment.fetchError ? 'Retry' : 'Refresh'}
              description={
                investment.fetchError
                  ? investment.fetchErrorMessage
                  : 'No funds are available right now.'
              }
              loading={investment.refreshing}
              title={
                investment.fetchError
                  ? investment.fetchErrorTitle
                  : 'No funds yet'
              }
              onAction={investment.refetch}
            />
          ) : (
            <FundBasketCard
              allocation={investment.selectedFund.allocation}
              amount={investment.amount}
              fundName={investment.selectedFund.schemeName}
              alias={
                investment.selectedFund.alias ||
                investment.selectedFund.schemeName
              }
              manager={investment.selectedFundDetails?.manager}
              recommended={
                investment.selectedFund.fundId === investment.funds[0]?.fundId
              }
              returnsLabel={returnsLabel}
              tags={copy.fundTags}
              onPress={() =>
                openFundDetails(investment.selectedFund?.isin ?? '', true)
              }
            />
          )}
        </View>

        <Text className="h-fit w-full text-left text-mobile-secondary-text leading-[150%] text-text-tertiary">
          *T&amp;C apply
        </Text>
        <PageFooter className="border-t border-border-input bg-bg-card">
          <View className="w-full flex-row flex-wrap items-center justify-between gap-2">
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-heading">
              <Numerals>{amountLabel}</Numerals>
            </Text>
            {investment.investmentMode === 'daily' ? (
              <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
                {'about '}
                <Text className="font-mulish-semibold text-text-heading">
                  <Numerals>{`₹${(investment.amount * DAYS_PER_MONTH).toLocaleString('en-IN')}`}</Numerals>
                </Text>
                {'/month'}
              </Text>
            ) : null}
          </View>
          <Button
            className="m-0 min-h-[64px] rounded-[20px]"
            size="lg"
            status={
              investment.submitting
                ? 'loading'
                : investment.canSubmit
                  ? 'default'
                  : 'disabled'
            }
            widthStyle="fill"
            onPress={investment.submit}
          >
            {`Continue with ${amountLabel}`}
          </Button>
          {!isOneTime ? (
            <Text className="text-center font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              Pause or stop anytime
            </Text>
          ) : null}
          {investment.submitError ? (
            <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-semantic-error">
              <Numerals>{investment.submitError}</Numerals>
            </Text>
          ) : null}
        </PageFooter>
      </Page>

      <DrawerSheet
        subtitle={copy.fundPickerSubtitle}
        title="Explore funds"
        visible={fundPickerOpen}
        onClose={() => setFundPickerOpen(false)}
      >
        <View accessibilityRole="radiogroup" className="gap-2">
          {investment.fundOptions.map(({ fund, minimum, supported, facts }) => (
            <FundOptionCard
              key={fund.fundId}
              facts={facts}
              minimum={minimum}
              planType={fund.planType}
              selected={investment.selectedFundId === fund.fundId}
              subtitle={fund.fundName}
              supported={supported}
              title={fundDisplayName(fund, fund.schemeName)}
              onDetails={() => {
                setFundPickerOpen(false);
                openFundDetails(fund.isin, supported);
              }}
              onSelect={() => {
                investment.selectFund(fund.fundId);
                setFundPickerOpen(false);
              }}
            />
          ))}
        </View>
      </DrawerSheet>
      <DrawerSheet
        subtitle={copy.duplicateSubtitle}
        title={copy.duplicateTitle}
        visible={investment.duplicateWarningOpen}
        onClose={investment.dismissDuplicateWarning}
        footer={
          <View className="w-full gap-2">
            <Button
              size="lg"
              status={investment.submitting ? 'loading' : 'default'}
              widthStyle="fill"
              onPress={() => void investment.confirmDuplicate()}
            >
              {copy.duplicateConfirm}
            </Button>
            <Button
              size="lg"
              variant="secondary"
              widthStyle="fill"
              onPress={investment.dismissDuplicateWarning}
            >
              Cancel
            </Button>
          </View>
        }
      >
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          {copy.duplicateFooter}
        </Text>
      </DrawerSheet>
    </>
  );
}
