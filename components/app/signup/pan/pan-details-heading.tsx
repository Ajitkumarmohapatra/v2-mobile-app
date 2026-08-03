import { PageHeading } from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';
import { View } from 'react-native';

export type PanDetailsHeadingVariant = 'enter' | 'manual' | 'confirm';

export function PanDetailsHeading({
  variant,
  className,
}: {
  variant: PanDetailsHeadingVariant;
  className?: string;
}) {
  return (
    <View className={cn('gap-space-8', className)}>
      <PageHeading highlightedText="PAN details" leadingText="Enter your " />
    </View>
  );
}
