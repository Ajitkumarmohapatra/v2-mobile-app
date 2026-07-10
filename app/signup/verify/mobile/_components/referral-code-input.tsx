import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { Text, TextInput, View } from 'react-native';

export interface ReferralCodeInputProps {
  value: string;
  onChangeValue: (code: string) => void;
  className?: string;
}

/** BM Design referral code field — typing state before validation. */
export function ReferralCodeInput({
  value,
  onChangeValue,
  className,
}: ReferralCodeInputProps) {
  const colors = useThemeColors();

  return (
    <View
      className={cn(
        'h-12 w-full flex-row items-center rounded-small-card border border-border-input bg-bg-input-field px-space-12',
        className,
      )}
    >
      <TextInput
        autoCapitalize="characters"
        autoCorrect={false}
        className={cn(
          'min-w-0 flex-1 p-0',
          textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-primary',
          }),
        )}
        placeholder="Enter referral code"
        placeholderTextColor={colors.text.tertiary}
        value={value}
        onChangeText={(text) => onChangeValue(text.toUpperCase())}
      />
    </View>
  );
}
