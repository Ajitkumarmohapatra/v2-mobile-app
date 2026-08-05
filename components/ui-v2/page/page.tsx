import { Children, isValidElement, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cn } from '@/lib/utils';

import { PageFooter } from './page-footer';
import { PageHeader } from './page-header';

export interface PageProps {
  /** Outer container classes. */
  className?: string;
  /** Classes for the scroll content container (padding, gap, …). */
  contentClassName?: string;
  /** Default `true`. When false the body is a static (non-scrolling) column. */
  scrollable?: boolean;
  /** Extra body clearance for an overlay that sits above the screen frame. */
  bottomClearance?: 'none' | 'navigation';
  children?: ReactNode;
}

/**
 * Screen frame: safe-area top + horizontal insets, a fixed {@link PageHeader}
 * and {@link PageFooter} pulled out of the flow, and everything else in a
 * scrollable body. The footer owns the bottom inset (Android nav bar safe).
 */
export function Page({
  className,
  contentClassName,
  scrollable = true,
  bottomClearance = 'none',
  children,
}: PageProps) {
  let header: ReactNode = null;
  let footer: ReactNode = null;
  const body: ReactNode[] = [];

  Children.forEach(children, (child) => {
    if (isValidElement(child) && child.type === PageHeader) {
      header = child;
    } else if (isValidElement(child) && child.type === PageFooter) {
      footer = child;
    } else {
      body.push(child);
    }
  });

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      className={cn('relative flex-1 bg-bg-page', className)}
    >
      <View className="mx-auto w-full max-w-readable flex-1 flex-col gap-section px-page-gutter compact:px-page-gutter-compact wide:px-page-gutter-wide">
        {header}
        {scrollable ? (
          <ScrollView
            className="min-h-0 w-full flex-1"
            contentContainerClassName={cn(
              'flex grow flex-col',
              bottomClearance === 'navigation' && 'pb-bottom-nav',
              contentClassName,
            )}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {body}
          </ScrollView>
        ) : (
          <View
            className={cn(
              'min-h-0 w-full flex-1 flex-col',
              bottomClearance === 'navigation' && 'pb-bottom-nav',
              contentClassName,
            )}
          >
            {body}
          </View>
        )}
        {footer}
      </View>
    </SafeAreaView>
  );
}
