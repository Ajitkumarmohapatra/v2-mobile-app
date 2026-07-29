import { TagPopular } from '@/components/app/wealth/sip/invest/create/tag-popular';
import { InlineTextLink } from '@/components/app/wealth/sip/invest/create/text-link';
import { McqButton } from '@/components/app/wealth/sip/mcq-button';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronUp, Minus, Plus } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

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
  /** How much the −/+ buttons move the amount by. */
  step?: number;
  /** Lowest amount the fund accepts. The stepper never goes below it. */
  min?: number;
  /** Highest amount the fund accepts. */
  max?: number;
  presets?: AmountPreset[];
  dailyAmountLabel: string;
  projectionTotal: string;
  projectionYears: number;
  horizons: ProjectionHorizon[];
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  className?: string;
}

const defaultPresets: AmountPreset[] = [
  { value: 51, label: '₹51' },
  { value: 151, label: '₹151', popular: true },
  { value: 250, label: '₹250' },
];

/** Longest amount we let someone type, so the field can never overflow. */
const MAX_AMOUNT_DIGITS = 9;

/**
 * Approximate width of one glyph at the display font size.
 *
 * `TextInput` does not size to its content, and stretching it to fill the row
 * would run the underline the full width of the card. Sizing from the
 * character count keeps the underline hugging the amount, as designed.
 */
const DIGIT_WIDTH = 24;

/** App component — SIP enter amount (`5170:24356`), built on library `Card`. */
export function EnterAmountCard({
  amount,
  onAmountChange,
  step = 10,
  min = 1,
  max = Number.POSITIVE_INFINITY,
  presets = defaultPresets,
  dailyAmountLabel,
  projectionTotal,
  projectionYears,
  horizons,
  expanded: expandedProp,
  onExpandedChange,
  className,
}: EnterAmountCardProps) {
  // Mid-grey reads as a drop shadow in light and as depth in dark; a fixed
  // one would glow against the dark canvas.
  const shadowColour = useThemeColors().border.strong;

  const [expandedInternal, setExpandedInternal] = useState(false);
  const expanded = expandedProp ?? expandedInternal;
  const setExpanded = onExpandedChange ?? setExpandedInternal;

  // While the field has focus the user owns the text: an empty field or a
  // half-typed "1" must survive, so the number is not echoed back mid-edit.
  // Out of focus it tracks `amount`, which presets and fund changes also move.
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState('');

  const amountText = amount > 0 ? amount.toLocaleString('en-IN') : '';
  const displayText = editing ? draftText : amountText;

  const handleChangeText = useCallback(
    (next: string) => {
      const digits = next.replace(/\D/g, '').slice(0, MAX_AMOUNT_DIGITS);
      setDraftText(digits);
      // Report every keystroke so the CTA and projection stay in step with
      // what is on screen; an empty field reads as zero, not as unchanged.
      onAmountChange(digits ? Number(digits) : 0);
    },
    [onAmountChange],
  );

  // Typing is left free — the field must accept a half-entered "1" — but the
  // stepper is a set of offered values, so it stays inside the fund's range
  // rather than walking the user under the stated minimum.
  const stepBy = useCallback(
    (delta: number) => {
      const floor = Math.max(1, min);
      const next = Math.min(Math.max(floor, amount + delta), max);
      setDraftText(String(next));
      onAmountChange(next);
    },
    [amount, max, min, onAmountChange],
  );

  const atMin = amount <= Math.max(1, min);
  const atMax = amount >= max;

  const displayLabel = dailyAmountLabel;
  const showPopularBadge = presets.some((preset) => preset.popular);

  const selectedPresetValue = useMemo(() => {
    const match = presets.find((preset) => preset.value === amount);
    return match?.value;
  }, [amount, presets]);

  return (
    <View
      className={cn('w-full', className)}
      style={{
        shadowColor: shadowColour,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
        elevation: 4,
      }}
    >
      <View className="z-[2] -mb-3 w-full rounded-small-card rounded-b-none border border-border-input bg-bg-card px-4 py-4">
        <View className="items-center gap-6 px-space-8">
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

            <View className="flex-row items-end border-b-2 border-text-primary">
              <Text
                className={textStyleClassName(mobileTextStyles.h1Numbers, {
                  colorClass: 'text-text-primary',
                })}
                style={{ fontSize: 40, lineHeight: 48 }}
              >
                ₹
              </Text>
              <TextInput
                accessibilityLabel="Investment amount"
                className={textStyleClassName(mobileTextStyles.h1Numbers, {
                  colorClass: 'text-text-primary',
                })}
                inputMode="numeric"
                keyboardType="number-pad"
                maxLength={MAX_AMOUNT_DIGITS}
                selectTextOnFocus
                style={{
                  fontSize: 40,
                  lineHeight: 48,
                  padding: 0,
                  minWidth: DIGIT_WIDTH,
                  width: Math.max(1, displayText.length) * DIGIT_WIDTH,
                }}
                value={displayText}
                onBlur={() => setEditing(false)}
                onChangeText={handleChangeText}
                onFocus={() => {
                  // Plain digits while editing: grouping separators are hostile
                  // to cursor movement and backspacing mid-number.
                  setDraftText(amount > 0 ? String(amount) : '');
                  setEditing(true);
                }}
              />
            </View>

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

          {/* No presets means the fund has no usable range for this
              frequency — an empty chip row would just be dead space. */}
          <View
            className={cn(
              'relative w-full flex-row gap-space-8 py-space-8',
              presets.length === 0 && 'hidden',
            )}
          >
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
                'font-helvetica-bold',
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
                'font-helvetica-bold',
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
