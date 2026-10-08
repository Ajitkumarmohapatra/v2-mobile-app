import PopularTag from '@/assets/images/popular.svg';
import {
  GoalsPicker,
  type GoalOption,
} from '@/components/app/wealth/sip/invest/create/goals-picker';
import { McqButton } from '@/components/app/wealth/sip/mcq-button';
import { AmountInput } from '@/components/ui-v2/amount-input';
import { Card } from '@/components/ui-v2/card';
import { InputErrorMessage } from '@/components/ui-v2/input/input-error-message';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { haptics, useShakeOnSignal } from '@/lib/feedback';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Minus, Plus } from 'lucide-react-native';
import { useCallback, useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

export interface AmountPreset {
  value: number;
  label: string;
  recommended?: boolean;
  /** "N people investing" count shown when this card is the active one. */
  socialCount?: number | null;
}

export interface ProjectionHorizon {
  label: string;
  value: string;
}

export interface EnterAmountCardProps {
  amount: number;
  onAmountChange: (amount: number) => void;
  onPresetSelect?: (preset: AmountPreset) => void;
  amountSuffix?: string;
  amountNote?: string | null;
  step?: number;
  min?: number;
  max?: number;
  presets?: AmountPreset[];
  error?: string;
  shakeSignal?: number;
  goals?: GoalOption[];
  selectedGoalId?: string;
  onGoalSelect?: (id: string) => void;
  goalsTitle?: string;
  className?: string;
}

const MAX_AMOUNT_DIGITS = 9;
const PULSE_DURATION_MS = 1400;

/** "Live" green dot with a soft pulsing ring. */
function PulseDot() {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, {
        duration: PULSE_DURATION_MS,
        easing: Easing.out(Easing.ease),
      }),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [progress]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - progress.value),
    transform: [{ scale: 1 + progress.value * 1.8 }],
  }));

  return (
    <View className="size-2.5 items-center justify-center">
      <Animated.View
        className="absolute size-2.5 rounded-full bg-text-highlighted-text"
        style={ringStyle}
      />
      <View className="size-2.5 rounded-full bg-text-highlighted-text" />
    </View>
  );
}

