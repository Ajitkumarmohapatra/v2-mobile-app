import { BmHeaderLogo } from '@/components/ui/page/bm-header-logo';
import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export interface SplashScreenProps {
  tagline?: string;
  className?: string;
}

/** BM Design splash — centered BlinkMoney mark on page background. */
export function SplashScreen({
  tagline = 'Grow wealth. Borrow smart.',
  className,
}: SplashScreenProps) {
  return (
    <View
      className={cn(
        'flex-1 items-center justify-center bg-bg-page px-space-16',
        className,
      )}
    >
      <BmHeaderLogo size="mark" />
      <Text
        className={cn(
          'mt-space-16 text-center',
          textStyleClassName(mobileTextStyles.body, {
            colorClass: 'text-text-secondary',
          }),
        )}
      >
        {tagline}
      </Text>
    </View>
  );
}
