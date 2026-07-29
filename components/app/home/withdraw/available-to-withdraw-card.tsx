import { Info, Zap } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

/** Amber available balance card (`5229:307072`). */
export function AvailableToWithdrawCard({
  amount = 40_000,
  infoMessage = 'Your money is on a growth journey. Withdrawing now could mean missing out on around ₹12,640 in potential future growth.',
}: {
  amount?: number;
  infoMessage?: string;
}) {
  return (
    <View className="relative w-full gap-space-8 overflow-hidden rounded-small-card bg-semantic-warning px-space-12 py-space-16">
      <View
        className="absolute bottom-0 top-0 justify-center opacity-15"
        pointerEvents="none"
        style={{ left: '62%', width: 118, transform: [{ rotate: '-11deg' }] }}
      >
        <NativeWindLucideIcon
          className="text-bg-card"
          icon={Zap}
          size={118}
          strokeWidth={1.2}
        />
      </View>

      <View className="w-full">
        <Text
          className="font-helvetica-heavy uppercase text-bg-card"
          style={{ fontSize: 8, letterSpacing: 2.5, lineHeight: 12 }}
        >
          Available to withdraw
        </Text>
        <Text
          className={textStyleClassName(mobileTextStyles.h1Numbers, {
            colorClass: 'text-bg-card',
          })}
        >
          ₹{Math.round(amount).toLocaleString('en-IN')}
        </Text>
      </View>

      <View className="w-full flex-row items-center gap-space-8">
        <NativeWindLucideIcon className="text-bg-card" icon={Info} size={16} />
        <Text className="flex-1 font-helvetica-bold text-[10px] leading-[15px] text-bg-card">
          {infoMessage}
        </Text>
      </View>
    </View>
  );
}
