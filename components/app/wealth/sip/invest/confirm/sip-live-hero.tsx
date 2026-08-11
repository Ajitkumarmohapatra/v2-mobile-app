import InvestmentSuccessBadge from '@/assets/images/wealth/investment-success-badge.svg';
import { Numerals } from '@/components/ui-v2/numerals';
import { Text, View } from 'react-native';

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
      <InvestmentSuccessBadge height={128} width={128} />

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
