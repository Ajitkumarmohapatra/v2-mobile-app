import {
  KeyboardAwareScrollView,
  KeyboardStickyFooter,
  useMissingKeyboardAwarenessWarning,
} from '@/components/ui-v2/keyboard';
import { cn } from '@/lib/utils';
import {
  Children,
  isValidElement,
  useCallback,
  useState,
  type ReactNode,
} from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  keyboardAware?: boolean;
  /** Extra body clearance for an overlay that sits above the screen frame. */
  bottomClearance?: 'none' | 'navigation';
  children?: ReactNode;
}

export function Page({
  className,
  contentClassName,
  scrollable = true,
  keyboardAware = false,
  bottomClearance = 'none',
  children,
}: PageProps) {
  const [footerHeight, setFooterHeight] = useState(0);

  useMissingKeyboardAwarenessWarning(keyboardAware);

  /*
    Clearance the scroller keeps between the focused input and the keyboard. The
    footer rides the keyboard's top edge, so the input has to clear the footer,
    not just the keyboard.

    Latched to the tallest footer this screen has drawn, and never lowered.
    `bottomOffset` is not an inert prop: `KeyboardAwareScrollView` answers every
    change to it with an animated `scrollTo` and a re-registration of its native
    keyboard handlers. A footer that resizes with its own content — a CTA label
    carrying the live amount wraps to a second line and back as the user types —
    would fire that scroll into the middle of the keyboard transition, which is
    already driving the same scroll offset frame by frame. Two writers on one
    offset is what made the screen bounce for the length of the animation.

    Growing only means the value settles within the first frames after mount and
    is then fixed for the screen's life. The cost is a few pixels of spare
    clearance if a footer later shrinks; the alternative is a scroll animation
    landing mid-transition.
  */
  const onFooterLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    setFooterHeight((current) => (next > current ? next : current));
  }, []);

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

  const bodyClassName = cn(
    'flex grow flex-col',
    bottomClearance === 'navigation' && 'pb-bottom-nav',
    contentClassName,
  );

  const scrollBody = keyboardAware ? (
    <KeyboardAwareScrollView
      bottomOffset={footerHeight + FOCUSED_INPUT_GAP}
      className="min-h-0 w-full flex-1"
      contentContainerClassName={bodyClassName}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {body}
    </KeyboardAwareScrollView>
  ) : (
    <ScrollView
      className="min-h-0 w-full flex-1"
      contentContainerClassName={bodyClassName}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {body}
    </ScrollView>
  );

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      className={cn('relative flex-1 bg-bg-page', className)}
    >
      <View className="mx-auto w-full max-w-readable flex-1 flex-col gap-section px-page-gutter compact:px-page-gutter-compact wide:px-page-gutter-wide">
        {header}
        {scrollable ? (
          scrollBody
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
        {/* Measured from the static wrapper, not from inside the sticky one:
            the wrapper holds the footer's place in the column and is never
            touched by the keyboard transform, so the height it reports is the
            footer's own and can never arrive mid-slide. */}
        {footer && keyboardAware ? (
          <View onLayout={onFooterLayout}>
            <KeyboardStickyFooter>{footer}</KeyboardStickyFooter>
          </View>
        ) : (
          footer
        )}
      </View>
    </SafeAreaView>
  );
}
