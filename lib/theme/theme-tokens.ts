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
    page: '#FFFFFF',
    iconBg: '#ECF0E8',
    chip: '#EDEFEB',
    elevated: '#E1E5DE',
    surfaceAlt: '#F9FAF7',
    nav: '#FFFFFF',
    card: '#EFF5EB',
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
 * Font families from BM Design (Figma library: BM Design).
 * PostScript names must match bundled `.ttf` / `.otf` files loaded via expo-font.
 *
 * First three tokens map to NativeWind utilities: `font-sans`, `font-serif`, `font-mono`.
 */
export const fontFamilies = {
  sans: 'Mulish-Regular',
  serif: 'DentonTest-Medium',
  mono: 'ui-monospace',
  mulish: {
    regular: 'Mulish-Regular',
    bold: 'Mulish-Bold',
    extrabold: 'Mulish-ExtraBold',
  },
  denton: {
    medium: 'DentonTest-Medium',
    bold: 'DentonTest-Bold',
  },
} as const;

/** Stack-level font tokens — prefer these class names for family selection. */
export const fontTokens = {
  sans: { fontFamily: fontFamilies.sans, className: 'font-sans' },
  serif: { fontFamily: fontFamilies.serif, className: 'font-serif' },
  mono: { fontFamily: fontFamilies.mono, className: 'font-mono' },
} as const;

/** Maps Figma `family + style` to RN font family + NativeWind class. */
export const figmaFontMap = {
  'Mulish::Regular': {
    fontFamily: fontFamilies.mulish.regular,
    className: 'font-mulish',
  },
  'Mulish::Bold': {
    fontFamily: fontFamilies.mulish.bold,
    className: 'font-mulish-bold',
  },
  'Mulish::ExtraBold': {
    fontFamily: fontFamilies.mulish.extrabold,
    className: 'font-mulish-extrabold',
  },
  'Denton Test::Medium': {
    fontFamily: fontFamilies.denton.medium,
    className: 'font-denton-medium',
  },
  'Denton Test::Bold': {
    fontFamily: fontFamilies.denton.bold,
    className: 'font-denton-bold',
  },
} as const;

export type FigmaFontKey = keyof typeof figmaFontMap;

/**
 * Text styles extracted from BM Design Figma (`cF1zkB0kTAx6AjdnQooq0e`).
 * Names mirror Figma paths in kebab-case (`Mobile/Body Text` → `mobile-body-text`).
 */
export interface TextStyleToken {
  /** Figma style path, e.g. `Mobile/Body Text` */
  figmaName: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  textTransform?: 'uppercase';
  textDecorationLine?: 'underline';
  /** NativeWind font-family utility */
  fontClassName: string;
  /** NativeWind text size utility */
  sizeClassName: string;
}

