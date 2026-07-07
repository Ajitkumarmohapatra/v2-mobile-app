import { fontFamilies } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `4960:19412` — Verify Mobile OTP heading. */
export function VerifyMobileHeading({ className }: { className?: string }) {
  return (
    <View className={cn(className)}>
      <Text
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 32,
          lineHeight: 38.4,
        }}
      >
        <Text className="text-text-primary">Verify your</Text>
        {'\n'}
        <Text className="text-brand-secondary" style={{ fontStyle: 'italic' }}>
          mobile number
        </Text>
      </Text>
    </View>
  );
}
