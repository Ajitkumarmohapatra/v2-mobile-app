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
import { useKeyboardContext } from 'react-native-keyboard-controller';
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
  keyboardAware = true,
  bottomClearance = 'none',
  children,
}: PageProps) {
  const [footerHeight, setFooterHeight] = useState(0);
  const { reanimated } = useKeyboardContext();
  const keyboardTranslate = reanimated.height;

  useMissingKeyboardAwarenessWarning(keyboardAware);
  const onFooterLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (keyboardTranslate.value !== 0) return;
      const next = Math.round(event.nativeEvent.layout.height);
      setFooterHeight((current) => (current === next ? current : next));
    },
    [keyboardTranslate],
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
        {footer && keyboardAware ? (
          <KeyboardStickyFooter>
            <View onLayout={onFooterLayout}>{footer}</View>
          </KeyboardStickyFooter>
        ) : (
          footer
        )}
      </View>
    </SafeAreaView>
  );
}
