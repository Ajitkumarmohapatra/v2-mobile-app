import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn, formatRupees } from '@/lib/utils';

export interface ReadyToWithdrawCardProps {
  /** Sum of `maxRedemptionAmount` across every redeemable fund. */
  amount: number;
  /**
   * Money in withdrawals the fund house has not credited yet.
   *
   * Null when nothing is in flight — the row is then absent entirely, because
   * "Still settling ₹0" states a fact about money that does not exist.
   */
  settlingAmount: number | null;
  onPressSettling?: () => void;
  className?: string;
}

/** Headline balance for the withdraw flow: what can be taken out right now. */
export function ReadyToWithdrawCard({
  amount,
  settlingAmount,
  onPressSettling,
  className,
}: ReadyToWithdrawCardProps) {
  const showSettling = settlingAmount != null && settlingAmount > 0;

  return (
    <View
      className={cn(
        'w-full overflow-hidden rounded-small-card bg-bg-card p-space-24',
        className,
      )}
    >
      <Text className="font-mulish-heavy text-mobile-tertiary-text uppercase leading-[150%] tracking-[2.5px] text-text-secondary">
        Ready to withdraw
      </Text>
      <Text className="font-mulish-bold mt-space-8 text-mobile-h1-nos-only leading-[120%] text-brand-accent">
        {formatRupees(amount)}
      </Text>

      {showSettling ? (
        <>
          <View className="my-space-16 h-px w-full bg-border-subtle" />
          <Pressable
            accessibilityRole={onPressSettling ? 'button' : undefined}
            className="w-full flex-row items-center justify-between gap-space-8"
            disabled={!onPressSettling}
            onPress={onPressSettling}
          >
            <Text className="font-mulish-bold min-w-0 flex-1 text-mobile-body-text leading-[150%] text-text-primary">
              Still settling{' '}
              <Text className="font-mulish-bold text-semantic-warning">
                {formatRupees(settlingAmount)}
              </Text>
            </Text>
            {onPressSettling ? (
              <NativeWindLucideIcon
                className="text-text-secondary"
                icon={ChevronRight}
                size={18}
              />
            ) : null}
          </Pressable>
        </>
      ) : null}
    </View>
  );
}
