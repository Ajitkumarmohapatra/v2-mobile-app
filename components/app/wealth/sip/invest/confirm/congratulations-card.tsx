import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { Image, Text, View } from 'react-native';

import InvestmentSuccessBadge from '@/assets/images/wealth/investment-success-badge.svg';

import { FundPartnerLogos } from '@/components/app/wealth/sip/fund-partner-logos';

const GOAL_FREEDOM_PILL = require('@/assets/images/wealth/goal-freedom-pill.png');

const bodySecondary = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-secondary',
});

const bodyPrimary = textStyleClassName(mobileTextStyles.body, {
  colorClass: 'text-text-primary',
});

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
      <View className="relative bg-bg-card px-space-16 pb-space-8 pt-space-24">
        <View className="w-full flex-row items-start pr-[58px]">
          <View className="min-w-0 flex-1 gap-space-8">
            <Text
              className={textStyleClassName(mobileTextStyles.h1, {
                colorClass: 'text-text-highlighted-text',
              })}
            >
              Congratulations!
            </Text>

            <View className="gap-1">
              <View className="flex-row items-center gap-space-8">
                <Text
                  className={textStyleClassName(mobileTextStyles.h1Numbers, {
                    colorClass: 'text-text-primary',
                  })}
                >
                  {amount}
                </Text>
                <View className="size-[5px] rounded-full bg-text-primary" />
                <Text
                  className={textStyleClassName(mobileTextStyles.h1Numbers, {
                    colorClass: 'text-text-primary',
                  })}
                >
                  {frequency}
                </Text>
              </View>

              <View className="flex-row flex-wrap items-center gap-space-8">
                <Text
                  className={textStyleClassName(mobileTextStyles.h3, {
                    colorClass: 'text-text-secondary',
                  })}
                >
                  Investments started for
                </Text>
                <Image
                  accessibilityIgnoresInvertColors
                  accessibilityLabel="Freedom goal"
                  resizeMode="contain"
                  source={GOAL_FREEDOM_PILL}
                  style={{ height: 22, width: 81 }}
                />
              </View>
            </View>
          </View>
        </View>

        <View
          className="absolute right-4"
          style={{ top: '50%', transform: [{ translateY: -25 }] }}
        >
          <InvestmentSuccessBadge height={50} width={50} />
        </View>

        <View className="mt-space-12 w-full flex-row items-center justify-between">
          <Text className={bodySecondary}>Invested in</Text>
          <View className="flex-row items-center gap-space-8">
            <FundPartnerLogos />
            <Text className={`${bodyPrimary} text-right`}>{fundName}</Text>
          </View>
        </View>
      </View>

      {nextPaymentDate ? (
        <View className="w-full flex-row items-center justify-between bg-brand-stepper px-space-16 py-space-12">
          <Text className={bodyPrimary}>Next payment date</Text>
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
          >
            {nextPaymentDate}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
