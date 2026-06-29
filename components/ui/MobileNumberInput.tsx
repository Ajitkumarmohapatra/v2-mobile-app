import { cn } from '@/lib/cn';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme-tokens';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useCallback, useState } from 'react';
import {
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

const INDIA_FLAG = require('@/assets/images/india-flag.png');
const MAX_DIGITS = 10;

/** Strip to digits and cap at 10 (Indian mobile). */
export function sanitizeMobileDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, MAX_DIGITS);
}

/** Display format: `987-654-3210` */
export function formatMobileDigits(digits: string): string {
  const d = sanitizeMobileDigits(digits);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

function isValidIndianMobile(digits: string): boolean {
  return /^[6-9]\d{9}$/.test(digits);
}

export interface MobileNumberInputProps
  extends Omit<TextInputProps, 'value' | 'onChangeText' | 'onChange'> {
  /** Field label — Figma: “Aadhar-linked mobile number”. */
  label?: string;
  /** Raw digits only (max 10). */
  value: string;
  onChangeValue: (digits: string) => void;
  /** Error message — triggers error state (Figma `State=State4`). */
  error?: string;
  className?: string;
  inputClassName?: string;
}

/**
 * BM Design `Mobile Number` — +91 prefix, digit counter, valid/error icons.
 * States: Default, Selected (focus), Filled (valid), Error.
 */
export function MobileNumberInput({
  label = 'Aadhar-linked mobile number',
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
  const isValid = isValidIndianMobile(digits);
  const hasError = Boolean(error);
  const showCheck = isValid && !hasError;
  const showCounter = !showCheck && !hasError;
  const displayValue = formatMobileDigits(digits);

  const mainFieldClasses = hasError
    ? 'border-semantic-error bg-semantic-error-bg'
    : isFocused
      ? 'border-border-focus bg-bg-input-field'
      : 'border-border-input bg-bg-input-field';

  const handleChangeText = useCallback(
    (text: string) => {
      onChangeValue(sanitizeMobileDigits(text));
    },
    [onChangeValue],
  );

  return (
    <View className={cn('w-full gap-0.5', className)}>
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-secondary',
        })}
      >
        {label}
      </Text>

      <View className="w-full flex-row gap-space-8">
        <View className="h-12 flex-row items-center gap-space-8 rounded-small-card border border-border-input bg-bg-input-field px-space-12">
          <View className="size-4 overflow-hidden rounded-full border border-neutrals-white">
            <Image
              accessibilityIgnoresInvertColors
              accessibilityLabel="India"
              contentFit="cover"
              source={INDIA_FLAG}
              style={{ width: 16, height: 16 }}
            />
          </View>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
          >
            +91
          </Text>
        </View>

        <View
          className={cn(
            'h-12 min-w-0 flex-1 flex-row items-center rounded-small-card border px-space-12',
            mainFieldClasses,
          )}
        >
          <TextInput
            className={cn(
              'min-w-0 flex-1 p-0',
              textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-primary',
              }),
              inputClassName,
            )}
            editable={editable}
            keyboardType="phone-pad"
            maxLength={12}
            placeholder=""
            placeholderTextColor={colors.text.placeholder}
            value={displayValue}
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

          {showCheck ? (
            <Ionicons
              color={colors.semantic.success}
              name="checkmark-circle"
              size={16}
            />
          ) : null}

          {hasError ? (
            <Ionicons color={colors.semantic.error} name="close-circle" size={16} />
          ) : null}

          {showCounter ? (
            <Text
              className={textStyleClassName(mobileTextStyles.secondary, {
                colorClass: 'text-text-secondary',
              })}
            >
              {digits.length}/{MAX_DIGITS}
            </Text>
          ) : null}
        </View>
      </View>

      {hasError && error ? (
        <View className="flex-row items-center gap-space-4">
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
