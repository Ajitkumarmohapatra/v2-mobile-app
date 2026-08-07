import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useThemeColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** The ring's own coordinate space; `size` scales it. */
const VIEWBOX = 64;

const TRACK_PATH =
  'M59 29.5C59 45.7924 45.7924 59 29.5 59C13.2076 59 0 45.7924 0 29.5C0 13.2076 13.2076 0 29.5 0C45.7924 0 59 13.2076 59 29.5ZM2.95 29.5C2.95 44.1632 14.8368 56.05 29.5 56.05C44.1632 56.05 56.05 44.1632 56.05 29.5C56.05 14.8368 44.1632 2.95 29.5 2.95C14.8368 2.95 2.95 14.8368 2.95 29.5Z';

const ARC_PATH =
  'M59 29.5C59 33.374 58.237 37.2101 56.7544 40.7892C55.2719 44.3683 53.099 47.6203 50.3596 50.3597C47.6203 53.099 44.3683 55.2719 40.7892 56.7544C37.2101 58.237 33.374 59 29.5 59L29.5 56.05C32.9866 56.05 36.439 55.3633 39.6602 54.029C42.8814 52.6947 45.8083 50.7391 48.2737 48.2737C50.7391 45.8083 52.6947 42.8814 54.029 39.6602C55.3633 36.4391 56.05 32.9866 56.05 29.5H59Z';

export interface LoadingSpinnerProps {
  /** px — outer diameter. Default `64`. */
  size?: number;
  /** Announced while the spinner is on screen. */
  accessibilityLabel?: string;
  className?: string;
}

/**
 * BM Design loading ring (`5174:235778`).
 *
 * The interstitial-sized spinner: use it where a whole screen is waiting on
 * something, not inside a control (`Button status="loading"` covers that).
 */
export function LoadingSpinner({
  size = 64,
  accessibilityLabel = 'Loading',
  className,
}: LoadingSpinnerProps) {
  const colors = useThemeColors();
  const spin = useSharedValue(0);

  useEffect(() => {
    spin.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.linear }),
      -1,
      false,
    );
  }, [spin]);

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="progressbar"
      className={cn('shrink-0', className)}
      style={{ width: size, height: size }}
    >
      <Animated.View style={[{ width: size, height: size }, spinnerStyle]}>
        <Svg
          fill="none"
          height={size}
          viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
          width={size}
        >
          <Path d={TRACK_PATH} fill={colors.border.input} />
          <Path d={ARC_PATH} fill={colors.brand.decorative} />
        </Svg>
      </Animated.View>
    </View>
  );
}