export const textStyles = {
  'desktop-body-text': {
    figmaName: 'Desktop/Body text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-desktop-body-text',
  },
  'desktop-button-text': {
    figmaName: 'Desktop/Button text',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 18,
    lineHeight: 27,
    letterSpacing: 0,
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-desktop-button-text',
  },
  'desktop-eyebrow-text': {
    figmaName: 'Desktop/Eyebrow text',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 1.28,
    textTransform: 'uppercase',
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-desktop-eyebrow-text',
  },
  'desktop-heading-1': {
    figmaName: 'Desktop/Heading 1',
    fontFamily: fontFamilies.denton.bold,
    fontSize: 48,
    lineHeight: 57.6,
    letterSpacing: 0,
    fontClassName: 'font-denton-bold',
    sizeClassName: 'text-desktop-heading-1',
  },
  'desktop-heading-2': {
    figmaName: 'Desktop/Heading 2',
    fontFamily: fontFamilies.denton.medium,
    fontSize: 40,
    lineHeight: 48,
    letterSpacing: 0,
    fontClassName: 'font-denton-medium',
    sizeClassName: 'text-desktop-heading-2',
  },
  'desktop-heading-3': {
    figmaName: 'Desktop/Heading 3',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: 0,
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-desktop-heading-3',
  },
  'desktop-hyperlinks': {
    figmaName: 'Desktop/Hyperlinks',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0,
    textDecorationLine: 'underline',
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-desktop-hyperlinks',
  },
  'desktop-secondary-text': {
    figmaName: 'Desktop/Secondary text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 14,
    lineHeight: 21,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-desktop-secondary-text',
  },
  'desktop-tertiary-text': {
    figmaName: 'Desktop/Tertiary text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-desktop-tertiary-text',
  },
  'mobile-body-text': {
    figmaName: 'Mobile/Body Text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 14,
    lineHeight: 21,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-mobile-body-text',
  },
  'mobile-button-text': {
    figmaName: 'Mobile/Button Text',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0,
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-mobile-button-text',
  },
  'mobile-chip-text': {
    figmaName: 'Mobile/Chip Text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 8,
    lineHeight: 10,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-mobile-chip-text',
  },
  'mobile-eyebrow-text': {
    figmaName: 'Mobile/Eyebrow text',
    fontFamily: fontFamilies.mulish.extrabold,
    fontSize: 10,
    lineHeight: 15,
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    fontClassName: 'font-mulish-extrabold',
    sizeClassName: 'text-mobile-eyebrow-text',
  },
  'mobile-h1-nos-only': {
    figmaName: 'Mobile/H1 No.s only',
    fontFamily: fontFamilies.denton.bold,
    fontSize: 32,
    lineHeight: 38.4,
    letterSpacing: 0,
    fontClassName: 'font-denton-bold',
    sizeClassName: 'text-mobile-h1-nos-only',
  },
  'mobile-heading-1': {
    figmaName: 'Mobile/Heading 1',
    fontFamily: fontFamilies.denton.medium,
    fontSize: 32,
    lineHeight: 38.4,
    letterSpacing: 0,
    fontClassName: 'font-denton-medium',
    sizeClassName: 'text-mobile-heading-1',
  },
  'mobile-heading-2': {
    figmaName: 'Mobile/Heading 2',
    fontFamily: fontFamilies.denton.medium,
    fontSize: 24,
    lineHeight: 31.2,
    letterSpacing: 0,
    fontClassName: 'font-denton-medium',
    sizeClassName: 'text-mobile-heading-2',
  },
  'mobile-heading-3': {
    figmaName: 'Mobile/Heading 3',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0,
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-mobile-heading-3',
  },
  'mobile-hyperlinks': {
    figmaName: 'Mobile/Hyperlinks',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 14,
    lineHeight: 21,
    letterSpacing: 0,
    textDecorationLine: 'underline',
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-mobile-hyperlinks',
  },
  'mobile-large-nos': {
    figmaName: 'Mobile/Large No.s',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 30,
    lineHeight: 45,
    letterSpacing: 0,
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-mobile-large-nos',
  },
  'mobile-secondary-text': {
    figmaName: 'Mobile/Secondary text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-mobile-secondary-text',
  },
  'mobile-tertiary-text': {
    figmaName: 'Mobile/Tertiary text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 10,
    lineHeight: 15,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-mobile-tertiary-text',
  },
} as const satisfies Record<string, TextStyleToken>;

/** Shorthand: mobile text styles used in the native app. */
export const mobileTextStyles = {
  body: textStyles['mobile-body-text'],
  button: textStyles['mobile-button-text'],
  chip: textStyles['mobile-chip-text'],
  eyebrow: textStyles['mobile-eyebrow-text'],
  h1Numbers: textStyles['mobile-h1-nos-only'],
  h1: textStyles['mobile-heading-1'],
  h2: textStyles['mobile-heading-2'],
  h3: textStyles['mobile-heading-3'],
  hyperlink: textStyles['mobile-hyperlinks'],
  largeNumbers: textStyles['mobile-large-nos'],
  secondary: textStyles['mobile-secondary-text'],
  tertiary: textStyles['mobile-tertiary-text'],
} as const;

/** Build a NativeWind class string for a text style token. */
export function textStyleClassName(
  token: TextStyleToken,
  options?: { colorClass?: string },
): string {
  const parts = [token.fontClassName, token.sizeClassName];
  if (token.textTransform === 'uppercase') parts.push('uppercase');
  if (token.textDecorationLine === 'underline') parts.push('underline');
  if (options?.colorClass) parts.push(options.colorClass);
  return parts.join(' ');
}

/** Imperative RN `TextStyle` from a token (excludes color). */
export function textStyleProps(token: TextStyleToken) {
  return {
    fontFamily: token.fontFamily,
    fontSize: token.fontSize,
    lineHeight: token.lineHeight,
    letterSpacing: token.letterSpacing,
    ...(token.textTransform ? { textTransform: token.textTransform } : {}),
    ...(token.textDecorationLine
      ? { textDecorationLine: token.textDecorationLine }
      : {}),
  };
}

export type TextStyleTokenName = keyof typeof textStyles;
export type SpaceToken = keyof typeof space;
export type RadiusToken = keyof typeof radius;

/* -------------------------------------------------------------------------- */
/* Tailwind-shaped exports                                                     */
/*                                                                             */
/* `tailwind.config.ts` imports these instead of re-declaring token literals.  */
/* Keep this the ONLY place these values are defined.                          */
/* -------------------------------------------------------------------------- */

/** `spacing` scale for tailwind (alias of {@link space}). */
export const spacing = space;

/** `borderRadius` scale for tailwind (alias of {@link radius}). */
export const borderRadius = radius;

