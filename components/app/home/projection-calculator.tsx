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

const DEFAULT_PROJECTION_PLAN: ProjectionPlan = {
  cadence: 'daily',
  amount: 151,
  fixedMonthly: 0,
};

export function ProjectionCalculator({
  projection,
}: {
  projection: PortfolioProjection;
}) {
  const [years, setYears] = useState(5);
  const [expanded, setExpanded] = useState(false);
  const plan: ProjectionPlan =
    projection.plan &&
    Number.isFinite(projection.plan.amount) &&
    projection.plan.amount > 0
      ? projection.plan
      : DEFAULT_PROJECTION_PLAN;
  const [instalment, setInstalment] = useState(plan.amount);
  const planKey = `${plan.cadence}:${plan.amount}`;
  const [seededPlanKey, setSeededPlanKey] = useState(planKey);
  if (planKey !== seededPlanKey) {
    setSeededPlanKey(planKey);
    setInstalment(plan.amount);
  }
  const estimate = estimateFor({ ...projection, plan }, years, instalment);
  const range = PROJECTION_SLIDER_RANGE[plan.cadence];
  const unit = plan.cadence === 'daily' ? 'day' : 'month';
  const minimumInstalment = Math.min(range[0], plan.amount);
  const maximumInstalment = Math.max(range[1], plan.amount);
  const projectValueAtRate = (rate: number) => {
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
  const changeInstalment = (direction: 'decrease' | 'increase') => {
    const step = direction === 'decrease' ? -range[2] : range[2];
    const nextInstalment = Math.min(
      maximumInstalment,
      Math.max(minimumInstalment, instalment + step),
    );
    if (nextInstalment === instalment) return;
    logEvent(ANALYTICS_EVENT_NAMES.HOME_GROWTH_COMPARISON_AMOUNT_CHANGED, {
      amount: nextInstalment,
      previous_amount: instalment,
      direction,
      frequency: plan.cadence,
      years,
    });
    setInstalment(nextInstalment);
  };

  const renderAmountButton = (direction: 'decrease' | 'increase') => {
    const isDecrease = direction === 'decrease';
    const isDisabled = isDecrease
      ? instalment <= minimumInstalment
      : instalment >= maximumInstalment;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${isDecrease ? 'Decrease' : 'Increase'} ${plan.cadence} amount`}
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        className={`size-12 items-center justify-center rounded-xl border border-border-input ${isDisabled ? 'opacity-40' : 'active:opacity-70'}`}
        onPress={() => changeInstalment(direction)}
      >
        <NativeWindLucideIcon
          icon={isDecrease ? Minus : Plus}
          size={22}
          className="text-text-highlighted-text"
        />
      </Pressable>
    );
  };

  const controls = (
    <View className="w-full flex-row items-center gap-3">
      {renderAmountButton('decrease')}
      <View className="min-h-12 min-w-0 flex-1 flex-row items-center justify-center gap-1 rounded-xl bg-bg-page px-2 py-3">
        <Text className="font-mulish-bold text-[16px] leading-[22px] text-text-primary">
          <Numerals className="font-mulish-bold text-[16px] leading-[22px]">{`₹ ${instalment.toLocaleString('en-IN')}`}</Numerals>
        </Text>
        <Text className="font-mulish text-mobile-secondary-text text-text-secondary">{`/${unit}`}</Text>
      </View>
      {renderAmountButton('increase')}
    </View>
  );
  return (
    <ComparisonChart
      embedded
      title=""
      summary={
        <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
          <Numerals className="font-mulish-bold">
            {`₹${instalment.toLocaleString('en-IN')}/${unit} can become `}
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
          value: projectValueAtRate(SAVINGS_BENCHMARK.rate),
          investedAmount: estimate.put,
          labelLines: SAVINGS_BENCHMARK.labelLines,
        },
        {
          value: projectValueAtRate(FD_BENCHMARK.rate),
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
      inflationValue={projectValueAtRate(INFLATION_RATE)}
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
          {plan.fixedMonthly > 0 ? (
            <Text className="font-mulish text-mobile-tertiary-text text-text-secondary">
              <Numerals className="font-mulish-bold">{`Includes ₹${plan.fixedMonthly.toLocaleString('en-IN')}/month from your other SIPs.`}</Numerals>
            </Text>
          ) : null}
        </View>
      }
    />
  );
}
