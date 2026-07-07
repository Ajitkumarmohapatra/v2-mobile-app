import {
  mobileTextStyles,
  textStyleClassName,
  useThemeColors,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

export interface InviteCardProps {
  code: string;
  referredByName: string;
  cashbackLabel?: string;
  className?: string;
}

/** BM Design `invite-card` (`4961:49343`) — applied referral code + cashback banner. */
export function InviteCard({
  code,
  referredByName,
  cashbackLabel = '₹100 first-SIP',
  className,
}: InviteCardProps) {
  const colors = useThemeColors();

  return (
    <View className={cn('w-full gap-space-8', className)}>
      <View className="h-12 w-full flex-row items-center rounded-small-card border border-semantic-success bg-semantic-succ-bg px-space-12">
        <Text
          className={cn(
            'min-w-0 flex-1',
            textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            }),
          )}
        >
          {code}
        </Text>
        <Ionicons
          color={colors.semantic.success}
          name="checkmark-circle"
          size={16}
        />
      </View>

      <View className="min-h-[58px] w-full flex-row items-center gap-space-8 rounded-small-card bg-bg-elevated px-space-8 py-1">
        <View className="size-6 items-center justify-center overflow-hidden rounded-md bg-semantic-warn-bg">
          <Text style={{ fontSize: 14, lineHeight: 16 }}>🎉</Text>
        </View>
        <Text
          className={cn(
            'min-w-0 flex-1',
            textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            }),
          )}
        >
          Your{' '}
          <Text
            className={cn(
              'font-mulish-bold',
              textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-link',
              }),
            )}
          >
            {cashbackLabel}
          </Text>{' '}
          cashback is unlocked through this referral by{' '}
          <Text
            className={cn(
              'font-mulish-bold',
              textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-text-link',
              }),
            )}
          >
            {referredByName}
          </Text>
        </Text>
      </View>
    </View>
  );
}
