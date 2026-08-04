import { McqButton } from '@/components/app/wealth/sip/mcq-button';
import { InputErrorMessage } from '@/components/ui-v2/input/input-error-message';
import { haptics, useShakeOnSignal } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

export interface McqFieldGroupProps<T extends string> {
  label: string;
  required?: boolean;
  options: { value: T; label: string }[];
  value: T | null;
  disabled?: boolean;
  error?: string;
  shakeSignal?: number;
  onChange: (value: T) => void;
}

/** Label + horizontal MCQ pill row (`5176:235862`). */
export function McqFieldGroup<T extends string>({
  label,
  required = false,
  options,
  value,
  disabled = false,
  error,
  shakeSignal,
  onChange,
}: McqFieldGroupProps<T>) {
  const shakeStyle = useShakeOnSignal(shakeSignal);
  return (
    <Animated.View className="w-full gap-1" style={shakeStyle}>
      <Text
        className={cn(
          'font-mulish text-mobile-secondary-text leading-[150%]',
          error ? 'text-semantic-error' : 'text-text-secondary',
        )}
      >
        {label}
        {required ? (
          <Text className="font-mulish-bold text-semantic-error"> *</Text>
        ) : null}
      </Text>
      <View className="w-full flex-row flex-wrap gap-2">
        {options.map((option) => (
          <McqButton
            key={option.value}
            className="flex-none"
            disabled={disabled}
            selected={value === option.value}
            onPress={() => {
              if (option.value === value) return;
              haptics.selection();
              onChange(option.value);
            }}
          >
            {option.label}
          </McqButton>
        ))}
      </View>
      {error ? <InputErrorMessage>{error}</InputErrorMessage> : null}
    </Animated.View>
  );
}
