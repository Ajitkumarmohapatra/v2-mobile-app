import { cn } from '@/lib/utils';
import { Text, View } from 'react-native';

export type PanDetailsHeadingVariant = 'enter' | 'manual' | 'confirm';

const HEADING_CLASS =
  'font-mulish-bold text-mobile-heading-1 leading-[120%] text-text-primary';

export function PanDetailsHeading({
  variant,
  className,
}: {
  variant: PanDetailsHeadingVariant;
  className?: string;
}) {
  return (
    <View className={cn('gap-space-8', className)}>
      <Text className={HEADING_CLASS}>
        <Text className="text-text-primary">Enter your </Text>
        <Text className="text-brand-secondary">PAN details</Text>
      </Text>
    </View>
  );
}
