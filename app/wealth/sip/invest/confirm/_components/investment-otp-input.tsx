import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';

import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';

import {
  getOtpCompletionValue,
  isOtpBoxActive,
  sanitizeOtpInputValue,
} from '@/components/ui-v2/input/otp-input/otp-input-utils';

export interface InvestmentOtpInputRef {
  focus: () => void;
  blur: () => void;
  clear: () => void;
}

export interface InvestmentOtpInputProps {
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  className?: string;
  accessibilityLabel?: string;
  testID?: string;
}

function getInvestmentOtpBoxClass({
  disabled,
  hasValue,
  isActive,
}: {
  disabled: boolean;
  hasValue: boolean;
  isActive: boolean;
}) {
  if (disabled) return 'border-border-input bg-bg-input-field opacity-50';
  if (hasValue) return 'border-border-accent bg-semantic-succ-bg';
  if (isActive) return 'border-border-focus bg-bg-input-field';
  return 'border-border-input bg-bg-input-field';
}

/** BM Design OTP row (`5723:20030`) — 56px cells, accent fill when entered. */
export const InvestmentOtpInput = forwardRef<
  InvestmentOtpInputRef,
  InvestmentOtpInputProps
>(
  (
    {
      length = 6,
      value,
      defaultValue = '',
      onChange,
      onComplete,
      disabled = false,
      readOnly = false,
      autoFocus = false,
      className,
      accessibilityLabel,
      testID,
    },
    forwardedRef,
  ) => {
    const inputRef = useRef<TextInput>(null);
    const safeLength = Math.max(1, Math.floor(length));
    const isControlled = value !== undefined;
    const [internalValue, setInternalValue] = useState(
      sanitizeOtpInputValue(value ?? defaultValue, safeLength),
    );
    const [isFocused, setIsFocused] = useState(false);
    const activeValue = isControlled
      ? sanitizeOtpInputValue(value ?? '', safeLength)
      : internalValue;
    const isBlocked = disabled || readOnly;

    useImperativeHandle(forwardedRef, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      clear: () => {
        if (!isControlled) setInternalValue('');
        onChange?.('');
      },
    }));

    const commitValue = (nextText: string) => {
      const sanitized = sanitizeOtpInputValue(nextText, safeLength);
      if (!isControlled) setInternalValue(sanitized);
      onChange?.(sanitized);

      const completed = getOtpCompletionValue(sanitized, safeLength);
      if (completed) onComplete?.(completed);
    };

    const focusInput = () => {
      if (!isBlocked) inputRef.current?.focus();
    };

    return (
      <View className={cn('w-full', className)} testID={testID}>
        <Pressable
          accessibilityLabel={accessibilityLabel ?? 'OTP'}
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          className="relative w-full flex-row gap-space-8"
          disabled={isBlocked}
          onPress={focusInput}
        >
          <TextInput
            ref={inputRef}
            autoComplete={Platform.select({
              android: 'sms-otp',
              default: 'one-time-code',
            })}
            autoFocus={autoFocus}
            caretHidden
            className="absolute z-10 h-full w-full opacity-0"
            editable={!isBlocked}
            keyboardType="number-pad"
            maxLength={safeLength}
            onBlur={() => setIsFocused(false)}
            onChangeText={commitValue}
            onFocus={() => setIsFocused(true)}
            readOnly={readOnly}
            textContentType="oneTimeCode"
            value={activeValue}
          />

          {Array.from({ length: safeLength }).map((_, index) => {
            const char = activeValue[index];
            const hasValue = char !== undefined;
            const isActive = isOtpBoxActive(
              index,
              activeValue.length,
              isFocused,
              safeLength,
            );

            return (
              <View
                key={index}
                className={cn(
                  'h-14 min-w-0 flex-1 items-center justify-center rounded-[16px] border',
                  getInvestmentOtpBoxClass({ disabled, hasValue, isActive }),
                )}
              >
                {hasValue ? (
                  <Text
                    className={textStyleClassName(mobileTextStyles.h3, {
                      colorClass: 'text-text-primary',
                    })}
                  >
                    {char}
                  </Text>
                ) : isActive ? (
                  <View className="h-5 w-[1.5px] rounded-full bg-border-focus" />
                ) : null}
              </View>
            );
          })}
        </Pressable>
      </View>
    );
  },
);

InvestmentOtpInput.displayName = 'InvestmentOtpInput';
