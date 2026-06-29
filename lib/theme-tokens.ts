import { useColorScheme } from 'nativewind';

/**
 * Theme tokens consumed by both NativeWind classes and imperative styling.
 * Extend the palette here; keep it the single source of brand colors.
 */

export interface ThemeColors {
  background: string;
  foreground: string;
  primary: string;
  accent: string;
  muted: string;
  border: string;
}

export const lightColors: ThemeColors = {
  background: '#FFFFFF',
  foreground: '#0B0F0A',
  primary: '#296600',
  accent: '#A8E063',
  muted: '#6B7280',
  border: '#E5E7EB',
};

export const darkColors: ThemeColors = {
  background: '#0B0F0A',
  foreground: '#F9FAFB',
  primary: '#A8E063',
  accent: '#296600',
  muted: '#9CA3AF',
  border: '#1F2937',
};

export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme();
  return colorScheme === 'dark' ? darkColors : lightColors;
}
