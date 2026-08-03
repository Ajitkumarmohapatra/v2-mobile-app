import { PageHeading } from '@/components/ui-v2/page';
import { cn } from '@/lib/utils';
import { View } from 'react-native';

/** BM Design `4960:18553` — Intent screen heading. */
export function IntentHeading({ className }: { className?: string }) {
  return (
    <View className={cn('w-full', className)}>
      <PageHeading highlightedText="starting point" leadingText="Pick your " />
    </View>
  );
}
