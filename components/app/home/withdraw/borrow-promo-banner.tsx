import { ChevronRight, Zap } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { AppRoute, href } from '@/lib/routes';
import { router } from 'expo-router';

/** Borrow upsell banner (`5346:162660`). */
export function BorrowPromoBanner() {
  return (
    <Pressable
      accessibilityRole="button"
      className="w-full flex-row items-center gap-space-8 rounded-small-card bg-brand-secondary p-space-8"
      onPress={() => router.push(href(AppRoute.BorrowUnlock))}
    >
      <NativeWindLucideIcon
        className="text-brand-accent"
        icon={Zap}
        size={24}
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-mulish-bold text-mobile-body-text leading-[150%] text-bg-card">
          Withdraw in <Text className="font-mulish-bold">10</Text>mins
        </Text>
        <Text className="font-mulish text-mobile-tertiary-text leading-[150%] text-brand-accent">
          Your <Text className="font-mulish-bold">₹26,000</Text> stays invested
          and keeps growing. No units sold, no taxes paid.
        </Text>
      </View>
      <NativeWindLucideIcon
        className="text-brand-accent"
        icon={ChevronRight}
        size={24}
      />
    </Pressable>
  );
}
