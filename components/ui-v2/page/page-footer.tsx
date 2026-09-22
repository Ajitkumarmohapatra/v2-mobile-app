import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { View } from 'react-native';

export interface PageFooterProps {
  className?: string;
  children?: ReactNode;
}

export function PageFooter({ className, children }: PageFooterProps) {
  return (
    <View className="w-full overflow-hidden">
      <View
        className={cn(
          'relative m-0 -mb-px flex h-fit w-full flex-col items-center justify-center gap-3 rounded-t-large-card bg-bg-page p-0 px-page-gutter py-4 compact:px-page-gutter-compact wide:px-page-gutter-wide',
          className,
        )}
      >
        {children}
      </View>
    </View>
  );
}

PageFooter.pageSlot = 'footer' as const;
