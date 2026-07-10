import { AppButton } from '@/components/ui/button/button';
import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { Text, TextInput, View } from 'react-native';

export type InviteCardVariant = 'empty' | 'success';

export interface InviteCardProps {
  /** `empty` — typing + Apply (`4960:32901`). `success` — validated (`5298:23471`). */
  variant?: InviteCardVariant;
  code?: string;
  onChangeCode?: (code: string) => void;
  onApply?: () => void;
  /** Focus the code input on mount — off by default so an always-visible card doesn't steal focus. */
  autoFocusInput?: boolean;
  referredByName?: string;
  cashbackLabel?: string;
  className?: string;
}

const bodyClassName = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-primary',
});
const accentClassName = cn(
  'font-mulish-bold',
  textStyleClassName(mobileTextStyles.body, {
    colorClass: 'text-[#296700]',
  }),
);
const titleClassName = textStyleClassName(mobileTextStyles.h3, {
  colorClass: 'text-text-primary',
});

function ReferralHeader() {
  return (
    <View className="w-full flex-row items-center gap-space-8">
      <View className="size-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-semantic-warn-bg">
        <Text style={{ fontSize: 14, lineHeight: 16 }}>🎁</Text>
      </View>
      <Text className={titleClassName}>Referral code</Text>
    </View>
  );
}

/** BM Design `invite-card` — Empty (`4960:32901`) + Success (`5298:23471`). */
export function InviteCard({
  variant = 'success',
  code = '',
  onChangeCode,
  onApply,
  autoFocusInput = false,
  referredByName = 'Rishabh Roy',
  cashbackLabel = '₹100 first-SIP',
  className,
}: InviteCardProps) {
  const colors = useThemeColors();

  if (variant === 'empty') {
    return (
      <View
        className={cn(
          'w-full gap-space-16 rounded-small-card bg-bg-card px-space-12 py-space-16',
          className,
        )}
      >
        <ReferralHeader />
        <View className="w-full flex-row items-start gap-space-8">
          <View className="h-12 min-w-0 flex-1 flex-row items-center rounded-small-card border border-border-focus bg-bg-input-field px-space-12">
            <TextInput
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus={autoFocusInput}
              className={cn('min-w-0 flex-1 p-0', bodyClassName)}
              placeholder="Enter code"
              placeholderTextColor={colors.text.tertiary}
              value={code}
              onChangeText={(text) => onChangeCode?.(text.toUpperCase())}
            />
          </View>
          <AppButton
            className="w-[112px] shrink-0 px-[28px]"
            fullWidth={false}
            onPress={onApply}
          >
            Apply
          </AppButton>
        </View>
      </View>
    );
  }

  return (
    <View className={cn('w-full gap-space-8', className)}>
      <View className="h-12 w-full flex-row items-center gap-space-8 rounded-small-card border border-semantic-success bg-semantic-succ-bg px-space-12">
        <Text className={cn('min-w-0 flex-1', bodyClassName)}>{code}</Text>
        <Ionicons
          color={colors.semantic.success}
          name="checkmark-circle"
          size={16}
        />
      </View>

      <View className="min-h-[58px] w-full flex-row items-center gap-space-8 rounded-small-card bg-bg-elevated px-space-8 py-1">
        <View className="size-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-semantic-warn-bg">
          <Text style={{ fontSize: 12, lineHeight: 14 }}>🎉</Text>
        </View>
        <Text className={cn('min-w-0 flex-1', bodyClassName)}>
          Your <Text className={accentClassName}>{cashbackLabel}</Text> cashback
          is unlocked through this referral by{' '}
          <Text className={accentClassName}>{referredByName}</Text>
        </Text>
      </View>
    </View>
  );
}
