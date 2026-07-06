import { cn } from '@/lib/cn';
import { fontFamilies } from '@/lib/theme-tokens';
import { Text, View } from 'react-native';

export interface VerifyMobileHeadingProps {
  className?: string;
}

/** BM Design `4960:19412` — two-line Denton heading on Verify Mobile OTP. */
export function VerifyMobileHeading({ className }: VerifyMobileHeadingProps) {
  return (
    <View className={cn(className)}>
      <Text
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 36,
          lineHeight: 43.2,
        }}
      >
        <Text className="text-text-primary">Verify your</Text>
        {'\n'}
        <Text
          className="text-brand-secondary"
          style={{ fontStyle: 'italic' }}
        >
          mobile number
        </Text>
      </Text>
    </View>
  );
}
