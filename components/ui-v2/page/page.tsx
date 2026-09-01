import {
  KeyboardStickyFooter,
  useKeyboardTransition,
} from '@/components/ui-v2/keyboard';
import { PageFrame } from '@/components/ui-v2/page/page-frame';
import { PageScroll } from '@/components/ui-v2/page/page-scroll';
import { cn } from '@/lib/utils';
import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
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
  scrollRef?: RefObject<ScrollView | null>;
  children?: ReactNode;
}

export function Page({
  className,
  contentClassName,
  scrollable = true,
  keyboardAware = true,
  bottomClearance = 'none',
  scrollRef,
  children,
}: PageProps) {
  const keyboard = useKeyboardTransition();
  const [footerHeight, setFooterHeight] = useState(0);
  const measuredFooterHeight = useRef(0);

  const commitFooterHeight = useCallback((keyboardVisible: boolean) => {
    setFooterHeight((current) => {
      const next = keyboardVisible
        ? Math.max(current, measuredFooterHeight.current)
        : measuredFooterHeight.current;
      return next === current ? current : next;
    });
  }, []);

  const onFooterLayout = useCallback(
    (event: LayoutChangeEvent) => {
      measuredFooterHeight.current = Math.round(
        event.nativeEvent.layout.height,
      );
      if (keyboard.moving) return;
      commitFooterHeight(keyboard.visible);
    },
    [commitFooterHeight, keyboard.moving, keyboard.visible],
  );

  useEffect(() => {
    if (keyboard.moving) return;
    commitFooterHeight(keyboard.visible);
  }, [commitFooterHeight, keyboard.moving, keyboard.visible]);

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

  return (
    <PageFrame className={className}>
      {header}
      <PageScroll
        bottomClearance={bottomClearance}
        bottomOffset={footerHeight + FOCUSED_INPUT_GAP}
        contentClassName={cn('pt-4', contentClassName)}
        keyboardAware={keyboardAware}
        scrollRef={scrollRef}
        scrollable={scrollable}
      >
        {body}
      </PageScroll>
      {footer && keyboardAware ? (
        <View onLayout={onFooterLayout}>
          <KeyboardStickyFooter>{footer}</KeyboardStickyFooter>
        </View>
      ) : (
        footer
      )}
    </PageFrame>
  );
}
