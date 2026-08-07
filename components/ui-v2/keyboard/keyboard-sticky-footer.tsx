import type { ReactNode } from 'react';
import { useKeyboardContext } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface KeyboardStickyFooterProps {
  children?: ReactNode;
}

export function KeyboardStickyFooter({ children }: KeyboardStickyFooterProps) {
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
