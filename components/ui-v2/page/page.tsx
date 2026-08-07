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
/** Breathing room between the focused input's caret and the footer above it. */
const FOCUSED_INPUT_GAP = 16;

/** Reads the slot tag `PageHeader` / `PageFooter` stamp on themselves. */
function pageSlotOf(type: unknown): 'header' | 'footer' | null {
  if (typeof type !== 'function' && typeof type !== 'object') return null;
  const slot = (type as { pageSlot?: unknown } | null)?.pageSlot;
  return slot === 'header' || slot === 'footer' ? slot : null;
}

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
  keyboardAware = true,
  bottomClearance = 'none',
  children,
}: PageProps) {
  const [footerHeight, setFooterHeight] = useState(0);

  useMissingKeyboardAwarenessWarning(keyboardAware);

  const onFooterLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    setFooterHeight((current) => (next > current ? next : current));
  }, []);

  let header: ReactNode = null;
  let footer: ReactNode = null;
  const body: ReactNode[] = [];

  Children.forEach(children, (child) => {
    const slot = isValidElement(child) ? pageSlotOf(child.type) : null;
    if (slot === 'header') {
      header = child;
    } else if (slot === 'footer') {
      footer = child;
    } else {
      body.push(child);
    }
  });

  const bodyClassName = cn(
    'flex grow flex-col p-4',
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
      <View className="mx-auto w-full max-w-readable flex-1 flex-col p-0">
        {header}
        {scrollable ? (
          scrollBody
        ) : (
          <View
            className={cn(
              'mx-auto min-h-0 w-full flex-1 flex-col p-4',
              bottomClearance === 'navigation' && 'pb-bottom-nav',
              contentClassName,
            )}
          >
            {body}
          </View>
        )}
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
