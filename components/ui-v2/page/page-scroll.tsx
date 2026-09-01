import {
  KeyboardAwareScrollView,
  useMissingKeyboardAwarenessWarning,
} from '@/components/ui-v2/keyboard';
import { cn } from '@/lib/utils';
import { useCallback, type ReactNode, type RefObject } from 'react';
import { ScrollView, View } from 'react-native';

export interface PageScrollProps {
  contentClassName?: string;
  scrollable?: boolean;
  keyboardAware?: boolean;
  bottomClearance?: 'none' | 'navigation';
  bottomOffset?: number;
  scrollRef?: RefObject<ScrollView | null>;
  children?: ReactNode;
}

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
