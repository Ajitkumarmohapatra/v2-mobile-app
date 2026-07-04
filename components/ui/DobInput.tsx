import { cn } from '@/lib/cn';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme-tokens';
import { useCallback } from 'react';
import { Text, TextInput, View } from 'react-native';

export interface DobValue {
  day: string;
  month: string;
  year: string;
}

export interface DobInputProps {
  label?: string;
  required?: boolean;
  hint?: string;
  value: DobValue;
  onChangeValue: (value: DobValue) => void;
  error?: string;
  className?: string;
}

function sanitizeDigits(value: string, max: number): string {
  return value.replace(/\D/g, '').slice(0, max);
}

function DobField({
  value,
  placeholder,
  maxLength,
  onChangeText,
  accessibilityLabel,
}: {
  value: string;
  placeholder: string;
  maxLength: number;
  onChangeText: (text: string) => void;
  accessibilityLabel: string;
}) {
  const colors = useThemeColors();

  return (
    <View className="h-12 min-w-0 flex-1 rounded-small-card border border-border-input bg-bg-input-field px-[13px] py-[13px]">
      <TextInput
        accessibilityLabel={accessibilityLabel}
        className={cn(
          'w-full p-0 text-center',
          textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          }),
        )}
        keyboardType="number-pad"
        maxLength={maxLength}
        placeholder={placeholder}
        placeholderTextColor={colors.text.tertiary}
        value={value}
        onChangeText={onChangeText}
      />
    </View>
  );
}

/** BM Design `Dob` — day / month / year fields with label and hint. */
export function DobInput({
  label = 'Date of birth',
  required = true,
  hint = 'You must be 18 or older to open an account',
  value,
  onChangeValue,
  error,
  className,
}: DobInputProps) {
  const setPart = useCallback(
    (part: keyof DobValue, text: string, max: number) => {
      onChangeValue({ ...value, [part]: sanitizeDigits(text, max) });
    },
    [onChangeValue, value],
  );

  return (
    <View className={cn('w-full gap-0.5', className)}>
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-secondary',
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

      <View className="flex-row gap-1">
        <DobField
          accessibilityLabel="Day"
          maxLength={2}
          placeholder="DD"
          value={value.day}
          onChangeText={(text) => setPart('day', text, 2)}
        />
        <DobField
          accessibilityLabel="Month"
          maxLength={2}
          placeholder="MM"
          value={value.month}
          onChangeText={(text) => setPart('month', text, 2)}
        />
        <DobField
          accessibilityLabel="Year"
          maxLength={4}
          placeholder="YYYY"
          value={value.year}
          onChangeText={(text) => setPart('year', text, 4)}
        />
      </View>

      {error ? (
        <Text
          className={textStyleClassName(mobileTextStyles.secondary, {
            colorClass: 'text-semantic-error',
          })}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
