import { fontFamilies } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `4960:20730` — Enter Mobile heading. */
export function EnterMobileHeading({ className }: { className?: string }) {
  return (
    <View className={cn(className)}>
      <Text
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 36,
          lineHeight: 43.2,
        }}
      >
        <Text className="text-text-primary">{`Enter aadhar-linked`}</Text>
        {'\n'}
        <Text className="text-brand-secondary" style={{ fontStyle: 'italic' }}>
          mobile number
        </Text>
      </Text>
    </View>
  );
}
