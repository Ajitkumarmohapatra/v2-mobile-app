import { useThemeColors } from '@/lib/theme';
import { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

const SIZE = 40;

const TRACK_PATH =
  'M40 20C40 31.0457 31.0457 40 20 40C8.95431 40 0 31.0457 0 20C0 8.95431 8.95431 0 20 0C31.0457 0 40 8.95431 40 20ZM2 20C2 29.9411 10.0589 38 20 38C29.9411 38 38 29.9411 38 20C38 10.0589 29.9411 2 20 2C10.0589 2 2 10.0589 2 20Z';

const ARC_PATH =
  'M40 20C40 22.6264 39.4827 25.2272 38.4776 27.6537C37.4725 30.0802 35.9993 32.285 34.1421 34.1421C32.285 35.9993 30.0802 37.4725 27.6537 38.4776C25.2272 39.4827 22.6264 40 20 40L20 38C22.3638 38 24.7044 37.5344 26.8883 36.6298C29.0722 35.7252 31.0565 34.3994 32.7279 32.7279C34.3994 31.0565 35.7252 29.0722 36.6298 26.8883C37.5344 24.7044 38 22.3638 38 20H40Z';

/** BM Design verifying ring (`5176:235801`). */
export function BankVerifyingSpinner() {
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
    <Animated.View
      accessibilityRole="progressbar"
      className="size-10"
      style={spinnerStyle}
    >
      <Svg
        fill="none"
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width={SIZE}
      >
        <Path d={TRACK_PATH} fill={colors.border.input} />
        <Path d={ARC_PATH} fill={colors.brand.decorative} />
      </Svg>
    </Animated.View>
  );
}
