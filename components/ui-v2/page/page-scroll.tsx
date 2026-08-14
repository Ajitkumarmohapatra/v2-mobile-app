import {
  KeyboardAwareScrollView,
  useMissingKeyboardAwarenessWarning,
} from '@/components/ui-v2/keyboard';
import { cn } from '@/lib/utils';
import { useCallback, type ReactNode, type RefObject } from 'react';
import { ScrollView, View } from 'react-native';

export interface PageScrollProps {
  /** Classes for the scroll content container (padding, gap, …). */
  contentClassName?: string;
  /** Default `true`. When false the body is a static (non-scrolling) column. */
  scrollable?: boolean;
  keyboardAware?: boolean;
  /** Extra body clearance for an overlay that sits above the screen frame. */
  bottomClearance?: 'none' | 'navigation';
  /** Gap the keyboard-aware scroller keeps below the focused input. */
  bottomOffset?: number;
  /**
   * Receives the scroll view so a screen can scroll itself to a section.
   * Stays `null` while `scrollable` is false — there is nothing to scroll.
   */
  scrollRef?: RefObject<ScrollView | null>;
  children?: ReactNode;
}

/**
 * A page body — the scrolling (or static) column between a header and a
 * footer, without a frame of its own.
 *
 * {@link Page} composes this with {@link PageFrame}; use it directly only when
 * something else already owns the frame, as the home shell does for its three
 * dashboards.
 */
export function PageScroll({
  contentClassName,
  scrollable = true,
  keyboardAware = true,
  bottomClearance = 'none',
  bottomOffset = 0,
  scrollRef,
  children,
}: PageScrollProps) {
  useMissingKeyboardAwarenessWarning(
    !keyboardAware ? 'not-aware' : !scrollable ? 'not-scrollable' : null,
  );

  // A callback ref, not the caller's object: the keyboard-aware scroll view's
  // ref type is a superset of `ScrollView`, and only a callback lets the same
  // caller ref serve both branches without a cast.
  const attachScroll = useCallback(
    (node: ScrollView | null) => {
      if (scrollRef) scrollRef.current = node;
    },
    [scrollRef],
  );

  if (!scrollable) {
    return (
      <View
        className={cn(
          'mx-auto min-h-0 w-full flex-1 flex-col px-4',
          bottomClearance === 'navigation' && 'pb-bottom-nav',
          contentClassName,
        )}
      >
        {children}
      </View>
    );
  }

  const bodyClassName = cn(
    'flex grow flex-col px-4',
    bottomClearance === 'navigation' && 'pb-bottom-nav',
    contentClassName,
  );

  return keyboardAware ? (
    <KeyboardAwareScrollView
      automaticallyAdjustKeyboardInsets={false}
      bottomOffset={bottomOffset}
      className="min-h-0 w-full flex-1"
      contentContainerClassName={bodyClassName}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      ref={attachScroll}
      showsVerticalScrollIndicator={true}
    >
      {children}
    </KeyboardAwareScrollView>
  ) : (
    <ScrollView
      automaticallyAdjustKeyboardInsets={false}
      className="min-h-0 w-full flex-1"
      contentContainerClassName={bodyClassName}
      keyboardShouldPersistTaps="handled"
      ref={attachScroll}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}
