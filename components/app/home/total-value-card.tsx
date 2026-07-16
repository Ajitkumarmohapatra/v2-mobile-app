import ChevronRight from '@/assets/images/home/chevron-right.svg';
import LightningBolt from '@/assets/images/home/lightning-bolt.svg';
import PaymentsClock from '@/assets/images/home/payments-clock.svg';
import TrendArrow from '@/assets/images/home/trend-arrow.svg';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { Image, Pressable, Text, View } from 'react-native';

const STREAK_FLAME = require('@/assets/images/home/streak-flame.png');

/** Portfolio total value card (`5723:20691`). */
export function TotalValueCard({
  totalValue = 0,
  returns = 0,
  returnsPercentage = 0,
  pendingAmount = 0,
}: {
  totalValue?: number;
  returns?: number;
  returnsPercentage?: number;
  pendingAmount?: number;
}) {
  return (
    <View className="relative w-full gap-space-16 overflow-hidden rounded-small-card bg-brand-secondary px-space-12 py-space-16">
      <View
        className="absolute bottom-0 top-0 justify-center"
        pointerEvents="none"
        style={{ left: '56%', width: 161 }}
      >
        <View style={{ marginTop: -24, transform: [{ rotate: '-11.44deg' }] }}>
          <LightningBolt height={229} width={118} />
        </View>
      </View>

      <View className="w-full">
        <View className="w-full flex-row items-start justify-between">
          <View className="min-w-0 flex-1">
            <Text
              className="font-mulish-extrabold uppercase text-bg-card"
              style={{ fontSize: 8, letterSpacing: 2.5, lineHeight: 12 }}
            >
              TOTAL VALUE
            </Text>
            <Text
              className={textStyleClassName(mobileTextStyles.h1Numbers, {
                colorClass: 'text-bg-card',
              })}
            >
              ₹{Math.round(totalValue).toLocaleString('en-IN')}
            </Text>
          </View>

          <View className="flex-row items-center gap-1 rounded-[16px] border-[0.5px] border-brand-decorative bg-neutrals-white/75 px-space-8 py-0.5">
            <Image source={STREAK_FLAME} style={{ width: 10, height: 10 }} />
            <Text className="font-mulish-bold text-[10px] text-brand-secondary">
              28 days
            </Text>
          </View>
        </View>

        <View className="mt-0 flex-row items-center gap-1 self-start rounded-[22px] bg-neutrals-white/75 px-1 py-0.5">
          <TrendArrow height={4} width={8} />
          <Text className="font-mulish-bold text-[8px] leading-none text-brand-decorative">
            {returns >= 0 ? '+' : '-'} ₹
            {Math.abs(Math.round(returns)).toLocaleString('en-IN')} (
            {returnsPercentage.toFixed(2)}%)
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center justify-between rounded-small-card bg-neutrals-white/75 px-space-8 py-1"
      >
        <View className="flex-row items-center gap-1">
          <PaymentsClock height={10} width={10} />
          <Text className="font-mulish-bold text-[10px] text-brand-secondary">
            Recent upcoming payments
          </Text>
        </View>
        <View className="flex-row items-center gap-space-8">
          <Text className="font-mulish-bold text-[10px] text-brand-secondary">
            ₹{Math.round(pendingAmount).toLocaleString('en-IN')}
          </Text>
          <ChevronRight height={8} width={4} />
        </View>
      </Pressable>
    </View>
  );
}