/**
 * Colors reference CSS variables defined in `app/global.css` (light + `.dark`),
 * so a single tailwind class resolves to the correct value per color scheme.
 */
const colorVar = (name: string) => `rgb(var(--color-${name}) / <alpha-value>)`;

export const tailwindColors = {
  brand: {
    accent: colorVar('brand-accent'),
    secondary: colorVar('brand-secondary'),
    decorative: colorVar('brand-decorative'),
    'tint-light': colorVar('brand-tint-light'),
    'tint-border': colorVar('brand-tint-border'),
    icons: colorVar('brand-icons'),
    stepper: colorVar('brand-stepper'),
  },
  bg: {
    page: colorVar('bg-page'),
    'icon-bg': colorVar('bg-icon-bg'),
    chip: colorVar('bg-chip'),
    elevated: colorVar('bg-elevated'),
    'surface-alt': colorVar('bg-surface-alt'),
    nav: colorVar('bg-nav'),
    card: colorVar('bg-card'),
    'input-field': colorVar('bg-input-field'),
  },
  text: {
    primary: colorVar('text-primary'),
    secondary: colorVar('text-secondary'),
    tertiary: colorVar('text-tertiary'),
    'on-accent': colorVar('text-on-accent'),
    link: colorVar('text-link'),
    placeholder: colorVar('text-placeholder'),
    heading: colorVar('text-heading'),
    'highlighted-text': colorVar('text-highlighted-text'),
  },
  border: {
    DEFAULT: colorVar('border-default'),
    subtle: colorVar('border-subtle'),
    accent: colorVar('border-accent'),
    input: colorVar('border-input'),
    focus: colorVar('border-focus'),
    strong: colorVar('border-strong'),
  },
  semantic: {
    error: colorVar('semantic-error'),
    success: colorVar('semantic-success'),
    warning: colorVar('semantic-warning'),
    info: colorVar('semantic-info'),
    'error-bg': colorVar('semantic-error-bg'),
    'warn-bg': colorVar('semantic-warn-bg'),
    'succ-bg': colorVar('semantic-succ-bg'),
    'info-bg': colorVar('semantic-info-bg'),
  },
  flow: {
    'save-teal': colorVar('flow-save-teal'),
    'borrow-slate': colorVar('flow-borrow-slate'),
    'save-tint': colorVar('flow-save-tint'),
    'borrow-tint': colorVar('flow-borrow-tint'),
  },
  buttons: {
    primary: colorVar('buttons-primary'),
    secondary: colorVar('buttons-secondary'),
    disabled: colorVar('buttons-disabled'),
  },
  neutrals: {
    white: colorVar('neutrals-white'),
    black: colorVar('neutrals-black'),
    grey: colorVar('neutrals-grey'),
  },
} as const;

/** A tailwind `fontSize` entry: `[size, { lineHeight, letterSpacing? }]`. */
export type FontScaleEntry = [
  string,
  { lineHeight: string; letterSpacing?: string },
];

/**
 * Tailwind `fontSize` scale, derived from {@link textStyles} so pixel sizes,
 * line heights and letter spacing never drift between RN and tailwind.
 */
export const fontScale = Object.fromEntries(
  Object.entries(textStyles).map(([name, token]) => [
    name,
    [
      `${token.fontSize}px`,
      {
        lineHeight: `${token.lineHeight}px`,
        ...(token.letterSpacing
          ? { letterSpacing: `${token.letterSpacing}px` }
          : {}),
      },
    ] satisfies FontScaleEntry,
  ]),
) as Record<TextStyleTokenName, FontScaleEntry>;

/**
 * Tailwind `fontFamily` map. Primary families come from {@link fontFamilies};
 * the trailing entries are platform fallbacks for web/SSR rendering.
 */
export const tailwindFontFamily: Record<string, string[]> = {
  sans: [fontFamilies.sans, 'system-ui', 'sans-serif'],
  serif: [fontFamilies.serif, 'Georgia', 'serif'],
  mono: [fontFamilies.mono, 'SFMono-Regular', 'Menlo', 'monospace'],
  mulish: [fontFamilies.mulish.regular, 'system-ui'],
  'mulish-bold': [fontFamilies.mulish.bold, 'system-ui'],
  'mulish-extrabold': [fontFamilies.mulish.extrabold, 'system-ui'],
  'denton-medium': [fontFamilies.denton.medium, 'serif'],
  'denton-bold': [fontFamilies.denton.bold, 'serif'],
  rounded: ['ui-rounded', 'system-ui'],
};

/** Elevation tokens for tailwind `boxShadow`. */
export const shadows = {
  card: '0 6px 24px rgba(15, 23, 42, 0.08)',
  modal: '0 -8px 32px rgba(15, 23, 42, 0.12)',
} as const;
