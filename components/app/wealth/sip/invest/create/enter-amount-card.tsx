import { TagPopular } from '@/components/app/wealth/sip/invest/create/tag-popular';
import { InlineTextLink } from '@/components/app/wealth/sip/invest/create/text-link';
import { McqButton } from '@/components/app/wealth/sip/mcq-button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronUp, Minus, Plus } from 'lucide-react-native';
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

/** App component — SIP enter amount (`5170:24356`), built on library `Card`. */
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
  const [expandedInternal, setExpandedInternal] = useState(false);
  const expanded = expandedProp ?? expandedInternal;
  const setExpanded = onExpandedChange ?? setExpandedInternal;

  const displayLabel = dailyAmountLabel ?? `${formatAmount(amount)} /day`;
  const showPopularBadge = presets.some((preset) => preset.popular);

  const selectedPresetValue = useMemo(() => {
    const match = presets.find((preset) => preset.value === amount);
    return match?.value;
  }, [amount, presets]);

  return (
    <View
      className={cn('w-full', className)}
      style={{
        shadowColor: '#808080',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
        elevation: 4,
      }}
    >
      <View className="z-[2] -mb-3 w-full rounded-small-card rounded-b-none border border-border-input bg-neutrals-white py-space-16">
        <View className="items-center gap-space-24 px-space-8">
          <View className="flex-row items-center gap-[47px]">
            <Pressable
              accessibilityLabel="Decrease amount"
              accessibilityRole="button"
              className="size-10 items-center justify-center rounded-pill bg-bg-icon-bg"
              onPress={() => onAmountChange(Math.max(1, amount - 1))}
            >
              <NativeWindLucideIcon
                className="text-text-secondary"
                icon={Minus}
                size={24}
              />
            </Pressable>

            <Text
              className={cn(
                'border-b-2 border-text-primary',
                textStyleClassName(mobileTextStyles.h1Numbers, {
                  colorClass: 'text-text-primary',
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
              <NativeWindLucideIcon
                className="text-text-secondary"
                icon={Plus}
                size={24}
              />
            </Pressable>
          </View>

          <View className="relative w-full flex-row gap-space-8 py-space-8">
            {showPopularBadge ? (
              <View
                className="absolute left-0 right-0 z-10 items-center"
                pointerEvents="none"
                style={{ top: 3 }}
              >
                <TagPopular variant="basket" />
              </View>
            ) : null}
            {presets.map((preset) => (
              <McqButton
                key={preset.value}
                selected={selectedPresetValue === preset.value}
                size="compact"
                onPress={() => onAmountChange(preset.value)}
              >
                {preset.label}
              </McqButton>
            ))}
          </View>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        className="z-[1] overflow-hidden rounded-bl-[12px] rounded-br-[12px] border border-border-input bg-bg-elevated px-[13px] pb-space-16 pt-space-24"
        onPress={() => setExpanded(!expanded)}
      >
        <View className="flex-row flex-wrap items-center">
          <Text>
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
          </Text>
          <View className="flex-row items-center gap-1">
            <InlineTextLink
              className={textStyleClassName(mobileTextStyles.h3, {
                colorClass: 'text-text-link',
              })}
              onPress={() => setExpanded(!expanded)}
            >
              {`${projectionYears} years`}
            </InlineTextLink>
            <NativeWindLucideIcon
              className="text-text-link"
              icon={expanded ? ChevronUp : ChevronDown}
              size={8}
            />
          </View>
        </View>

        {expanded ? (
          <View className="mt-space-16 flex-row items-center justify-between">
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
