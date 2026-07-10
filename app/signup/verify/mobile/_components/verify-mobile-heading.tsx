import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `4960:19411` — Mobile/Heading 1, two lines, no italic. */
export function VerifyMobileHeading({ className }: { className?: string }) {
  const h1 = cn(
    'font-mulish-bold text-mobile-heading-1 leading-[1.2]',
    'text-text-primary',
  );
  const h1Accent = cn(
    'font-mulish-bold text-mobile-heading-1 leading-[1.2]',
    'text-brand-secondary',
  );

  return (
    <View className={cn('w-full', className)}>
      <Text className={h1}>Verify your</Text>
      <Text className={h1Accent}>mobile number</Text>
    </View>
  );
}
