import { BlurView as CommunityBlurView } from '@react-native-community/blur';
import { cssInterop } from 'nativewind';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';

/**
 * Full-screen blur layer for modal backdrops.
 *
 * The previous `expo-blur` layer blurred only what shared its own window.
 * Inside a React Native `Modal` — a separate window on both platforms — that is
 * nothing at all, so the layer rendered clear and the backdrop looked flat.
 * This library's Android view instead resolves the blur source from the
 * *activity's* decor view, so the app screen behind the modal is sampled.
 *
 * `expo-blur` is uninstalled rather than merely unused: it bundled Dimezis
 * BlurView 3.1.0 against this library's 2.0.4, and Gradle resolving the higher
 * one crashed every blur with `NoSuchMethodError: setupWith`.
 *
 * Intensity keeps the familiar 0-100 scale and is converted here, so callers
 * pass one number across the native and web implementations.
 */

cssInterop(CommunityBlurView, { className: 'style' });

/**
 * Android caps its blur radius at 25 and derives it as `blurAmount * 0.8`, so
 * anything past ~31 is discarded. Keep both platforms inside that band.
 */
const MAX_BLUR_AMOUNT = 25;

const toBlurAmount = (intensity: number) =>
  Math.max(1, Math.min(MAX_BLUR_AMOUNT, Math.round(intensity * 0.25)));

export interface BackdropBlurProps {
  /** `expo-blur`-style 0-100 strength. Callers skip rendering at `0`. */
  intensity: number;
  className?: string;
  children?: ReactNode;
}

export function BackdropBlur({
  intensity,
  className,
  children,
}: BackdropBlurProps) {
  return (
    <CommunityBlurView
      accessibilityElementsHidden
      blurAmount={toBlurAmount(intensity)}
      blurType="dark"
      className={className}
      importantForAccessibility="no-hide-descendants"
      // The dimming is the caller's scrim, not the library's default overlay —
      // Android otherwise paints its own near-opaque wash over the blur.
      {...(Platform.OS === 'android' ? { overlayColor: 'transparent' } : null)}
      // Shown verbatim when "Reduce Transparency" is on, where iOS draws no blur.
      reducedTransparencyFallbackColor="rgba(0,0,0,0.6)"
    >
      {children}
    </CommunityBlurView>
  );
}
