import {
  mobileTextStyles,
  textStyleClassName,
  textStyles,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useCallback, useState } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

const INDIA_FLAG = require('@/assets/images/india-flag.png');
const MAX_DIGITS = 10;

/** Strip to digits and cap at 10 (Indian mobile). */
export function sanitizeMobileDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, MAX_DIGITS);
}

const fieldTextClassName = textStyleClassName(textStyles['desktop-body-text'], {
  colorClass: 'text-text-primary',
});
const counterClassName = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

export interface MobileNumberInputProps extends Omit<
  TextInputProps,
  'value' | 'onChangeText' | 'onChange'
> {
  /** Placeholder inside the unified field — Figma: “Aadhaar-linked mobile”. */
  placeholder?: string;
  /** Raw digits only (max 10). */
  value: string;
  onChangeValue: (digits: string) => void;
  /** Error message — triggers error state. */
  error?: string;
  className?: string;
  inputClassName?: string;
}

/**
 * BM Design `mobile input` — unified 56px field with +91 prefix, divider, counter.
 * States: default, focused, filled, valid, error.
 */
export function MobileNumberInput({
  placeholder = 'Aadhaar-linked mobile',
  value,
  onChangeValue,
  error,
  editable = true,
  className,
  inputClassName,
  onFocus,
  onBlur,
  ...textInputProps
}: MobileNumberInputProps) {
  const colors = useThemeColors();
  const [isFocused, setIsFocused] = useState(false);

  const digits = sanitizeMobileDigits(value);
  const hasError = Boolean(error);
  const isFilled = digits.length === MAX_DIGITS && !hasError;
  const showCounter = !hasError;

  const fieldClasses = hasError
    ? 'border-semantic-error bg-semantic-error-bg'
    : isFocused
      ? 'border-border-focus bg-bg-input-field'
      : isFilled
        ? 'border-border-input bg-neutrals-white'
        : 'border-border-input bg-bg-input-field';

  const handleChangeText = useCallback(
    (text: string) => {
      onChangeValue(sanitizeMobileDigits(text));
    },
    [onChangeValue],
  );

  return (
    <View className={cn('w-full gap-space-8', className)}>
      <View
        className={cn(
          'min-h-14 w-full flex-row items-center overflow-hidden rounded-small-card border',
          fieldClasses,
        )}
      >
        <View className="flex-row items-center gap-space-4 px-space-12 py-space-16">
          <View className="size-4 overflow-hidden rounded-full border border-neutrals-white">
            <Image
              accessibilityIgnoresInvertColors
              accessibilityLabel="India"
              contentFit="cover"
              source={INDIA_FLAG}
              style={{ width: 16, height: 16 }}
            />
          </View>
          <Text className={fieldTextClassName}>+91</Text>
        </View>

        <View className="h-9 w-px bg-border-input" />

        <View className="min-w-0 flex-1 flex-row items-center gap-space-8 px-space-12 py-space-16">
          <TextInput
            className={cn(
              'min-w-0 flex-1 p-0',
              fieldTextClassName,
              inputClassName,
            )}
            editable={editable}
            keyboardType="phone-pad"
            maxLength={MAX_DIGITS}
            placeholder={placeholder}
            placeholderTextColor={colors.text.tertiary}
            style={digits.length > 0 ? { letterSpacing: 1.28 } : undefined}
            value={digits}
            onBlur={(event) => {
              setIsFocused(false);
              onBlur?.(event);
            }}
            onChangeText={handleChangeText}
            onFocus={(event) => {
              setIsFocused(true);
              onFocus?.(event);
            }}
            {...textInputProps}
          />

          {hasError ? (
            <Ionicons
              color={colors.semantic.error}
              name="close-circle"
              size={16}
            />
          ) : null}

          {showCounter ? (
            <Text className={counterClassName}>
              {digits.length}/{MAX_DIGITS}
            </Text>
          ) : null}
        </View>
      </View>

      {hasError && error ? (
        <View className="flex-row items-center gap-space-4">
          <Ionicons
            color={colors.semantic.error}
            name="alert-circle"
            size={16}
          />
          <Text
            className={textStyleClassName(mobileTextStyles.secondary, {
              colorClass: 'text-semantic-error',
            })}
          >
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
