import LightningBolt from '@/assets/images/home/lightning-bolt.svg';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { Text, View } from 'react-native';

/** Green funds remaining card (`5723:22030`). */
export function FundsRemainingCard({ amount }: { amount: string }) {
  return (
    <View className="relative w-full overflow-hidden rounded-small-card bg-brand-secondary px-space-12 py-space-16">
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
        <Text
          className="font-mulish-extrabold uppercase text-bg-card"
          style={{ fontSize: 8, letterSpacing: 2.5, lineHeight: 12 }}
        >
          Funds remaining
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.h1Numbers, {
            colorClass: 'text-bg-card',
          })}
        >
          {amount}
        </Text>
      </View>
    </View>
  );
}
