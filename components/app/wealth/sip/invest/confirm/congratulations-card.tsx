import { Text, View } from 'react-native';

import InvestmentSuccessBadge from '@/assets/images/wealth/investment-success-badge.svg';

const bodySecondary =
  'font-helvetica text-mobile-body-text leading-[100%] text-text-secondary';

const bodyPrimary =
  'font-helvetica text-mobile-body-text leading-[100%] text-text-primary';

export interface CongratulationsCardProps {
  amount: string;
  frequency: string;
  fundName: string;
  nextPaymentDate?: string | null;
}

/** Congratulations summary card (`5723:20340`). Values from the real order. */
export function CongratulationsCard({
  amount,
  frequency,
  fundName,
  nextPaymentDate,
}: CongratulationsCardProps) {
  return (
    <View className="w-full overflow-hidden rounded-[12px] bg-brand-accent">
      <View className="relative gap-4 bg-bg-card px-4 py-6">
        <View className="min-w-0 flex-1 gap-space-8">
          <Text className="font-helvetica-bold-italic text-mobile-heading-1 leading-[100%] text-text-highlighted-text">
            Congratulations!
          </Text>

          <View className="flex-row items-center gap-space-8">
            <Text className="font-mono-bold-italic text-mobile-h1-nos-only leading-[32px] text-text-primary">
              {amount}
            </Text>
            <View className="size-2.5 rounded-[100%] bg-text-highlighted-text" />
            <Text className="font-mono-bold-italic text-mobile-h1-nos-only leading-[32px] text-text-primary">
              {frequency}
            </Text>
          </View>
        </View>
        <View
          className="absolute right-4"
          style={{ top: '50%', transform: [{ translateY: -25 }] }}
        >
          <InvestmentSuccessBadge height={50} width={50} />
        </View>

        <View className="w-full flex-row items-start justify-between gap-4">
          <Text className={bodySecondary}>Invested in</Text>
          <View className="flex-1 flex-row items-start justify-end">
            <Text
              className={`text-right font-helvetica-bold text-text-secondary`}
            >
              {fundName}
            </Text>
          </View>
        </View>
      </View>

      {nextPaymentDate ? (
        <View className="w-full flex-row items-center justify-between bg-brand-stepper px-space-16 py-space-12">
          <Text className={bodyPrimary}>Next payment date</Text>
          <Text className="font-mono text-mobile-body-text leading-[14px] text-text-primary">
            {nextPaymentDate}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
