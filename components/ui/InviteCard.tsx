import { cn } from '@/lib/cn';
import { mobileTextStyles, textStyleClassName, useThemeColors } from '@/lib/theme-tokens';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

export interface InviteCardProps {
  code: string;
  referredByName: string;
  referredByInitial?: string;
  autoDetected?: boolean;
  cashbackLabel?: string;
  className?: string;
}

/** BM Design `invite-card` — referral code, cashback banner, referrer row. */
export function InviteCard({
  code,
  referredByName,
  referredByInitial,
  autoDetected = true,
  cashbackLabel = '₹100 first-SIP',
  className,
}: InviteCardProps) {
  const colors = useThemeColors();
  const initial = referredByInitial ?? referredByName.charAt(0).toUpperCase();

  return (
    <View
      className={cn(
        'w-full gap-space-16 rounded-small-card bg-bg-card px-space-12 py-space-16',
        className,
      )}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-space-8">
          <View className="size-6 items-center justify-center overflow-hidden rounded-md bg-semantic-warn-bg">
            <Ionicons color={colors.semantic.warning} name="gift-outline" size={16} />
          </View>
          <Text
            className={textStyleClassName(mobileTextStyles.h3, {
              colorClass: 'text-text-primary',
            })}
          >
            Referral code
          </Text>
        </View>
        {autoDetected ? (
          <View className="rounded-pill bg-brand-secondary px-space-8 py-0.5">
            <Text
              className={textStyleClassName(mobileTextStyles.tertiary, {
                colorClass: 'text-neutrals-white',
              })}
            >
              Auto-detected
            </Text>
          </View>
        ) : null}
      </View>

      <View className="h-12 flex-row items-center rounded-small-card border border-semantic-success bg-semantic-succ-bg px-space-12">
        <Text
          className={cn(
            'flex-1',
            textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            }),
          )}
        >
          {code}
        </Text>
        <Ionicons color={colors.semantic.success} name="checkmark-circle" size={16} />
      </View>

      <View className="flex-row items-center gap-space-8 rounded-small-card bg-bg-surface-alt px-space-8 py-space-4">
        <View className="size-6 items-center justify-center rounded-md bg-semantic-warn-bg">
          <Ionicons color={colors.semantic.warning} name="sparkles" size={14} />
        </View>
        <Text
          className={cn(
            'flex-1',
            textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            }),
          )}
        >
          Your{' '}
          <Text
            className={cn(
              textStyleClassName(mobileTextStyles.body, {
                colorClass: 'text-brand-accent',
              }),
              'font-mulish-bold',
            )}
          >
            {cashbackLabel}
          </Text>{' '}
          cashback is unlocked through this referral
        </Text>
      </View>

      <View className="flex-row items-center gap-space-8">
        <View className="size-5 items-center justify-center rounded-full border border-brand-icons bg-brand-decorative">
          <Text
            className={textStyleClassName(mobileTextStyles.tertiary, {
              colorClass: 'text-neutrals-white',
            })}
            style={{ fontSize: 10, lineHeight: 12 }}
          >
            {initial}
          </Text>
        </View>
        <Text
          className={textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          })}
        >
          Referred by {referredByName}
        </Text>
      </View>
    </View>
  );
}
