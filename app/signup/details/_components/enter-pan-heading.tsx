import { fontFamilies } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `4960:23046` — Enter PAN heading. */
export function EnterPanHeading({ className }: { className?: string }) {
  return (
    <View className={cn('gap-space-8', className)}>
      <Text
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 32,
          lineHeight: 38.4,
        }}
      >
        <Text className="text-text-primary">Enter your </Text>
        <Text className="text-brand-secondary" style={{ fontStyle: 'italic' }}>
          PAN
        </Text>
      </Text>
    </View>
  );
}
