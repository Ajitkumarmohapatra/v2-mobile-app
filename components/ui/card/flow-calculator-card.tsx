import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Slider, type SliderVariant } from '@/components/ui/input/slider';

export type FlowCalculatorVariant = SliderVariant;

const headerBgClasses: Record<FlowCalculatorVariant, string> = {
  save: 'bg-flow-save-tint',
  borrow: 'bg-flow-borrow-tint',
};

const iconBgClasses: Record<FlowCalculatorVariant, string> = {
  save: 'bg-flow-save-teal',
  borrow: 'bg-flow-borrow-slate',
};

const projectionColorClasses: Record<FlowCalculatorVariant, string> = {
  save: 'text-flow-save-teal',
  borrow: 'text-flow-borrow-slate',
};

const defaultHeaders: Record<FlowCalculatorVariant, string> = {
  save: 'See what your daily savings could grow to',
  borrow: 'See how much you could borrow',
};

export interface FlowCalculatorCardProps {
  variant?: FlowCalculatorVariant;
  headerTitle?: string;
  projectionAmount: string;
  projectionSuffix?: string;
  description: string;
  disclaimer: string;
  sliderValue: number;
  onSliderValueChange: (value: number) => void;
  sliderMin: number;
  sliderMax: number;
  sliderStep?: number;
  sliderMinLabel: string;
  sliderMaxLabel: string;
  defaultExpanded?: boolean;
  className?: string;
}

/** BM Design basket / projection card — collapsible header, stats, slider, disclaimer. */
export function FlowCalculatorCard({
  variant = 'save',
  headerTitle,
  projectionAmount,
  projectionSuffix,
  description,
  disclaimer,
  sliderValue,
  onSliderValueChange,
  sliderMin,
  sliderMax,
  sliderStep = 1,
  sliderMinLabel,
  sliderMaxLabel,
  defaultExpanded = true,
  className,
}: FlowCalculatorCardProps) {
  const colors = useThemeColors();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const title = headerTitle ?? defaultHeaders[variant];
  const headerIcon =
    variant === 'save' ? 'calculator-outline' : 'wallet-outline';

  return (
    <View
      className={cn('w-full overflow-hidden rounded-small-card', className)}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        className={cn(
          'flex-row items-center gap-space-8 px-space-12 py-space-16',
          headerBgClasses[variant],
        )}
        onPress={() => setExpanded((open) => !open)}
      >
        <View
          className={cn(
            'size-6 items-center justify-center rounded-md',
            iconBgClasses[variant],
          )}
        >
          <Ionicons color={colors.neutrals.white} name={headerIcon} size={14} />
        </View>
        <Text
          className={cn(
            'min-w-0 flex-1',
            textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            }),
          )}
        >
          {title}
        </Text>
        <Ionicons
          color={colors.text.secondary}
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
        />
      </Pressable>

      {expanded ? (
        <View className="gap-space-16 bg-bg-card p-space-16">
          <View className="gap-1">
            <View className="flex-row items-end gap-space-8">
              <Text
                className={textStyleClassName(mobileTextStyles.h1Numbers, {
                  colorClass: projectionColorClasses[variant],
                })}
              >
                {projectionAmount}
              </Text>
              {projectionSuffix ? (
                <Text
                  className={cn(
                    'pb-1',
                    textStyleClassName(mobileTextStyles.eyebrow, {
                      colorClass: 'text-text-secondary',
                    }),
                  )}
                >
                  {projectionSuffix}
                </Text>
              ) : null}
            </View>
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {description}
            </Text>
          </View>

          <Slider
            max={sliderMax}
            maxLabel={sliderMaxLabel}
            min={sliderMin}
            minLabel={sliderMinLabel}
            step={sliderStep}
            value={sliderValue}
            variant={variant}
            onValueChange={onSliderValueChange}
          />

          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-text-secondary',
            })}
          >
            {disclaimer}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
