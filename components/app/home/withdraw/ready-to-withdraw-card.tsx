import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { cn } from '@/lib/utils';
import { formatTransactionAmount } from '@/lib/wealth/transaction-display';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

export interface ReadyToWithdrawCardProps {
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
        'w-full gap-2  overflow-hidden rounded-xl bg-bg-card px-4 py-4',
        className,
      )}
    >
      <View className="w-full flex-1">
        <Text className="font-mulish-extrabold text-mobile-tertiary-text uppercase leading-[150%] text-text-secondary">
          Available to withdraw
        </Text>
        <Text className="font-mulish-bold text-mobile-h1-nos-only leading-[120%] text-text-highlighted-text">
          {formatTransactionAmount(amount)}
        </Text>
        <Text className="font-mulish-bold text-mobile-secondary-text text-text-secondary">
          From your mutual fund investments
        </Text>
      </View>

      {showSettling ? (
        <>
          <View className="h-px w-full bg-border-subtle" />
          <Pressable
            accessibilityRole={onPressSettling ? 'button' : undefined}
            className="w-full flex-row items-center justify-between gap-2"
            disabled={!onPressSettling}
            onPress={onPressSettling}
          >
            <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary">
              Still settling{' '}
              <Text className="font-mulish-bold text-semantic-warning">
                {formatTransactionAmount(settlingAmount)}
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
