import { Info, Zap } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';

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
        <Text className="font-mulish-heavy text-mobile-chip-text uppercase leading-[120%] tracking-[2.5px] text-bg-card">
          Available to withdraw
        </Text>
        <Text className="font-mulish-bold text-mobile-h1-nos-only leading-[120%] text-bg-card">
          ₹{Math.round(amount).toLocaleString('en-IN')}
        </Text>
      </View>

      <View className="w-full flex-row items-center gap-space-8">
        <NativeWindLucideIcon className="text-bg-card" icon={Info} size={16} />
        <Text className="font-mulish-bold flex-1 text-mobile-tertiary-text leading-[150%] text-bg-card">
          <Numerals className="font-mulish-bold">{infoMessage}</Numerals>
        </Text>
      </View>
    </View>
  );
}
