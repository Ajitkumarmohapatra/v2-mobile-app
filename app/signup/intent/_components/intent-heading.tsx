import { fontFamilies } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `4960:18553` — Intent screen heading. */
export function IntentHeading({ className }: { className?: string }) {
  return (
    <View className={cn(className)}>
      <Text
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 32,
          lineHeight: 38.4,
        }}
      >
        <Text className="text-text-primary">Pick your </Text>
        <Text className="text-brand-secondary" style={{ fontStyle: 'italic' }}>
          starting point
        </Text>
      </Text>
    </View>
  );
}
