import { cn } from '@/lib/cn';
import { fontFamilies } from '@/lib/theme-tokens';
import { Text, View } from 'react-native';

export interface IntentHeadingProps {
  className?: string;
}

/** BM Design `4960:18553` — two-line Denton heading on Intent screen. */
export function IntentHeading({ className }: IntentHeadingProps) {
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
        <Text
          className="text-brand-secondary"
          style={{ fontStyle: 'italic' }}
        >
          starting point
        </Text>
      </Text>
    </View>
  );
}
