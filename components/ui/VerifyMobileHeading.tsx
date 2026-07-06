import { fontFamilies } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export interface VerifyMobileHeadingProps {
  className?: string;
}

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
        <Text className="text-brand-secondary" style={{ fontStyle: 'italic' }}>
          mobile number
        </Text>
      </Text>
    </View>
  );
}
