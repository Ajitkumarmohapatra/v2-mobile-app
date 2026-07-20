import { Zap } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';

/** Green funds remaining card (`5723:22030`). */
export function FundsRemainingCard({ amount }: { amount: string }) {
  return (
    <View className="relative w-full overflow-hidden rounded-small-card bg-brand-secondary px-space-12 py-space-16">
      <View
        className="absolute bottom-0 top-0 justify-center opacity-15"
        pointerEvents="none"
        style={{ left: '62%', width: 118, transform: [{ rotate: '-11deg' }] }}
      >
        <NativeWindLucideIcon
          className="text-brand-accent"
          icon={Zap}
          size={118}
          strokeWidth={1.2}
        />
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
