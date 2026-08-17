import type { IntentFlow } from '@/components/app/signup/intent/intent-card';
import { SliderInput } from '@/components/ui-v2/input/slider-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import {
  BORROW_DEFAULT_PORTFOLIO,
  BORROW_FOOTNOTE,
  BORROW_MAX_PORTFOLIO,
  BORROW_MIN_PORTFOLIO,
  BORROW_PORTFOLIO_STEP,
  estimateIntentBorrow,
  estimateIntentGrowth,
  GROW_DAILY_STEP,
  GROW_DEFAULT_DAILY,
  GROW_FOOTNOTE,
  GROW_MAX_DAILY,
  GROW_MIN_DAILY,
  INTENT_CALCULATOR_LABEL,
} from '@/lib/signup/intent-calculator';
import { cn } from '@/lib/utils';
import { formatRupees } from '@/lib/utils/currency';
import { formatCompactSipAmount } from '@/lib/wealth/sip-summary';
import { Calculator, ChevronDown, ChevronUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export interface IntentCalculatorProps {
  flow: IntentFlow;
  /** Mirrors the card's selected state so the outline reads as one surface. */
  selected?: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  className?: string;
}

const GROW_RANGE = {
  min: GROW_MIN_DAILY,
  max: GROW_MAX_DAILY,
  step: GROW_DAILY_STEP,
  minLabel: `₹${GROW_MIN_DAILY}/day`,
  maxLabel: `₹${GROW_MAX_DAILY}/day`,
  // Exact rupees while dragging: the estimate above is built on this number.
  formatValue: formatRupees,
};

const BORROW_RANGE = {
  min: BORROW_MIN_PORTFOLIO,
  max: BORROW_MAX_PORTFOLIO,
  step: BORROW_PORTFOLIO_STEP,
  minLabel: '₹10K',
  maxLabel: '₹50L',
  // Lakhs and crores, matching the end labels rather than 7 digits of rupees.
  formatValue: formatCompactSipAmount,
};

/**
 * App component — the calculator that drops out from under a signup intent
 * card. Frontend only: nothing here is quoted, saved, or sent anywhere, and
 * tapping it must not change which intent is selected.
 */
export function IntentCalculator({
  flow,
  selected = false,
  expanded: expandedProp,
  onExpandedChange,
  className,
}: IntentCalculatorProps) {
  const [expandedInternal, setExpandedInternal] = useState(false);
  const expanded = expandedProp ?? expandedInternal;
  const setExpanded = onExpandedChange ?? setExpandedInternal;

  const [dailyAmount, setDailyAmount] = useState(GROW_DEFAULT_DAILY);
  const [portfolio, setPortfolio] = useState(BORROW_DEFAULT_PORTFOLIO);

  const isGrow = flow === 'save';
  const range = isGrow ? GROW_RANGE : BORROW_RANGE;
  const sliderValue = isGrow ? dailyAmount : portfolio;
  const setSliderValue = isGrow ? setDailyAmount : setPortfolio;

  const estimate = useMemo(
    () =>
      isGrow
        ? estimateIntentGrowth(dailyAmount)
        : estimateIntentBorrow(portfolio),
    [dailyAmount, isGrow, portfolio],
  );

  const toggle = () => {
    setExpanded(!expanded);
  };

  return (
    <View
      className={cn(
        'w-full overflow-hidden rounded-b-large-card bg-bg-surface-alt',
        className,
      )}
    >
      <Pressable
        accessibilityLabel={INTENT_CALCULATOR_LABEL[flow]}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        className="flex-row items-center justify-between gap-2 p-4 py-6 pt-10"
        onPress={toggle}
      >
        <View className="flex-row items-center justify-center gap-2">
          <View className="h-6 w-6 items-center justify-center rounded bg-bg-elevated">
            <NativeWindLucideIcon
              className="text-text-link"
              icon={Calculator}
              size={16}
            />
          </View>
          <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-link underline underline-offset-2">
            {INTENT_CALCULATOR_LABEL[flow]}
          </Text>
        </View>
        <NativeWindLucideIcon
          className="text-text-link"
          icon={expanded ? ChevronUp : ChevronDown}
          size={16}
        />
      </Pressable>

      {expanded ? (
        <View className="gap-4 px-4 pb-4">
          <View className="gap-2">
            <Text>
              <Text className="font-mulish-bold text-mobile-heading-2 leading-[130%] text-text-highlighted-text">
                <Numerals className="font-mulish-bold">
                  {estimate.headline}
                </Numerals>
              </Text>
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                {`  ${estimate.headlineSuffix}`}
              </Text>
            </Text>
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
              <Numerals>{estimate.caption}</Numerals>
            </Text>
          </View>

          <SliderInput
            accessibilityLabel={
              isGrow ? 'Daily investment amount' : 'Mutual fund portfolio value'
            }
            formatValue={range.formatValue}
            max={range.max}
            maxLabel={range.maxLabel}
            min={range.min}
            minLabel={range.minLabel}
            showThumbBubble
            showValue={false}
            step={range.step}
            value={sliderValue}
            onValueChange={setSliderValue}
          />

          <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-tertiary">
            <Numerals>{isGrow ? GROW_FOOTNOTE : BORROW_FOOTNOTE}</Numerals>
          </Text>
        </View>
      ) : null}
    </View>
  );
}
