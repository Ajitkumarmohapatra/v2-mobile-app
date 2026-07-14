import BorrowArrow from '@/assets/images/withdraw/borrow-arrow.svg';
import BorrowLightning from '@/assets/images/withdraw/borrow-lightning.svg';
import { Pressable, Text, View } from 'react-native';

/** Borrow alternative banner (`5231:308025`). */
export function BorrowFundsBanner() {
  return (
    <Pressable
      accessibilityRole="button"
      className="w-full flex-row items-center gap-space-8 rounded-small-card bg-brand-secondary p-space-8"
    >
      <View style={{ transform: [{ rotate: '180deg' }] }}>
        <BorrowLightning height={24} width={24} />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-mulish-bold text-[14px] leading-[21px] text-bg-card">
          Borrow against your funds
        </Text>
        <Text className="font-mulish text-[10px] leading-[15px] text-brand-accent">
          Get a loan against your mutual funds at{' '}
          <Text className="font-mulish-bold">9.99% p.a.</Text> without selling
          your investments or paying exit load.
        </Text>
      </View>

      <View style={{ transform: [{ rotate: '180deg' }] }}>
        <BorrowArrow height={24} width={24} />
      </View>
    </Pressable>
  );
}
