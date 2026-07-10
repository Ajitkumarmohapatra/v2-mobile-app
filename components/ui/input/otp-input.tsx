import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

export const OTP_LENGTH = 6;

/** Strip to digits and cap at 6. */
export function sanitizeOtpDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, OTP_LENGTH);
}

export interface OtpInputProps extends Omit<
  TextInputProps,
  'value' | 'onChangeText' | 'onChange'
> {
  /** Raw digits only (max 6). */
  value: string;
  onChangeValue: (digits: string) => void;
  /** Fired when all 6 digits are entered. */
  onComplete?: (digits: string) => void;
  /** Error message — triggers error state on all cells. */
  error?: string;
  className?: string;
  autoFocus?: boolean;
}

/**
 * BM Design `OTP Input field` — 6 cells, auto-advance, paste support.
 * States: default, focused, filled, error.
 */
export function OtpInput({
  value,
  onChangeValue,
  onComplete,
  error,
  editable = true,
  className,
  autoFocus = false,
  onFocus,
  onBlur,
  ...textInputProps
}: OtpInputProps) {
  const colors = useThemeColors();
  const inputRef = useRef<TextInput>(null);
  const [isFocused, setIsFocused] = useState(false);

  const digits = sanitizeOtpDigits(value);
  const hasError = Boolean(error);
  const activeIndex = Math.min(digits.length, OTP_LENGTH - 1);

  const handleChangeText = useCallback(
    (text: string) => {
      const next = sanitizeOtpDigits(text);
      onChangeValue(next);
      if (next.length === OTP_LENGTH) {
        onComplete?.(next);
      }
    },
    [onChangeValue, onComplete],
  );

  const focusInput = useCallback(() => {
    if (editable) {
      inputRef.current?.focus();
    }
  }, [editable]);

  useEffect(() => {
    if (autoFocus && editable) {
      const timer = setTimeout(() => inputRef.current?.focus(), 100);
      return () => clearTimeout(timer);
    }
  }, [autoFocus, editable]);

  const cellBorderClasses = (index: number) => {
    if (hasError) {
      return 'border-semantic-error bg-semantic-error-bg';
    }
    if (isFocused && index === activeIndex && digits.length <= index) {
      return 'border-border-focus bg-bg-card';
    }
    return 'border-border-input bg-bg-card';
  };

  return (
    <View className={cn('w-full gap-0.5', className)}>
      <Pressable
        accessibilityRole="none"
        className="w-full flex-row gap-space-8"
        onPress={focusInput}
      >
        {Array.from({ length: OTP_LENGTH }, (_, index) => (
          <View
            key={index}
            className={cn(
              'h-14 min-w-0 flex-1 items-center justify-center rounded-[16px] border p-[13px]',
              cellBorderClasses(index),
            )}
          >
            <Text
              className={textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              })}
            >
              {digits[index] ?? ''}
            </Text>
          </View>
        ))}
      </Pressable>

      <TextInput
        ref={inputRef}
        accessibilityLabel="One-time password"
        autoComplete="one-time-code"
        className="absolute h-px w-px opacity-0"
        editable={editable}
        keyboardType="number-pad"
        maxLength={OTP_LENGTH}
        textContentType="oneTimeCode"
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

      {hasError && error ? (
        <View className="flex-row items-center gap-space-4">
          <Ionicons
            color={colors.semantic.error}
            name="alert-circle"
            size={16}
          />
          <Text
            className={cn(
              'flex-1',
              textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-semantic-error',
              }),
            )}
          >
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
