import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

export interface InputFieldProps extends Omit<
  TextInputProps,
  'value' | 'onChangeText' | 'onChange'
> {
  label: string;
  required?: boolean;
  hint?: string;
  value: string;
  onChangeValue: (value: string) => void;
  error?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  className?: string;
  inputClassName?: string;
}

/** BM Design `Input Field` — 48px field, label, optional hint, error row. */
export function InputField({
  label,
  required = false,
  hint,
  value,
  onChangeValue,
  error,
  leading,
  trailing,
  editable = true,
  className,
  inputClassName,
  onFocus,
  onBlur,
  ...textInputProps
}: InputFieldProps) {
  const colors = useThemeColors();
  const [isFocused, setIsFocused] = useState(false);
  const hasError = Boolean(error);
  const isDisabled = editable === false;

  const fieldClasses = hasError
    ? 'border-semantic-error bg-semantic-error-bg'
    : isDisabled
      ? 'border-border-input bg-bg-input-field opacity-50'
      : isFocused
        ? 'border-border-focus bg-bg-input-field'
        : 'border-border-input bg-bg-input-field';

  const handleChangeText = useCallback(
    (text: string) => {
      onChangeValue(text);
    },
    [onChangeValue],
  );

  return (
    <View className={cn('w-full gap-0.5', className)}>
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: isDisabled ? 'text-text-tertiary' : 'text-text-secondary',
        })}
      >
        {label}
        {required ? (
          <Text className="font-mulish-bold text-semantic-error"> *</Text>
        ) : null}
      </Text>

      {hint ? (
        <Text
          className={textStyleClassName(mobileTextStyles.tertiary, {
            colorClass: 'text-text-secondary',
          })}
        >
          {hint}
        </Text>
      ) : null}

      <View className={cn('w-full', hasError ? 'gap-1' : '')}>
        <View
          className={cn(
            'h-12 w-full flex-row items-center gap-space-16 overflow-hidden rounded-small-card border px-[13px]',
            fieldClasses,
          )}
        >
          {leading}
          <TextInput
            className={cn(
              'min-w-0 flex-1 p-0 outline-none',
              textStyleClassName(mobileTextStyles.body, {
                colorClass: isDisabled
                  ? 'text-text-tertiary'
                  : 'text-text-primary',
              }),
              inputClassName,
            )}
            editable={editable}
            placeholderTextColor={colors.text.tertiary}
            value={value}
            onBlur={(event) => {
              setIsFocused(false);
              onBlur?.(event);
            }}
            onChangeText={handleChangeText}
            onFocus={(event) => {
              if (!isDisabled) setIsFocused(true);
              onFocus?.(event);
            }}
            {...textInputProps}
          />
          {trailing}
        </View>

        {hasError && error ? (
          <View className="flex-row items-center gap-1">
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
    </View>
  );
}

/** 16×16 slot for `Input field icon front` / `back`. */
export function InputFieldIcon({
  name,
  color,
}: {
  name: keyof typeof Ionicons.glyphMap;
  color?: string;
}) {
  const colors = useThemeColors();

  return (
    <View className="size-4 items-center justify-center">
      <Ionicons color={color ?? colors.text.secondary} name={name} size={16} />
    </View>
  );
}
