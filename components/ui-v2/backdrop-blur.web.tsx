import type { ReactNode } from 'react';
import { View } from 'react-native';

/**
 * Web build of {@link BackdropBlur}.
 *
 * `@react-native-community/blur` ships iOS and Android files only, and the
 * separate-window problem it solves does not exist on web — a CSS
 * `backdrop-filter` samples whatever is painted underneath. `expo-blur` is
 * deliberately not used here: it compiles to this same one line, and keeping it
 * installed put a second copy of Dimezis BlurView on the Android classpath,
 * which Gradle resolved over the one the native library was built against.
 */

export interface BackdropBlurProps {
  /** 0-100 strength, matching the native side. Callers skip rendering at `0`. */
  intensity: number;
  className?: string;
  children?: ReactNode;
}

/** Matches the native mapping, so one `intensity` reads the same everywhere. */
const toBlurPx = (intensity: number) =>
  Math.max(1, Math.min(25, Math.round(intensity * 0.25)));

export function BackdropBlur({
  intensity,
  className,
  children,
}: BackdropBlurProps) {
  return (
    <View
      accessibilityElementsHidden
      className={className}
      importantForAccessibility="no-hide-descendants"
      // Web-only CSS property — RN's style types do not model it.
      style={
        {
          backdropFilter: `blur(${toBlurPx(intensity)}px)`,
          WebkitBackdropFilter: `blur(${toBlurPx(intensity)}px)`,
        } as object
      }
    >
      {children}
    </View>
  );
}
