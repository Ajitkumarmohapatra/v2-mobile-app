import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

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
  /** Render one combined `DD / MM / YYYY` field instead of three cells. */
  single?: boolean;
  /**
   * When provided (with `single`), the field becomes a non-editable button that
   * calls this on tap — e.g. to open a calendar drawer instead of typing.
   */
  onPress?: () => void;
}

function sanitizeDigits(value: string, max: number): string {
  return value.replace(/\D/g, '').slice(0, max);
}

function dobDigits(value: DobValue): string {
  return `${value.day}${value.month}${value.year}`
    .replace(/\D/g, '')
    .slice(0, 8);
}

function formatSingleDob(value: DobValue): string {
  const digits = dobDigits(value);
  let out = digits.slice(0, 2);
  if (digits.length > 2) out += ` / ${digits.slice(2, 4)}`;
  if (digits.length > 4) out += ` / ${digits.slice(4, 8)}`;
  return out;
}

function parseSingleDob(text: string): DobValue {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return {
    day: digits.slice(0, 2),
    month: digits.slice(2, 4),
    year: digits.slice(4, 8),
  };
}

function DobField({
  value,
  placeholder,
  maxLength,
  onChangeText,
  accessibilityLabel,
  hasError = false,
}: {
  value: string;
  placeholder: string;
  maxLength: number;
  onChangeText: (text: string) => void;
  accessibilityLabel: string;
  hasError?: boolean;
}) {
  const colors = useThemeColors();
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View
      className={cn(
        'h-12 min-w-0 flex-1 rounded-small-card border px-[13px] py-[13px]',
        hasError
          ? 'border-semantic-error bg-semantic-error-bg'
          : isFocused
            ? 'border-border-focus bg-bg-input-field'
            : 'border-border-input bg-bg-input-field',
      )}
    >
      <TextInput
        accessibilityLabel={accessibilityLabel}
        className={cn(
          'w-full p-0 text-center outline-none',
          textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          }),
        )}
        keyboardType="number-pad"
        maxLength={maxLength}
        placeholder={placeholder}
        placeholderTextColor={colors.text.tertiary}
        value={value}
        onBlur={() => setIsFocused(false)}
        onChangeText={onChangeText}
        onFocus={() => setIsFocused(true)}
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
  single = false,
  onPress,
}: DobInputProps) {
  const colors = useThemeColors();
  const [singleFocused, setSingleFocused] = useState(false);
  const asButton = single && Boolean(onPress);
  const singleDisplay = formatSingleDob(value);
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

      {asButton ? (
        <Pressable
          accessibilityLabel="Date of birth"
          accessibilityRole="button"
          className="h-12 w-full flex-row items-center justify-between rounded-small-card border border-border-input bg-bg-input-field px-[13px]"
          onPress={onPress}
        >
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: singleDisplay
                ? 'text-text-primary'
                : 'text-text-tertiary',
            })}
          >
            {singleDisplay || 'DD / MM / YYYY'}
          </Text>
          <Ionicons
            color={colors.text.secondary}
            name="calendar-outline"
            size={18}
          />
        </Pressable>
      ) : single ? (
        <View
          className={cn(
            'h-12 w-full justify-center rounded-small-card border bg-bg-input-field px-[13px]',
            singleFocused ? 'border-border-focus' : 'border-border-input',
          )}
        >
          <TextInput
            accessibilityLabel="Date of birth"
            className={cn(
              'w-full p-0 outline-none',
              textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              }),
            )}
            keyboardType="number-pad"
            maxLength={14}
            placeholder="DD / MM / YYYY"
            placeholderTextColor={colors.text.tertiary}
            value={formatSingleDob(value)}
            onBlur={() => setSingleFocused(false)}
            onChangeText={(text) => onChangeValue(parseSingleDob(text))}
            onFocus={() => setSingleFocused(true)}
          />
        </View>
      ) : (
        <View className={cn('flex-row gap-1', error ? 'gap-1' : '')}>
          <DobField
            accessibilityLabel="Day"
            hasError={Boolean(error)}
            maxLength={2}
            placeholder="DD"
            value={value.day}
            onChangeText={(text) => setPart('day', text, 2)}
          />
          <DobField
            accessibilityLabel="Month"
            hasError={Boolean(error)}
            maxLength={2}
            placeholder="MM"
            value={value.month}
            onChangeText={(text) => setPart('month', text, 2)}
          />
          <DobField
            accessibilityLabel="Year"
            hasError={Boolean(error)}
            maxLength={4}
            placeholder="YYYY"
            value={value.year}
            onChangeText={(text) => setPart('year', text, 4)}
          />
        </View>
      )}

      {error ? (
        <View className="flex-row items-center gap-1">
          <Ionicons color={colors.semantic.error} name="alert-circle" size={16} />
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
