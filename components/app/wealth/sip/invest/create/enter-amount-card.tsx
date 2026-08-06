import BestForYouTag from '@/assets/images/best-for-you.svg';
import { McqButton } from '@/components/app/wealth/sip/mcq-button';
import { InputErrorMessage } from '@/components/ui-v2/input/input-error-message';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { haptics, useShakeOnSignal } from '@/lib/feedback';
import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronUp, Minus, Plus } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';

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
  /** Range message for the typed amount, shown under the field. */
  error?: string;
  shakeSignal?: number;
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

/** `mobile-h1-nos-only`, the size the amount is drawn at when it fits. */
const BASE_FONT_SIZE = 32;

/** Below this the amount stops being the headline of the card. */
const MIN_FONT_SIZE = 16;

/**
 * Glyph widths as a fraction of the font size, for the bold display face.
 *
 * `TextInput` does not size to its content, and stretching it to fill the row
 * would run the underline the full width of the card, so the width is
 * predicted from the string instead — that keeps the underline hugging the
 * amount and lets us shrink the type before it can overflow the row.
 */
const DIGIT_RATIO = 0.62;
const COMMA_RATIO = 0.3;
const RUPEE_RATIO = 0.6;

/** Cursor + the padding the field needs beyond the glyphs themselves. */
const CARET_SLACK = 4;

function measureRatio(text: string) {
  let ratio = 0;
  for (const char of text) {
    ratio += char === ',' ? COMMA_RATIO : DIGIT_RATIO;
  }
  return ratio;
}

