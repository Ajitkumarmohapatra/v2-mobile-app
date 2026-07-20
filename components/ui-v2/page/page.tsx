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
      edges={['top', 'bottom', 'left', 'right', 'bottom']}
      className={cn('relative h-screen w-full bg-bg-page', className)}
    >
      <View className="h-full w-full flex-col gap-6 px-4">
        {header}
        {scrollable ? (
          <ScrollView
            className="w-full shrink grow"
            contentContainerClassName={cn(
              'flex flex-col grow',
              contentClassName,
            )}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {body}
          </ScrollView>
        ) : (
          <View className={cn('w-full shrink grow flex-col', contentClassName)}>
            {body}
          </View>
        )}
        {footer}
      </View>
    </SafeAreaView>
  );
}
