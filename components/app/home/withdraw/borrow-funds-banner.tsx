import { ChevronRight, Zap } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { AppRoute, href } from '@/lib/routes';
import { router } from 'expo-router';

/** Borrow alternative banner (`5231:308025`). */
export function BorrowFundsBanner() {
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
        <Text className="font-helvetica-bold text-mobile-body-text leading-150 text-bg-card">
          Borrow against your funds
        </Text>
        <Text className="font-helvetica text-mobile-tertiary-text leading-150 text-brand-accent">
          Get a loan against your mutual funds at{' '}
          <Text className="font-mono-bold">9.99%</Text>{' '}
          <Text className="font-helvetica-bold">p.a.</Text> without selling your
          investments or paying exit load.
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
