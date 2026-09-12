import PopularTag from '@/assets/images/popular.svg';
import {
  GoalsPicker,
  type GoalOption,
} from '@/components/app/wealth/sip/invest/create/goals-picker';
import { McqButton } from '@/components/app/wealth/sip/mcq-button';
import { AmountInput } from '@/components/ui-v2/amount-input';
import { Card, CardExtension } from '@/components/ui-v2/card';
import { InputErrorMessage } from '@/components/ui-v2/input/input-error-message';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { haptics, useShakeOnSignal } from '@/lib/feedback';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronUp, Minus, Plus } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

export interface AmountPreset {
  value: number;
  label: string;
  recommended?: boolean;
}

export interface ProjectionHorizon {
  label: string;
  value: string;
}

export interface EnterAmountCardProps {
  amount: number;
  onAmountChange: (amount: number) => void;
  amountSuffix?: string;
  amountNote?: string | null;
  step?: number;
  min?: number;
  max?: number;
  presets?: AmountPreset[];
  error?: string;
  shakeSignal?: number;
  investmentAmountLabel: string;
  projectionTotal: string;
  projectionYears: number;
  horizons: ProjectionHorizon[];
  goals?: GoalOption[];
  selectedGoalId?: string;
  onGoalSelect?: (id: string) => void;
  goalsTitle?: string;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  className?: string;
}

const MAX_AMOUNT_DIGITS = 9;

export function EnterAmountCard({
  amount,
  onAmountChange,
  amountSuffix,
  amountNote,
  step = 10,
  min = 1,
  max = Number.POSITIVE_INFINITY,
  presets = [],
  error,
  shakeSignal,
  investmentAmountLabel,
  projectionTotal,
  projectionYears,
  horizons,
  goals = [],
  selectedGoalId,
  onGoalSelect,
  goalsTitle = 'Saving for',
  expanded: expandedProp,
  onExpandedChange,
  className,
}: EnterAmountCardProps) {
  const themeColors = useThemeColors();
  const shakeStyle = useShakeOnSignal(shakeSignal);

  const [expandedInternal, setExpandedInternal] = useState(false);
  const expanded = expandedProp ?? expandedInternal;
  const setExpanded = onExpandedChange ?? setExpandedInternal;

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
    (value: number) => {
      if (value !== amount) haptics.selection();
      onAmountChange(value);
    },
    [amount, onAmountChange],
  );

  const atMin = amount <= Math.max(1, min);
  const atMax = amount >= max;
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
      <Card bg="card" contentClassName="px-4 py-4">
        <Animated.View className="w-full" style={shakeStyle}>
          <View className="items-center gap-6 px-2">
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
                <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
                  <Numerals className="font-mulish">{amountNote}</Numerals>
                </Text>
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
                'relative w-full flex-row gap-2 py-2',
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
                    onPress={() => selectPreset(preset.value)}
                  >
                    {preset.label}
                  </McqButton>
                </View>
              ))}
            </View>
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

        <CardExtension bgColor={themeColors.bg.elevated}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            className="w-full items-start justify-center p-3"
            onPress={() => setExpanded(!expanded)}
          >
            <View className="flex-row flex-wrap items-center justify-start">
              <Text
                className={cn(
                  'font-mulish-bold',
                  'text-mobile-body-text leading-[150%] text-text-highlighted-text',
                )}
              >
                <Numerals className="gap-0 font-mulish-bold">
                  {investmentAmountLabel}
                </Numerals>
              </Text>
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-highlighted-text">
                {` could grow to `}
              </Text>
              <Text
                className={cn(
                  'font-mulish-bold',
                  'text-mobile-body-text leading-[150%] text-text-highlighted-text',
                )}
              >
                {projectionTotal}
              </Text>
              <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-highlighted-text">
                {` in `}
              </Text>

              <View className="flex-row items-center justify-center gap-1">
                <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-text-link underline">
                  <Numerals className="font-mulish-bold">
                    {`${projectionYears} years`}
                  </Numerals>
                </Text>
                <NativeWindLucideIcon
                  className="text-text-link"
                  icon={expanded ? ChevronUp : ChevronDown}
                  size={16}
                />
              </View>
            </View>

            {expanded ? (
              <View className="mt-4 flex-row items-center justify-between">
                {horizons.map((horizon, index) => (
                  <View
                    key={horizon.label}
                    className="min-w-0 flex-1 flex-row items-center"
                  >
                    {index > 0 ? (
                      <View className="mx-1 h-10 w-px bg-text-secondary" />
                    ) : null}
                    <View className="min-w-0 flex-1 items-center gap-1">
                      <View className="rounded-pill bg-brand-accent px-2">
                        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-text-on-accent">
                          <Numerals>{horizon.label}</Numerals>
                        </Text>
                      </View>
                      <Text className="font-mulish-semibold text-mobile-body-text leading-[150%] text-text-secondary">
                        {horizon.value}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </Pressable>
        </CardExtension>
      </Card>
    </View>
  );
}
