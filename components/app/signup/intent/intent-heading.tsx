import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `4960:18553` — Intent screen heading. */
export function IntentHeading({ className }: { className?: string }) {
  return (
    <View className={cn('mx-auto w-full max-w-[358px]', className)}>
      <Text
        className={cn(
          textStyleClassName(mobileTextStyles.h1),
          'font-helvetica-bold text-text-primary',
        )}
      >
        Pick your{' '}
        <Text className="font-helvetica-bold italic text-brand-secondary">
          starting point
        </Text>
      </Text>
    </View>
  );
}
