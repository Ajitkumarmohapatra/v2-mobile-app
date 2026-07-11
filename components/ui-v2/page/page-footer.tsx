import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cn } from '@/lib/utils';

export interface PageFooterProps {
  className?: string;
  children?: ReactNode;
}

/**
 * Pinned page footer. Consumes only the bottom safe-area inset so its content
 * always clears the Android system nav bar (`◁ ○ ▢`) and the iOS home
 * indicator — the library applies the inset padding, no manual `style`.
 */
export function PageFooter({ className, children }: PageFooterProps) {
  return (
    <SafeAreaView
      edges={['bottom']}
      className={cn(
        'relative flex w-full flex-col bg-bg-page px-space-16 py-space-12',
        className,
      )}
    >
      {children}
    </SafeAreaView>
  );
}
