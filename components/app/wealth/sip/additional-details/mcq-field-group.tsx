import { McqButton } from '@/components/app/wealth/sip/mcq-button';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { Text, View } from 'react-native';

export interface McqFieldGroupProps<T extends string> {
  label: string;
  required?: boolean;
  options: { value: T; label: string }[];
  value: T | null;
  disabled?: boolean;
  onChange: (value: T) => void;
}

/** Label + horizontal MCQ pill row (`5176:235862`). */
export function McqFieldGroup<T extends string>({
  label,
  required = false,
  options,
  value,
  disabled = false,
  onChange,
}: McqFieldGroupProps<T>) {
  return (
    <View className="w-full gap-0.5">
      <Text
        className={textStyleClassName(mobileTextStyles.secondary, {
          colorClass: 'text-text-secondary',
        })}
      >
        {label}
        {required ? (
          <Text className="font-helvetica-bold text-semantic-error"> *</Text>
        ) : null}
      </Text>
      <View className="w-full flex-row flex-wrap gap-space-8 py-1">
        {options.map((option) => (
          <McqButton
            key={option.value}
            className="flex-none"
            disabled={disabled}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
          >
            {option.label}
          </McqButton>
        ))}
      </View>
    </View>
  );
}
