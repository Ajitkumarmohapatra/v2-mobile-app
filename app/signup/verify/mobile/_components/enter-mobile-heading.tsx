import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

/** BM Design `5298:23446` — Mobile/Heading 1 (32px bold, two lines). */
export function EnterMobileHeading({ className }: { className?: string }) {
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
      <Text className={h1}>Enter aadhar-linked</Text>
      <Text className={h1Accent}>mobile number</Text>
    </View>
  );
}
