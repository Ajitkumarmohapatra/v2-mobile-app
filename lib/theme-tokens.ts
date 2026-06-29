import { useColorScheme } from 'nativewind';

/**
 * Design-token constants for style props NativeWind classes can't drive
 * directly (placeholderTextColor, loader colors, etc.). Keep in sync with
 * `app/global.css` and `tailwind.config.js`.
 */

export interface ThemeColors {
  bg: { DEFAULT: string; muted: string };
  surface: { DEFAULT: string; muted: string };
  fg: { DEFAULT: string; muted: string; faint: string };
  border: { DEFAULT: string; soft: string; strong: string };
  primary: { DEFAULT: string; ink: string; soft: string };
  accent: { DEFAULT: string; strong: string; soft: string; ink: string };
  info: { DEFAULT: string; soft: string };
  success: { DEFAULT: string; soft: string };
  warning: { DEFAULT: string; soft: string };
  danger: { DEFAULT: string; soft: string };
}

export const lightColors: ThemeColors = {
  bg: { DEFAULT: '#FFFFFF', muted: '#F8F9F7' },
  surface: { DEFAULT: '#F3F5F1', muted: '#E7EBE3' },
  fg: { DEFAULT: '#262729', muted: '#687076', faint: '#94A3B8' },
  border: { DEFAULT: '#E5E7EB', soft: '#D7DED1', strong: '#BBC4B3' },
  primary: { DEFAULT: '#296600', ink: '#1E4A00', soft: '#EAF6DB' },
  accent: {
    DEFAULT: '#9FE870',
    strong: '#0D9488',
    soft: '#D7E2CD',
    ink: '#0F5132',
  },
  info: { DEFAULT: '#1570EF', soft: '#D4E6FF' },
  success: { DEFAULT: '#059669', soft: '#ECFDF3' },
  warning: { DEFAULT: '#FB923C', soft: '#FEF3C7' },
  danger: { DEFAULT: '#DC2626', soft: '#FEF2F2' },
};

export const darkColors: ThemeColors = {
  bg: { DEFAULT: '#0B0F0A', muted: '#10160F' },
  surface: { DEFAULT: '#141B13', muted: '#1B2418' },
  fg: { DEFAULT: '#F4F7F0', muted: '#B8C2AF', faint: '#7F8B78' },
  border: { DEFAULT: '#263021', soft: '#1D2619', strong: '#3A4733' },
  primary: { DEFAULT: '#7FD957', ink: '#DFFFD0', soft: '#18300F' },
  accent: {
    DEFAULT: '#9FE870',
    strong: '#5DD9C1',
    soft: '#22381A',
    ink: '#0B1F08',
  },
  info: { DEFAULT: '#60A5FA', soft: '#10243D' },
  success: { DEFAULT: '#34D399', soft: '#0F2E22' },
  warning: { DEFAULT: '#FDBA74', soft: '#3A2610' },
  danger: { DEFAULT: '#F87171', soft: '#3A1515' },
};

export type ThemeColorScheme = 'light' | 'dark' | null | undefined;

export function getThemeColors(colorScheme: ThemeColorScheme): ThemeColors {
  return colorScheme === 'dark' ? darkColors : lightColors;
}

export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme();
  return getThemeColors(colorScheme);
}

/**
 * Font size tokens for imperative RN style props (numeric, not classes).
 * Mirrors the `fontScale` in `tailwind.config.js`. Fonts (family) are not
 * defined here.
 */
export interface FontToken {
  fontSize: number;
  lineHeight: number;
}

export const fontSizes = {
  'display-lg': { fontSize: 27, lineHeight: 29.7 },
  'display-md': { fontSize: 23, lineHeight: 25.3 },
  'title-lg': { fontSize: 17, lineHeight: 21.25 },
  'title-md': { fontSize: 15, lineHeight: 18.75 },
  'body-lg': { fontSize: 13, lineHeight: 16.25 },
  'body-md': { fontSize: 12, lineHeight: 15 },
  'body-sm': { fontSize: 11, lineHeight: 13.75 },
  'label-md': { fontSize: 10, lineHeight: 13 },
  micro: { fontSize: 9, lineHeight: 11.5 },
} as const satisfies Record<string, FontToken>;

export type FontSizeToken = keyof typeof fontSizes;
