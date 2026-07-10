import { Card } from '@/components/ui/card/card';
import { McqButton } from '@/components/ui/selection/mcq-button';
import { TagPopular } from '@/components/ui/tag/tag-popular';
import { InlineTextLink } from '@/components/ui/text/text-link';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export interface AmountPreset {
  value: number;
  label: string;
  popular?: boolean;
}

export interface ProjectionHorizon {
  label: string;
  value: string;
}

export interface EnterAmountCardProps {
  amount: number;
  onAmountChange: (amount: number) => void;
  presets?: AmountPreset[];
  dailyAmountLabel?: string;
  projectionTotal?: string;
  projectionYears?: number;
  horizons?: ProjectionHorizon[];
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  className?: string;
}

const defaultPresets: AmountPreset[] = [
  { value: 51, label: '₹51' },
  { value: 151, label: '₹151', popular: true },
  { value: 250, label: '₹250' },
];

const defaultHorizons: ProjectionHorizon[] = [
  { label: '1 Year', value: '₹59K' },
  { label: '5 Year', value: '₹4.1L' },
  { label: '10 Year', value: '₹12.6L' },
  { label: '30 Year', value: '₹3.2Cr' },
];

function formatAmount(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`;
}

/** App component — SIP enter amount (`5126:29916`), built on library `Card`. */
export function EnterAmountCard({
  amount,
  onAmountChange,
  presets = defaultPresets,
  dailyAmountLabel,
  projectionTotal = '₹3.2 Cr',
  projectionYears = 5,
  horizons = defaultHorizons,
  expanded: expandedProp,
  onExpandedChange,
  className,
}: EnterAmountCardProps) {
  const colors = useThemeColors();
  const [expandedInternal, setExpandedInternal] = useState(false);
  const expanded = expandedProp ?? expandedInternal;
  const setExpanded = onExpandedChange ?? setExpandedInternal;

  const displayLabel = dailyAmountLabel ?? `${formatAmount(amount)} /day`;

  const selectedPresetValue = useMemo(() => {
    const match = presets.find((preset) => preset.value === amount);
    return match?.value;
  }, [amount, presets]);

  return (
    <View
      className={cn('relative w-full max-w-[358px]', className)}
      style={{
        height: expanded ? 247 : 198,
        shadowColor: '#808080',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
        elevation: 4,
      }}
    >
      <Card
        border
        className="absolute left-0 right-0 top-0 border-border-input py-space-16"
        padding="none"
      >
        <View className="items-center gap-space-24 px-space-8">
          <View className="flex-row items-center gap-[47px]">
            <Pressable
              accessibilityLabel="Decrease amount"
              accessibilityRole="button"
              className="size-10 items-center justify-center rounded-pill bg-bg-icon-bg"
              onPress={() => onAmountChange(Math.max(1, amount - 1))}
            >
              <Ionicons color={colors.text.primary} name="remove" size={24} />
            </Pressable>

            <Text
              className={cn(
                'border-b-2 border-text-primary',
                textStyleClassName(mobileTextStyles.h1Numbers, {
                  colorClass: 'text-text-heading',
                }),
              )}
              style={{ fontSize: 40, lineHeight: 48 }}
            >
              {formatAmount(amount)}
            </Text>

            <Pressable
              accessibilityLabel="Increase amount"
              accessibilityRole="button"
              className="size-10 items-center justify-center rounded-pill bg-bg-icon-bg"
              onPress={() => onAmountChange(amount + 1)}
            >
              <Ionicons color={colors.text.primary} name="add" size={24} />
            </Pressable>
          </View>

          <View className="relative w-full flex-row gap-space-8 py-space-8">
            {presets.map((preset) => (
              <View key={preset.value} className="relative min-w-0 flex-1">
                {preset.popular ? (
                  <View className="absolute -top-2 left-0 right-0 z-10 items-center">
                    <TagPopular variant="compact" />
                  </View>
                ) : null}
                <McqButton
                  selected={selectedPresetValue === preset.value}
                  size="compact"
                  onPress={() => onAmountChange(preset.value)}
                >
                  {preset.label}
                </McqButton>
              </View>
            ))}
          </View>
        </View>
      </Card>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        className={cn(
          'absolute bottom-0 left-0 right-0 overflow-hidden rounded-bl-[20px] rounded-br-[20px] border bg-brand-accent',
          expanded
            ? 'h-[110px] border-neutrals-white'
            : 'h-[58px] border-brand-accent',
        )}
        onPress={() => setExpanded(!expanded)}
      >
        <View
          className={cn(
            'items-center px-space-12',
            expanded
              ? 'absolute left-0 right-0 top-[26px]'
              : 'absolute left-3 top-6',
          )}
        >
          <Text className="text-center">
            <Text
              className={cn(
                'font-mulish-bold',
                textStyleClassName(mobileTextStyles.h3, {
                  colorClass: 'text-text-highlighted-text',
                }),
              )}
            >
              {displayLabel}
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-highlighted-text',
              })}
            >
              {` could grow to `}
            </Text>
            <Text
              className={cn(
                'font-mulish-bold',
                textStyleClassName(mobileTextStyles.h3, {
                  colorClass: 'text-text-highlighted-text',
                }),
              )}
            >
              {projectionTotal}
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-highlighted-text',
              })}
            >
              {` in `}
            </Text>
            <InlineTextLink onPress={() => setExpanded(!expanded)}>
              {`${projectionYears} years`}
            </InlineTextLink>
            <Text
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-highlighted-text',
              })}
            >
              {' '}
            </Text>
            <Ionicons
              color={colors.text.link}
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={14}
            />
          </Text>
        </View>

        {expanded ? (
          <View className="absolute bottom-3 left-2 right-2 flex-row items-center justify-between">
            {horizons.map((horizon, index) => (
              <View
                key={horizon.label}
                className="min-w-0 flex-1 flex-row items-center"
              >
                {index > 0 ? (
                  <View className="bg-border-default mx-1 h-6 w-px" />
                ) : null}
                <View className="min-w-0 flex-1 items-center gap-1">
                  <View className="rounded-pill bg-bg-page px-space-8">
                    <Text
                      className={textStyleClassName(mobileTextStyles.tertiary, {
                        colorClass: 'text-text-primary',
                      })}
                      style={{ fontSize: 8, lineHeight: 12 }}
                    >
                      {horizon.label}
                    </Text>
                  </View>
                  <Text
                    className={textStyleClassName(mobileTextStyles.body, {
                      colorClass: 'text-text-secondary',
                    })}
                    style={{ fontWeight: '700' }}
                  >
                    {horizon.value}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}
