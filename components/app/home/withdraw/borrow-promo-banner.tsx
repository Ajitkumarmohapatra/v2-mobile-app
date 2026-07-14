import BorrowArrow from '@/assets/images/withdraw/borrow-arrow.svg';
import BorrowLightning from '@/assets/images/withdraw/borrow-lightning.svg';
import { Pressable, Text, View } from 'react-native';

/** Borrow upsell banner (`5346:162660`). */
export function BorrowPromoBanner() {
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
          Withdraw in 10mins
        </Text>
        <Text className="font-mulish text-[10px] leading-[15px] text-brand-accent">
          Your <Text className="font-mulish-bold">₹26,000</Text> stays invested
          and keeps growing. No units sold, no taxes paid.
        </Text>
      </View>

      <View style={{ transform: [{ rotate: '180deg' }] }}>
        <BorrowArrow height={24} width={24} />
      </View>
    </Pressable>
  );
}