/** App component — SIP enter amount (`5170:24356`), built on library `Card`. */
export function EnterAmountCard({
  amount,
  onAmountChange,
  step = 10,
  min = 1,
  max = Number.POSITIVE_INFINITY,
  presets = defaultPresets,
  error,
  shakeSignal,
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
  const shakeStyle = useShakeOnSignal(shakeSignal);

  const [expandedInternal, setExpandedInternal] = useState(false);
  const expanded = expandedProp ?? expandedInternal;
  const setExpanded = onExpandedChange ?? setExpandedInternal;

  // While the field has focus the user owns the text: an empty field or a
  // half-typed "1" must survive, so the number is not echoed back mid-edit.
  // Out of focus it tracks `amount`, which presets and fund changes also move.
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState('');

  // Width the amount may take before it starts pushing the steppers around,
  // measured from the row so the shrink matches the actual device width.
  const [availableWidth, setAvailableWidth] = useState(0);

  const format = (digits: string) =>
    digits ? Number(digits).toLocaleString('en-IN') : '';

  // Grouped in both states: dropping the separators on focus made the amount
  // jump the moment the field was tapped.
  const displayText = editing
    ? format(draftText)
    : format(amount > 0 ? String(amount) : '');

  /**
   * The amount's type size and field width, computed once per change.
   *
   * These used to be Reanimated shared values driven by `withTiming`, read back
   * through `useAnimatedStyle` as `fontSize`, `lineHeight` and `width`. All
   * three are *layout* properties, so that animation committed a fresh layout
   * pass for this subtree — and therefore for the scrolling content around it —
   * on every frame it ran.
   *
   * It ran at the worst possible moment. Focusing the field starts it (the
   * effect re-fires on the `displayText` identity change) at the same instant
   * the keyboard begins animating and `KeyboardAwareScrollView` starts driving
   * the scroll offset frame by frame. Two animations both moving layout, one of
   * them recomputing the height of the content the other is scrolling: that is
   * the whole-screen glitch on this screen.
   *
   * Resized in one commit instead. The step is a few pixels and lands inside a
   * single frame, so nothing is lost visually, and the layout work drops from
   * ~60 passes per resize to one.
   */
  const { fontSize, fieldWidth } = useMemo(() => {
    const textRatio = Math.max(measureRatio(displayText), DIGIT_RATIO);
    // The rupee sign scales with the amount, so it comes out of the same
    // budget rather than being subtracted at a fixed size.
    const totalRatio = textRatio + RUPEE_RATIO;
    const fitted =
      availableWidth > 0
        ? Math.min(BASE_FONT_SIZE, (availableWidth - CARET_SLACK) / totalRatio)
        : BASE_FONT_SIZE;
    const size = Math.max(MIN_FONT_SIZE, fitted);
    return { fontSize: size, fieldWidth: size * textRatio + CARET_SLACK };
  }, [availableWidth, displayText]);

  const fieldStyle = useMemo(
    () => ({ fontSize, lineHeight: fontSize * 1.2, width: fieldWidth }),
    [fieldWidth, fontSize],
  );

  const rupeeStyle = useMemo(
    () => ({ fontSize, lineHeight: fontSize * 1.2 }),
    [fontSize],
  );

  const onAmountRowLayout = useCallback((event: LayoutChangeEvent) => {
    setAvailableWidth(event.nativeEvent.layout.width);
  }, []);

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
      // Silent at the ends of the range, where the press changes nothing.
      if (next !== amount) haptics.selection();
      setDraftText(String(next));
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
      <Animated.View
        className="z-[2] -mb-3 w-full rounded-2xl border border-border-input bg-bg-card px-4 py-4"
        style={shakeStyle}
      >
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

              <View
                className="mx-2 min-w-0 flex-1 flex-row items-end justify-center"
                onLayout={onAmountRowLayout}
              >
                <View className="flex-row items-end border-b-2 border-text-primary">
                  <Text
                    className="font-mulish-bold text-text-primary"
                    style={rupeeStyle}
                  >
                    ₹
                  </Text>
                  <TextInput
                    accessibilityLabel="Investment amount"
                    className="p-0 text-center font-mulish-bold text-text-primary"
                    inputMode="numeric"
                    keyboardType="number-pad"
                    maxLength={MAX_AMOUNT_DIGITS + 3}
                    selectTextOnFocus
                    style={fieldStyle}
                    textAlign="center"
                    value={displayText}
                    onBlur={() => setEditing(false)}
                    onChangeText={handleChangeText}
                    onFocus={() => {
                      setDraftText(amount > 0 ? String(amount) : '');
                      setEditing(true);
                    }}
                  />
                </View>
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
            <InputErrorMessage className="text-center">
              {error}
            </InputErrorMessage>
          </View>

          {/* No presets means the fund has no usable range for this
              frequency — an empty chip row would just be dead space. */}
          <View
            className={cn(
              'relative w-full flex-row gap-2 py-2',
              presets.length === 0 && 'hidden',
            )}
          >
            {showPopularBadge ? (
              <View
                className="absolute left-0 right-0 top-1 z-10 items-center"
                pointerEvents="none"
              >
                <BestForYouTag height={16} width={96} />
              </View>
            ) : null}
            {presets.map((preset) => (
              <McqButton
                key={preset.value}
                selected={selectedPresetValue === preset.value}
                size="compact"
                onPress={() => selectPreset(preset.value)}
              >
                {preset.label}
              </McqButton>
            ))}
          </View>
        </View>
      </Animated.View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        className="z-[1] items-start justify-center overflow-hidden rounded-bl-[12px] rounded-br-[12px] border border-border-input bg-bg-elevated px-[13px] pb-4 pt-6"
        onPress={() => setExpanded(!expanded)}
      >
        <View className="flex-row flex-wrap items-center justify-start">
          <Text
            className={cn(
              'font-mulish-bold',
              'text-mobile-heading-3 leading-[150%] text-text-highlighted-text',
            )}
          >
            <Numerals className="gap-0 font-mulish-bold">
              {displayLabel}
            </Numerals>
          </Text>
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-highlighted-text">
            {` could grow to `}
          </Text>
          <Text
            className={cn(
              'font-mulish-bold',
              'text-mobile-heading-3 leading-[150%] text-text-highlighted-text',
            )}
          >
            {projectionTotal}
          </Text>
          <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-highlighted-text">
            {` in `}
          </Text>

          <View className="flex-row items-center justify-center gap-1">
            <Text className="font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-link underline">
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
                  <View className="mx-1 h-8 w-px bg-border-focus" />
                ) : null}
                <View className="min-w-0 flex-1 items-center gap-1">
                  <View className="rounded-pill bg-brand-accent px-2">
                    <Text className="font-mulish text-mobile-secondary-text  leading-[150%] text-text-primary">
                      <Numerals>{horizon.label}</Numerals>
                    </Text>
                  </View>
                  <Text className="font-mulish-semibold text-mobile-heading-3 leading-[150%] text-text-secondary">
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
