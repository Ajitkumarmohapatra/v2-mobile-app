import { cn } from '@/lib/cn';
import { fontFamilies } from '@/lib/theme-tokens';
import { Text, View } from 'react-native';

export interface EnterMobileHeadingProps {
  className?: string;
}

/** BM Design `4960:20730` — two-line Denton heading on Enter Mobile. */
export function EnterMobileHeading({ className }: EnterMobileHeadingProps) {
  return (
    <View className={cn(className)}>
      <Text
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 36,
          lineHeight: 43.2,
        }}
      >
        <Text className="text-text-primary">{`Enter aadhar-linked `}</Text>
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
