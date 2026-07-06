import { BmHeaderLogo } from '@/components/ui/BmHeaderLogo';
import { fontFamilies } from '@/lib/theme-tokens';
import { Text, View } from 'react-native';

/** BM Design OTP success — `4960:19367` “You’re in!”. */
export function OtpSuccessView() {
  return (
    <View className="flex-1 bg-text-on-accent">
      <View className="absolute left-0 right-0 top-[111px] h-[733px] items-center justify-center px-space-16">
        <View className="items-center gap-space-8">
          <Text
            className="text-center text-brand-accent"
            style={{
              fontFamily: fontFamilies.denton.medium,
              fontSize: 32,
              lineHeight: 38.4,
            }}
          >
            You&apos;re in!
          </Text>
          <Text className="text-center font-mulish text-[16px] leading-6 text-neutrals-white">
            Taking you to BlinkMoney...
          </Text>
        </View>
      </View>

      <View className="absolute left-space-16 right-space-16 top-1/2 -translate-y-1/2 items-center gap-[80px]">
        <BmHeaderLogo layout="hero" />
        <View className="h-[70px]" />
      </View>
    </View>
  );
}
