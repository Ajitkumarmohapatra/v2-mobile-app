import { BmHeaderLogo } from '@/components/ui/page/bm-header-logo';
import { fontFamilies } from '@/lib/theme';
import { Text, View } from 'react-native';

/** BM Design OTP success — `4960:19367` “You’re in!”. */
export function OtpSuccessView() {
  return (
    <View className="flex-1 items-center justify-center bg-text-on-accent px-space-16">
      <View className="items-center gap-[80px]">
        <BmHeaderLogo layout="hero" />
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
    </View>
  );
}
