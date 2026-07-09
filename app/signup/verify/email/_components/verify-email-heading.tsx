import { fontFamilies } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `4960:23760` — Verify email heading. */
export function VerifyEmailHeading({ className }: { className?: string }) {
  return (
    <View className={cn('gap-space-8', className)}>
      <Text
        style={{
          fontFamily: fontFamilies.denton.medium,
          fontSize: 32,
          lineHeight: 38.4,
        }}
      >
        <Text className="text-text-primary">Verify your </Text>
        <Text className="text-brand-secondary" style={{ fontStyle: 'italic' }}>
          email
        </Text>
      </Text>
    </View>
  );
}
