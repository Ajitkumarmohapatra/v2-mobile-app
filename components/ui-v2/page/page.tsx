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
  children,
}: PageProps) {
  let header: ReactNode = null;
  let footer: ReactNode = null;
  const body: ReactNode[] = [];

  // Split composed children into fixed header/footer vs. scrollable body so the
  // exact `<Page><PageHeader/>…<PageFooter/></Page>` markup Just Works.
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
      edges={['top', 'left', 'right']}
      className={cn('relative flex flex-1 flex-col bg-bg-page', className)}
    >
      {header}
      {scrollable ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName={cn('flex flex-col', contentClassName)}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {body}
        </ScrollView>
      ) : (
        <View className={cn('flex flex-1 flex-col', contentClassName)}>
          {body}
        </View>
      )}
      {footer}
    </SafeAreaView>
  );
}
