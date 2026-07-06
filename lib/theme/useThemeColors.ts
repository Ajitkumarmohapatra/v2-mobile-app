import { useColorScheme } from 'nativewind';
import { getThemeColors, type ThemeColors } from './theme-tokens';

/**
 * Active theme's color tokens for imperative RN style props NativeWind classes
 * can't drive (placeholderTextColor, loader colors, etc.).
 *
 * Kept separate from `theme-tokens.ts` so that file stays Node-safe for the
 * tailwind build (this module imports NativeWind).
 */
export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme();
  return getThemeColors(colorScheme);
}
