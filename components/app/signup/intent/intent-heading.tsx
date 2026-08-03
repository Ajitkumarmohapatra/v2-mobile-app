import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `4960:18553` — Intent screen heading. */
export function IntentHeading({ className }: { className?: string }) {
  return (
    <View className={cn('w-full', className)}>
      <Text className="font-helvetica-bold text-mobile-heading-1 leading-120 text-text-primary">
        Pick your{' '}
        <Text className="font-helvetica-bold text-brand-secondary">
          starting point
        </Text>
      </Text>
    </View>
  );
}
