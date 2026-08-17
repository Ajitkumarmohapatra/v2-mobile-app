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
  INTENT_SLIDER_HINT,
  INTENT_SLIDER_LABEL,
} from '@/lib/signup/intent-calculator';
import { cn } from '@/lib/utils';
import { formatRupees } from '@/lib/utils/currency';
import { formatCompactSipAmount } from '@/lib/wealth/sip-summary';
import { Calculator, ChevronDown, ChevronUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export interface IntentCalculatorProps {
  flow: IntentFlow;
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
  formatValue: formatRupees,
};

const BORROW_RANGE = {
  min: BORROW_MIN_PORTFOLIO,
  max: BORROW_MAX_PORTFOLIO,
  step: BORROW_PORTFOLIO_STEP,
  minLabel: '₹10K',
  maxLabel: '₹50L',
  formatValue: formatCompactSipAmount,
};

/**
 * App component — the calculator that drops out from under a signup intent
 * card. Frontend only: nothing here is quoted, saved, or sent anywhere, and
 * tapping it must not change which intent is selected.
 */
export function IntentCalculator({
  flow,
  expanded: expandedProp,
  onExpandedChange,
  className,
}: IntentCalculatorProps) {
  const [expandedInternal, setExpandedInternal] = useState(false);

  const isControlled = expandedProp !== undefined;
  const expanded = isControlled ? expandedProp : expandedInternal;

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
    const next = !expanded;
    if (!isControlled) setExpandedInternal(next);
    onExpandedChange?.(next);
  };

  return (
    <View
      className={cn(
        // Reads as the drawer under the card rather than a second card: the
        // near-white surface it used to wear was indistinguishable from the
        // white `IntentCard` sitting on top of it.
        'w-full overflow-hidden rounded-b-large-card bg-bg-elevated',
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
          <View className="h-6 w-6 items-center justify-center rounded-input bg-brand-accent">
            <NativeWindLucideIcon
              className="text-text-on-accent"
              icon={Calculator}
              size={16}
            />
          </View>
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary">
            {INTENT_CALCULATOR_LABEL[flow]}
          </Text>
        </View>
        <NativeWindLucideIcon
          className="text-text-primary"
          icon={expanded ? ChevronUp : ChevronDown}
          size={16}
        />
      </Pressable>

      {expanded ? (
        <View className="gap-6 px-4 pb-6">
          <View className="gap-2">
            <Text>
              <Text className="font-mulish-bold text-mobile-h1-nos-only leading-[120%] text-text-highlighted-text">
                <Numerals className="font-mulish-bold">
                  {estimate.headline}
                </Numerals>
              </Text>
              <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                {`  ${estimate.headlineSuffix}`}
              </Text>
            </Text>
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
              <Numerals>{estimate.caption.prefix}</Numerals>
              <Text className="font-mulish-bold text-text-highlighted-text">
                <Numerals className="font-mulish-bold">
                  {estimate.caption.highlight}
                </Numerals>
              </Text>
              <Numerals>{estimate.caption.suffix}</Numerals>
            </Text>
          </View>

          <SliderInput
            accessibilityHint={INTENT_SLIDER_HINT[flow]}
            accessibilityLabel={INTENT_SLIDER_LABEL[flow]}
            bubbleVisibility="always"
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
