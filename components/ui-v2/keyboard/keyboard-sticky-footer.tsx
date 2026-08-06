import type { ReactNode } from 'react';
import { useKeyboardContext } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface KeyboardStickyFooterProps {
  children?: ReactNode;
}

export function KeyboardStickyFooter({ children }: KeyboardStickyFooterProps) {
  /*
    Straight off the context rather than `useReanimatedKeyboardAnimation`, which
    also calls `useResizeMode` — a native call on mount and a `setDefaultMode()`
    on unmount. The activity already declares `adjustResize` in the manifest, so
    that round trip changes nothing, and during a stack transition the outgoing
    screen's unmount lands *after* the incoming screen's mount and leaves the new
    screen in the default input mode.
  */
  const { reanimated } = useKeyboardContext();
  const { height, progress } = reanimated;
  const insets = useSafeAreaInsets();

  const animatedStyle = useAnimatedStyle(
    () => ({
      transform: [
        { translateY: height.value + progress.value * insets.bottom },
      ],
    }),
    [insets.bottom],
  );

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}
