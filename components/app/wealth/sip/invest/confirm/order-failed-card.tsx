import InvestmentFailedBadge from '@/assets/images/wealth/investment-failed-badge.svg';
import { Text, View } from 'react-native';

const bodySecondary =
  'font-mulish text-mobile-body-text leading-[150%] text-text-secondary';

export interface OrderFailedCardProps {
  title: string;
  amount: string;
  frequency: string;
  /** Null when the order's fund could not be read — no mark is drawn for it. */
  fundName: string | null;
}

/**
 * Terminal-order summary card (`5723:20336`, failure variant). Shows the same
 * order the user consented to — same amount, frequency and fund — under the
 * verdict that it did not go through.
 */
export function OrderFailedCard({
  title,
  amount,
  frequency,
  fundName,
}: OrderFailedCardProps) {
  return (
    <View className="w-full overflow-hidden rounded-[12px] bg-bg-card">
      <View className="gap-4 bg-bg-card px-4 py-6">
        <View className="w-full flex-row items-center gap-3">
          <InvestmentFailedBadge height={50} width={50} />
          <Text className="min-w-0 flex-1 font-mulish-bold text-mobile-heading-2 leading-[120%] text-semantic-error">
            {title}
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[120%] text-text-primary">
            {amount}
          </Text>
          <View className="size-2.5 rounded-[100%] bg-semantic-error" />
          <Text className="font-mulish-bold text-mobile-heading-2 leading-[120%] text-text-primary">
            {frequency}
          </Text>
        </View>

        <View className="w-full flex-row items-start justify-between gap-12">
          <Text className={bodySecondary}>Invest in</Text>
          <Text
            className="min-w-0 shrink text-right font-mulish-bold text-mobile-body-text leading-[150%] text-text-primary"
            numberOfLines={2}
          >
            {fundName ?? 'your fund'}
          </Text>
        </View>
      </View>
    </View>
  );
}
