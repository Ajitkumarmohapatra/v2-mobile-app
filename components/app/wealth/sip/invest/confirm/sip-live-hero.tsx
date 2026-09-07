import { Image } from '@/components/ui-v2/nativewind-image';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { Numerals } from '@/components/ui-v2/numerals';
import { RemoteImage, remoteImageSource } from '@/lib/assets';
import { CircleCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

const SUCCESS_BADGE = remoteImageSource(RemoteImage.InvestmentSuccessBadge);

export interface SipLiveHeroProps {
  subtitle: string;
  title?: string;
  /**
   * The reassurance pill under the subtitle. Pass `null` to drop it — it must
   * not be shown on any screen where something *is* still owed by the user.
   */
  note?: string | null;
}

export function SipLiveHero({
  subtitle,
  title = 'Your SIP is live!',
  note = 'No action needed',
}: SipLiveHeroProps) {
  return (
    <View className="w-full items-center gap-4">
      <Image
        accessibilityIgnoresInvertColors
        contentFit="contain"
        source={SUCCESS_BADGE}
        style={{ height: 128, width: 128 }}
      />

      <View className="w-full min-w-0 items-center gap-1 px-2">
        <Text className="w-full text-center font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-highlighted-text">
          {title}
        </Text>
        <Text className="w-full text-center font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
          <Numerals>{subtitle}</Numerals>
        </Text>
      </View>

      {note ? (
        <View className="max-w-full flex-row items-center gap-1.5 rounded-pill bg-brand-decorative px-3 py-1.5">
          <NativeWindLucideIcon
            className="text-neutrals-white"
            icon={CircleCheck}
            size={16}
            strokeWidth={2}
          />
          <Text className="min-w-0 shrink text-center font-mulish-bold text-mobile-secondary-text leading-[150%] text-neutrals-white">
            {note}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