export function EnterAmountCard({
  amount,
  onAmountChange,
  onPresetSelect,
  amountSuffix,
  amountNote,
  step = 10,
  min = 1,
  max = Number.POSITIVE_INFINITY,
  presets = [],
  error,
  shakeSignal,
  goals = [],
  selectedGoalId,
  onGoalSelect,
  goalsTitle = 'Saving for',
  className,
}: EnterAmountCardProps) {
  const themeColors = useThemeColors();
  const shakeStyle = useShakeOnSignal(shakeSignal);

  const stepBy = useCallback(
    (delta: number) => {
      const floor = Math.max(1, min);
      const next = Math.min(Math.max(floor, amount + delta), max);
      if (next !== amount) haptics.selection();
      onAmountChange(next);
    },
    [amount, max, min, onAmountChange],
  );

  const selectPreset = useCallback(
    (preset: AmountPreset) => {
      if (preset.value !== amount) haptics.selection();
      onPresetSelect?.(preset);
      onAmountChange(preset.value);
    },
    [amount, onAmountChange, onPresetSelect],
  );

  const atMin = amount <= Math.max(1, min);
  const atMax = amount >= max;

  // Social proof follows the selected card; a custom amount falls back to the
  // most-picked card so the row never disappears mid-typing.
  const socialPreset =
    presets.find((preset) => preset.value === amount) ??
    presets.find((preset) => preset.recommended);
  const socialCount = socialPreset?.socialCount ?? null;
  return (
    <View
      className={cn('w-full', className)}
      style={{
        shadowColor: themeColors.border.strong,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
        elevation: 4,
      }}
    >
      <Card bg="card" contentClassName="items-stretch px-4 py-4">
        <Animated.View
          className="w-full"
          style={[{ width: '100%', alignSelf: 'stretch' }, shakeStyle]}
        >
          <View
            className="w-full items-center px-2"
            style={{ width: '100%', alignSelf: 'stretch' }}
          >
            <View className="w-full items-center gap-2">
              <View className="w-full flex-row items-center justify-between">
                <Pressable
                  accessibilityLabel="Decrease amount"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: atMin }}
                  className={cn(
                    'size-10 items-center justify-center rounded-pill bg-bg-icon-bg',
                    atMin && 'opacity-40',
                  )}
                  disabled={atMin}
                  onPress={() => stepBy(-step)}
                >
                  <NativeWindLucideIcon
                    className="text-text-secondary"
                    icon={Minus}
                    size={24}
                  />
                </Pressable>

                <AmountInput
                  fontSize={40}
                  minFontSize={16}
                  accessibilityLabel="Investment amount"
                  className="mx-2"
                  maxDigits={MAX_AMOUNT_DIGITS}
                  suffix={amountSuffix}
                  textClassName="text-text-highlighted-text"
                  value={amount}
                  onValueChange={onAmountChange}
                />

                <Pressable
                  accessibilityLabel="Increase amount"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: atMax }}
                  className={cn(
                    'size-10 items-center justify-center rounded-pill bg-bg-icon-bg',
                    atMax && 'opacity-40',
                  )}
                  disabled={atMax}
                  onPress={() => stepBy(step)}
                >
                  <NativeWindLucideIcon
                    className="text-text-secondary"
                    icon={Plus}
                    size={24}
                  />
                </Pressable>
              </View>
              {amountNote ? (
                <View className="mt-2 w-full items-center rounded-2xl bg-bg-icon-bg px-4 py-4">
                  <Text
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                    numberOfLines={1}
                    className="text-center font-mulish-bold text-mobile-body-text leading-[150%] text-text-heading"
                  >
                    <Numerals className="font-mulish-bold">
                      {amountNote}
                    </Numerals>
                  </Text>
                </View>
              ) : null}
              {error ? (
                <View className="w-full items-center justify-center">
                  <InputErrorMessage className="text-center">
                    {error}
                  </InputErrorMessage>
                </View>
              ) : null}
            </View>
            <View
              className={cn(
                'relative mt-6 w-full flex-row gap-2 py-2',
                presets.length === 0 && 'hidden',
              )}
            >
              {presets.map((preset) => (
                <View key={preset.value} className="relative min-w-0 flex-1">
                  {preset.recommended ? (
                    <View
                      className="absolute -top-1 left-0 right-0 z-10 items-center"
                      pointerEvents="none"
                    >
                      <PopularTag height={16} width={60} />
                    </View>
                  ) : null}
                  <McqButton
                    className="w-full"
                    selected={amount === preset.value}
                    size="compact"
                    variant="outline"
                    onPress={() => selectPreset(preset)}
                  >
                    {preset.label}
                  </McqButton>
                </View>
              ))}
            </View>
            {socialPreset && socialCount ? (
              <View className="mt-2 w-full flex-row items-center gap-3 border-t border-dashed border-border-subtle pt-3">
                <View className="min-w-0 flex-1 flex-row items-center gap-2">
                  <PulseDot />
                  <Text className="min-w-0 flex-1 font-mulish text-mobile-body-text leading-[150%] text-text-primary">
                    <Text className="font-mulish-bold text-text-highlighted-text">
                      {socialCount.toLocaleString('en-IN')}
                    </Text>
                    {' people are investing '}
                    <Text className="font-mulish-bold text-text-highlighted-text">
                      {socialPreset.value.toLocaleString('en-IN')}
                    </Text>
                    {amountSuffix ? amountSuffix.replace('/', ' / ') : ''}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </Animated.View>

        {goals.length > 0 ? (
          <View className="mt-4 w-full gap-2" collapsable={false}>
            <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-heading">
              {goalsTitle}
            </Text>
            <GoalsPicker
              goals={goals}
              selectedId={selectedGoalId}
              showAddGoal={false}
              onSelect={onGoalSelect}
            />
          </View>
        ) : null}
      </Card>
    </View>
  );
}
