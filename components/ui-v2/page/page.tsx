import {
  Children,
  isValidElement,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {
  KeyboardAwareScrollView,
  KeyboardStickyView,
} from '@/components/ui-v2/keyboard';
import { cn } from '@/lib/utils';

import { PageFooter } from './page-footer';
import { PageHeader } from './page-header';

/** Breathing room between the focused input's caret and the footer above it. */
const FOCUSED_INPUT_GAP = 16;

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
 *
 * Keyboard handling is built in, so every screen gets it without opting in:
 *  - the body scrolls the focused input clear of the *footer*, not merely clear
 *    of the keyboard — hence `bottomOffset` tracks the measured footer height;
 *  - the footer rides the keyboard up and lands flush on its top edge.
 */
export function Page({
  className,
  contentClassName,
  scrollable = true,
  bottomClearance = 'none',
  children,
}: PageProps) {
  const insets = useSafeAreaInsets();
  const [footerHeight, setFooterHeight] = useState(0);

  // The frame's bottom inset sits below the footer and outside the sticky
  // transform, so it has to be added back — otherwise the footer stops short of
  // the keyboard by exactly that much. Dead space once the keyboard covers it.
  const stickyOffset = useMemo(
    () => ({ closed: 0, opened: insets.bottom }),
    [insets.bottom],
  );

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

  const onFooterLayout = (event: LayoutChangeEvent) => {
    setFooterHeight(event.nativeEvent.layout.height);
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      className={cn('relative flex-1 bg-bg-page', className)}
    >
      <View className="mx-auto w-full max-w-readable flex-1 flex-col gap-section px-page-gutter compact:px-page-gutter-compact wide:px-page-gutter-wide">
        {header}
        {scrollable ? (
          <KeyboardAwareScrollView
            bottomOffset={footerHeight + FOCUSED_INPUT_GAP}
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
          </KeyboardAwareScrollView>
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
        {footer ? (
          <KeyboardStickyView offset={stickyOffset} onLayout={onFooterLayout}>
            {footer}
          </KeyboardStickyView>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
