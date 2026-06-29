import { useColorScheme } from 'nativewind';

/**
 * Design-token constants for style props NativeWind classes can't drive
 * directly (placeholderTextColor, loader colors, etc.). Keep in sync with
 * `app/global.css` and `tailwind.config.js`.
 */

export interface ThemeColors {
  brand: {
    accent: string;
    secondary: string;
    decorative: string;
    tintLight: string;
    tintBorder: string;
    icons: string;
    stepper: string;
  };
  bg: {
    page: string;
    iconBg: string;
    chip: string;
    elevated: string;
    surfaceAlt: string;
    nav: string;
    card: string;
    inputField: string;
  };
  text: {
    primary: string;
    secondary: string;
    tertiary: string;
    onAccent: string;
    link: string;
    placeholder: string;
    heading: string;
    highlightedText: string;
  };
  border: {
    default: string;
    subtle: string;
    accent: string;
    input: string;
    focus: string;
    strong: string;
  };
  semantic: {
    error: string;
    success: string;
    warning: string;
    info: string;
    errorBg: string;
    warnBg: string;
    succBg: string;
    infoBg: string;
  };
  flow: {
    saveTeal: string;
    borrowSlate: string;
    saveTint: string;
    borrowTint: string;
  };
  buttons: {
    primary: string;
    secondary: string;
    disabled: string;
  };
  neutrals: {
    white: string;
    black: string;
    grey: string;
  };
}

export const lightColors: ThemeColors = {
  brand: {
    accent: '#9FE870',
    secondary: '#296600',
    decorative: '#3E9900',
    tintLight: '#E8F5E0',
    tintBorder: '#1A3300',
    icons: '#323330',
    stepper: '#9FE870',
  },
  bg: {
    page: '#EFF5EB',
    iconBg: '#ECF0E8',
    chip: '#EDEFEB',
    elevated: '#E1E5DE',
    surfaceAlt: '#F9FAF7',
    nav: '#FFFFFF',
    card: '#FFFFFF',
    inputField: '#FFFFFF',
  },
  text: {
    primary: '#0E100D',
    secondary: '#5A5D58',
    tertiary: '#8A8D88',
    onAccent: '#0C1F00',
    link: '#296700',
    placeholder: '#979995',
    heading: '#0E100D',
    highlightedText: '#296700',
  },
  border: {
    default: '#EDF1F3',
    subtle: '#EDEFEB',
    accent: '#2D7100',
    input: '#E2E5E0',
    focus: '#2D7100',
    strong: '#A3A3A3',
  },
  semantic: {
    error: '#D92D20',
    success: '#039855',
    warning: '#B47E01',
    info: '#005BD9',
    errorBg: '#FEE4E2',
    warnBg: '#FEF3C7',
    succBg: '#D1FADF',
    infoBg: '#CDE2FF',
  },
  flow: {
    saveTeal: '#26AE95',
    borrowSlate: '#6C4DFF',
    saveTint: '#E0F0ED',
    borrowTint: '#E3E0EF',
  },
  buttons: {
    primary: '#9FE870',
    secondary: '#FFFFFF',
    disabled: '#979995',
  },
  neutrals: {
    white: '#FFFFFF',
    black: '#0D0D0C',
    grey: '#7E807D',
  },
};

export const darkColors: ThemeColors = {
  brand: {
    accent: '#9FE870',
    secondary: '#296600',
    decorative: '#3E9900',
    tintLight: '#0D1F00',
    tintBorder: '#1A3300',
    icons: '#F7FFF2',
    stepper: '#296600',
  },
  bg: {
    page: '#0C0C0C',
    iconBg: '#1A1A1A',
    chip: '#242424',
    elevated: '#2A2A2A',
    surfaceAlt: '#080808',
    nav: '#0A0A0A',
    card: '#141414',
    inputField: '#1A1A1A',
  },
  text: {
    primary: '#F3F3F3',
    secondary: '#808080',
    tertiary: '#4D4D4D',
    onAccent: '#0C1F00',
    link: '#9FE870',
    placeholder: '#4D4D4D',
    heading: '#FFFFFF',
    highlightedText: '#9FE870',
  },
  border: {
    default: '#262626',
    subtle: '#1F1F1F',
    accent: '#9FE870',
    input: '#333333',
    focus: '#9FE870',
    strong: '#404040',
  },
  semantic: {
    error: '#F97171',
    success: '#9FE870',
    warning: '#F59E0B',
    info: '#8BBCFF',
    errorBg: '#1A0000',
    warnBg: '#1A0A00',
    succBg: '#001A0B',
    infoBg: '#192433',
  },
  flow: {
    saveTeal: '#26AE95',
    borrowSlate: '#6C4DFF',
    saveTint: '#072822',
    borrowTint: '#191433',
  },
  buttons: {
    primary: '#9FE870',
    secondary: '#262626',
    disabled: '#656663',
  },
  neutrals: {
    white: '#FFFFFF',
    black: '#0D0D0C',
    grey: '#7E807D',
  },
};

export type ThemeColorScheme = 'light' | 'dark' | null | undefined;

export function getThemeColors(colorScheme: ThemeColorScheme): ThemeColors {
  return colorScheme === 'dark' ? darkColors : lightColors;
}

export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme();
  return getThemeColors(colorScheme);
}

/** Spacing tokens — mirrors `spacing` in `tailwind.config.js`. */
export const space = {
  'space-4': '0.25rem',
  'space-8': '0.5rem',
  'space-12': '0.75rem',
  'space-16': '1rem',
  'space-24': '1.5rem',
  'space-32': '2rem',
  'space-48': '3rem',
  'space-64': '4rem',
  'space-96': '6rem',
} as const;

/** Border-radius tokens — mirrors `borderRadius` in `tailwind.config.js`. */
export const radius = {
  button: '0.75rem',
  'small-card': '0.75rem',
  pill: '6.1875rem',
  input: '0.5rem',
  'large-card': '1.5rem',
} as const;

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
export type SpaceToken = keyof typeof space;
export type RadiusToken = keyof typeof radius;
