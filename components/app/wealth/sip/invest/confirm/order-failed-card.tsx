import { Text, View } from 'react-native';

import InvestmentFailedBadge from '@/assets/images/wealth/investment-failed-badge.svg';

const bodySecondary =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

export interface OrderFailedCardProps {
  title: string;
  amount: string;
  frequency: string;
  fundName: string;
}

/**
 * Terminal-order summary card (`5723:20336`, failure variant). Mirrors
 * {@link CongratulationsCard} so the user sees the same order they consented
 * to — same amount, frequency and fund — under the verdict that it did not
 * go through.
 */
export function OrderFailedCard({
  title,
  amount,
  frequency,
  fundName,
}: OrderFailedCardProps) {
  return (
    <View className="w-full overflow-hidden rounded-[12px] bg-bg-card">
      <View className="relative gap-4 bg-bg-card px-4 py-6">
        {/* No `flex-1`: this column's parent is auto-height, and a flex-basis
            of 0 lets the block settle at zero height on some layout passes. */}
        <View className="w-full min-w-0 gap-2">
          <Text className="font-mulish-bold text-mobile-heading-1 leading-[120%] text-semantic-error">
            {title}
          </Text>

          <View className="flex-row items-center gap-2">
            <Text className="font-mulish-bold text-mobile-h1-nos-only leading-[120%] text-text-primary">
              {amount}
            </Text>
            <View className="size-2.5 rounded-[100%] bg-text-highlighted-text" />
            <Text className="font-mulish-bold text-mobile-h1-nos-only leading-[120%] text-text-primary">
              {frequency}
            </Text>
          </View>
        </View>
        <View
          className="absolute right-4"
          style={{ top: '50%', transform: [{ translateY: -25 }] }}
        >
          <InvestmentFailedBadge height={50} width={50} />
        </View>

        <View className="w-full flex-row items-start justify-between gap-4">
          <Text className={bodySecondary}>Invest in</Text>
          <View className="flex-1 flex-row items-start justify-end">
            <Text className="text-right font-mulish-bold text-text-secondary">
              {fundName}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
