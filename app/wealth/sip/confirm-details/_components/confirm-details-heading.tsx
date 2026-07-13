import { fontFamilies } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `5674:21451` — manual PAN entry when auto-fetch fails. */
export function ConfirmDetailsHeading({ className }: { className?: string }) {
  return (
    <View className={cn('gap-space-8', className)}>
      <Text
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 32,
          lineHeight: 38.4,
        }}
      >
        <Text className="text-text-primary">Enter details </Text>
        <Text className="text-brand-secondary">manually</Text>
      </Text>
    </View>
  );
}
