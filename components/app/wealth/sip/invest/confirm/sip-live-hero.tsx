import { Image } from '@/components/ui-v2/nativewind-image';
import { Numerals } from '@/components/ui-v2/numerals';
import { Text, View } from 'react-native';

const SUCCESS_BADGE = require('@/assets/images/wealth/investment-success-badge.png');

export interface SipLiveHeroProps {
  subtitle: string;
  title?: string;
}

export function SipLiveHero({
  subtitle,
  title = 'Your SIP is live!',
}: SipLiveHeroProps) {
  return (
    <View className="w-full items-center gap-4">
      <Image
        accessibilityIgnoresInvertColors
        contentFit="contain"
        source={SUCCESS_BADGE}
        style={{ height: 128, width: 128 }}
      />

      <View className="w-full items-center gap-1">
        <Text className="text-center font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-highlighted-text">
          {title}
        </Text>
        <Text className="text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          <Numerals>{subtitle}</Numerals>
        </Text>
      </View>
    </View>
  );
}
