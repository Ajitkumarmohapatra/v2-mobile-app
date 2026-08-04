import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useErrorShake } from '@/lib/haptics';
import { cn } from '@/lib/utils';

import { InputErrorMessage } from '../input-error-message';
import {
  getOtpCompletionValue,
  isOtpBoxActive,
  sanitizeOtpInputValue,
} from './otp-input-utils';

export type OTPInputStatus = 'default' | 'error' | 'success';

export interface OTPInputRef {
  focus: () => void;
  blur: () => void;
  clear: () => void;
}

export interface OTPInputProps {
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  label?: ReactNode;
  helperText?: ReactNode;
  error?: ReactNode;
  status?: OTPInputStatus;
  disabled?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  secureTextEntry?: boolean;
  className?: string;
  boxClassName?: string;
  textClassName?: string;
  helperClassName?: string;
  errorClassName?: string;
  /**
   * Shake the box row and fire the Error haptic when the OTP is rejected.
   * Default `true`. Typing a digit never fires anything — only the outcome does.
   */
  haptic?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

const textClass = {
  label: cn(
    'font-mulish text-mobile-body-text leading-[150%]',
    'font-mulish text-text-secondary',
  ),
  digit:
    'font-mulish-bold text-mobile-heading-3 leading-[150%] text-text-primary',
  helper: cn(
    'font-mulish text-mobile-tertiary-text leading-[150%]',
    'text-text-secondary',
  ),
};

function isTextLike(node: ReactNode) {
  return typeof node === 'string' || typeof node === 'number';
}

function hasContent(node: ReactNode) {
  if (node == null || typeof node === 'boolean') return false;
  if (typeof node === 'string') return node.length > 0;
  return true;
}

function renderText(
  node: ReactNode,
  className: string,
  overrideClassName?: string,
) {
  if (!hasContent(node)) return null;
  if (!isTextLike(node)) return node;
  return <Text className={cn(className, overrideClassName)}>{node}</Text>;
}

function getBoxClass({
  disabled,
  hasValue,
  isActive,
  isInvalid,
  isSuccess,
}: {
  disabled: boolean;
  hasValue: boolean;
  isActive: boolean;
  isInvalid: boolean;
  isSuccess: boolean;
}) {
  if (disabled) return 'border-transparent bg-bg-elevated opacity-50';
  if (isInvalid) return 'border-semantic-error bg-semantic-error-bg';
  if (isSuccess) return 'border-semantic-success bg-semantic-succ-bg';
  if (isActive) return 'border-border-focus bg-bg-input-field';
  if (hasValue) return 'border-transparent bg-bg-card';
  return 'border-transparent bg-bg-card';
}

export const OTPInput = forwardRef<OTPInputRef, OTPInputProps>(
  (
    {
      length = 6,
      value,
      defaultValue = '',
      onChange,
      onComplete,
      label,
      helperText,
      error,
      status = 'default',
      disabled = false,
      readOnly = false,
      autoFocus = false,
      secureTextEntry = false,
      className,
      boxClassName,
      textClassName,
      helperClassName,
      errorClassName,
      haptic = true,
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
    const isInvalid = status === 'error' || hasContent(error);
    const isSuccess = status === 'success';
    const readableLabel = isTextLike(label) ? String(label) : undefined;
    // The whole row wobbles as one — a wrong code is not a per-digit fault.
    const { shakeStyle } = useErrorShake(isInvalid, haptic);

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

    const helper = isInvalid ? (
      <InputErrorMessage className={errorClassName}>{error}</InputErrorMessage>
    ) : (
      renderText(helperText, textClass.helper, helperClassName)
    );

    return (
      <View className={cn('w-full gap-2', className)} testID={testID}>
        {renderText(label, textClass.label)}

        <Animated.View className="w-full" style={shakeStyle}>
          <Pressable
            accessibilityLabel={accessibilityLabel ?? readableLabel ?? 'OTP'}
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            className="relative w-full flex-row justify-between gap-2 font-mulish"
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
              className="absolute z-10 h-full w-full font-mulish-bold text-mobile-heading-3 opacity-0"
              editable={!isBlocked}
              keyboardType="number-pad"
              maxLength={safeLength}
              onBlur={() => setIsFocused(false)}
              onChangeText={commitValue}
              onFocus={() => setIsFocused(true)}
              readOnly={readOnly}
              secureTextEntry={secureTextEntry}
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
                    'aspect-[4/5] h-fit min-w-0 flex-1 items-center justify-center rounded-2xl border font-mulish-bold',
                    getBoxClass({
                      disabled,
                      hasValue,
                      isActive,
                      isInvalid,
                      isSuccess,
                    }),
                    boxClassName,
                  )}
                >
                  {hasValue ? (
                    <Text className={cn(textClass.digit, textClassName)}>
                      {secureTextEntry ? '•' : char}
                    </Text>
                  ) : isActive ? (
                    <View className="h-6 w-[1.5px] rounded-full bg-border-focus" />
                  ) : null}
                </View>
              );
            })}
          </Pressable>
        </Animated.View>

        {helper}
      </View>
    );
  },
);

OTPInput.displayName = 'OTPInput';
