import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { ComparisonChart } from '@/components/app/wealth/sip/invest/create/comparison-chart';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import {
  FD_BENCHMARK,
  INFLATION_RATE,
  SAVINGS_BENCHMARK,
} from '@/lib/wealth/benchmarks';
import {
  estimateFor,
  PROJECTION_SLIDER_RANGE,
  type ProjectionPlan,
} from '@/lib/wealth/projection';
import { formatCompactSipAmount } from '@/lib/wealth/sip-summary';
import type { PortfolioProjection } from '@/lib/wealth/total-value-model';
import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export function ProjectionCalculator({
  projection,
}: {
  projection: PortfolioProjection;
}) {
  const [years, setYears] = useState(5);
  const [expanded, setExpanded] = useState(false);
  // ₹151/day is the most-picked daily preset in the SIP creation flow.
  const plan: ProjectionPlan =
    projection.plan &&
    Number.isFinite(projection.plan.amount) &&
    projection.plan.amount > 0
      ? projection.plan
      : { cadence: 'daily', amount: 151, fixedMonthly: 0 };
  const [instalment, setInstalment] = useState(plan?.amount ?? 0);
  const sourceKey = `${plan.cadence}:${plan.amount}`;
  const [seededFrom, setSeededFrom] = useState(sourceKey);
  if (sourceKey !== seededFrom) {
    setSeededFrom(sourceKey);
    setInstalment(plan.amount);
  }
  const estimate = estimateFor({ ...projection, plan }, years, instalment);
  const range = plan ? PROJECTION_SLIDER_RANGE[plan.cadence] : null;
  const unit = plan?.cadence === 'daily' ? 'day' : 'month';
  // Compare identical holdings and contributions at each illustrative rate.
  const valueAt = (rate: number) => {
    const monthlyRate = rate / 12;
    return (
      projection.currentValue * (1 + rate) ** years +
      estimate.monthly *
        (monthlyRate === 0
          ? years * 12
          : (((1 + monthlyRate) ** (years * 12) - 1) / monthlyRate) *
            (1 + monthlyRate))
    );
  };
  const controls =
    plan && range ? (
      <View className="w-full flex-row items-center gap-3">
        {(['decrease', 'amount', 'increase'] as const).map((control) => {
          if (control === 'amount')
            return (
              <View
                key={control}
                className="min-h-12 min-w-0 flex-1 flex-row items-center justify-center gap-1 rounded-xl bg-bg-page px-2 py-3"
              >
                <Text className="font-mulish-bold text-[16px] leading-[22px] text-text-primary">
                  <Numerals className="font-mulish-bold text-[16px] leading-[22px]">{`₹ ${instalment.toLocaleString('en-IN')}`}</Numerals>
                </Text>
                <Text className="font-mulish text-mobile-secondary-text text-text-secondary">{`/${unit}`}</Text>
              </View>
            );
          const decrease = control === 'decrease';
          const minimum = Math.min(range[0], plan.amount);
          const maximum = Math.max(range[1], plan.amount);
          const disabled = decrease
            ? instalment <= minimum
            : instalment >= maximum;
          return (
            <Pressable
              key={control}
              accessibilityRole="button"
              accessibilityLabel={`${decrease ? 'Decrease' : 'Increase'} ${unit === 'day' ? 'daily' : 'monthly'} amount`}
              accessibilityState={{ disabled }}
              disabled={disabled}
              className={`size-12 items-center justify-center rounded-xl border border-border-input ${disabled ? 'opacity-40' : 'active:opacity-70'}`}
              onPress={() => {
                const next = Math.min(
                  maximum,
                  Math.max(
                    minimum,
                    instalment + (decrease ? -range[2] : range[2]),
                  ),
                );
                if (next !== instalment)
                  logEvent(
                    ANALYTICS_EVENT_NAMES.HOME_GROWTH_COMPARISON_AMOUNT_CHANGED,
                    {
                      amount: next,
                      previous_amount: instalment,
                      direction: control,
                      frequency: plan.cadence,
                      years,
                    },
                  );
                setInstalment(next);
              }}
            >
              <NativeWindLucideIcon
                icon={decrease ? Minus : Plus}
                size={22}
                className="text-text-highlighted-text"
              />
            </Pressable>
          );
        })}
      </View>
    ) : null;
  return (
    <ComparisonChart
      embedded
      title=""
      summary={
        <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
          <Numerals className="font-mulish-bold">
            {plan
              ? `₹${instalment.toLocaleString('en-IN')}/${unit} can become `
              : 'Your portfolio can become '}
          </Numerals>
          <Text className="font-mulish-bold text-text-highlighted-text">
            <Numerals className="font-mulish-bold text-text-highlighted-text">
              {formatCompactSipAmount(estimate.total)}
            </Numerals>
          </Text>
          {` in ${years} ${years === 1 ? 'yr' : 'yrs'}`}
        </Text>
      }
      expanded={expanded}
      onExpandedChange={(next) => {
        if (next)
          logEvent(ANALYTICS_EVENT_NAMES.HOME_GROWTH_COMPARISON_OPENED, {
            years,
            amount: instalment,
            frequency: plan.cadence,
          });
        setExpanded(next);
      }}
      controls={controls}
      showFundLegend={false}
      bars={[
        {
          value: valueAt(SAVINGS_BENCHMARK.rate),
          investedAmount: estimate.put,
          labelLines: SAVINGS_BENCHMARK.labelLines,
        },
        {
          value: valueAt(FD_BENCHMARK.rate),
          investedAmount: estimate.put,
          labelLines: FD_BENCHMARK.labelLines,
        },
        {
          value: estimate.total,
          investedAmount: estimate.put,
          labelLines: ['This fund', 'on BlinkMoney'],
          highlighted: true,
        },
      ]}
      inflationValue={valueAt(INFLATION_RATE)}
      years={years}
      yearOptions={[1, 5, 15, 30]}
      onYearsChange={(next) => {
        if (next !== years)
          logEvent(ANALYTICS_EVENT_NAMES.HOME_GROWTH_COMPARISON_YEAR_SELECTED, {
            years: next,
            previous_years: years,
            amount: instalment,
            frequency: plan.cadence,
          });
        setYears(next);
      }}
      projectionDetails={
        <View className="gap-1">
          <Text className="font-mulish text-mobile-tertiary-text text-text-secondary">
            At 12% a year. A guide, not a promise.
          </Text>
          <Text className="font-mulish text-mobile-tertiary-text text-text-secondary">
            Savings 2% · FD 7% · Inflation 6% assumed.
          </Text>
          {plan && plan.fixedMonthly > 0 ? (
            <Text className="font-mulish text-mobile-tertiary-text text-text-secondary">
              <Numerals className="font-mulish-bold">{`Includes ₹${plan.fixedMonthly.toLocaleString('en-IN')}/month from your other SIPs.`}</Numerals>
            </Text>
          ) : null}
        </View>
      }
    />
  );
}
