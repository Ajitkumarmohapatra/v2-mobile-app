import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `4960:18553` — Intent screen heading. */
export function IntentHeading({ className }: { className?: string }) {
  return (
    <View className={cn('mx-auto w-full max-w-[358px]', className)}>
      <Text
        className={cn(
          'font-helvetica-medium text-mobile-heading-1 leading-[32px]',
          'font-helvetica-bold text-text-primary',
        )}
      >
        Pick your{' '}
        <Text className="font-helvetica-bold-italic text-brand-secondary">
          starting point
        </Text>
      </Text>
    </View>
  );
}
