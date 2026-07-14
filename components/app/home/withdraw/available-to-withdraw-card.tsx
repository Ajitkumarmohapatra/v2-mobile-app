import LightningBolt from '@/assets/images/home/lightning-bolt.svg';
import GrowthInfoIcon from '@/assets/images/withdraw/growth-info.svg';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { Pressable, Text, View } from 'react-native';

/** Amber available balance card (`5229:307072`). */
export function AvailableToWithdrawCard({
  infoMessage = 'Your money is on a growth journey. Withdrawing now could mean missing out on around ₹12,640 in potential future growth.',
}: {
  infoMessage?: string;
}) {
  return (
    <View className="relative w-full gap-space-8 overflow-hidden rounded-small-card bg-semantic-warning px-space-12 py-space-16">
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
          Available to withdraw
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.h1Numbers, {
            colorClass: 'text-bg-card',
          })}
        >
          ₹40,000
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        className="w-full flex-row items-center gap-space-8"
      >
        <GrowthInfoIcon height={16} width={16} />
        <Text className="flex-1 font-mulish-bold text-[10px] leading-[15px] text-bg-card">
          {infoMessage}
        </Text>
      </Pressable>
    </View>
  );
}
