import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cn } from '@/lib/utils';

export interface PageFooterProps {
  className?: string;
  children?: ReactNode;
}

export function PageFooter({ className, children }: PageFooterProps) {
  return (
    <SafeAreaView
      edges={['bottom']}
      className={cn(
        'relative flex w-full flex-col items-center justify-center gap-3 bg-bg-page py-3',
        className,
      )}
    >
      {children}
    </SafeAreaView>
  );
}
