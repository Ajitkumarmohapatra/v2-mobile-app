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
 * The app ships exactly two families: Helvetica Neue LT W1G for everything, and
 * JetBrains Mono for numerals, inputs and any tabular / code surface.
 *
 * Every name here is the key registered with `expo-font` in `useAppFonts` and
 * must stay in sync with the files under `assets/fonts`.
 */
export const helveticaWeights = {
  ultralight: 'HelveticaNeue-UltraLight',
  thin: 'HelveticaNeue-Thin',
  light: 'HelveticaNeue-Light',
  regular: 'HelveticaNeue-Regular',
  medium: 'HelveticaNeue-Medium',
  bold: 'HelveticaNeue-Bold',
  heavy: 'HelveticaNeue-Heavy',
  black: 'HelveticaNeue-Black',
} as const;

export type HelveticaWeight = keyof typeof helveticaWeights;

/** Helvetica widths. `extrablack` exists in the condensed cut only. */
export const helveticaWidths = ['', 'Condensed', 'Extended'] as const;

export const monoWeights = {
  thin: 'JetBrainsMono-Thin',
  extralight: 'JetBrainsMono-ExtraLight',
  light: 'JetBrainsMono-Light',
  regular: 'JetBrainsMono-Regular',
  medium: 'JetBrainsMono-Medium',
  semibold: 'JetBrainsMono-SemiBold',
  bold: 'JetBrainsMono-Bold',
  extrabold: 'JetBrainsMono-ExtraBold',
} as const;

export type MonoWeight = keyof typeof monoWeights;

export const fontFamilies = {
  sans: helveticaWeights.regular,
  mono: monoWeights.regular,
  helvetica: helveticaWeights,
  jetbrains: monoWeights,
} as const;

/** Stack-level font tokens — prefer these class names for family selection. */
export const fontTokens = {
  sans: { fontFamily: fontFamilies.sans, className: 'font-sans' },
  mono: { fontFamily: fontFamilies.mono, className: 'font-mono' },
} as const;

/**
 * Text styles extracted from BM Design Figma (`cF1zkB0kTAx6AjdnQooq0e`).
 * Names mirror Figma paths in kebab-case (`Mobile/Body Text` → `mobile-body-text`).
 */
export interface TextStyleToken {
  /** Figma style path, e.g. `Mobile/Body Text` */
  figmaName: string;
  fontFamily: string;
  fontSize: number;
  /** Always equals {@link TextStyleToken.fontSize} — line height is 100% app-wide. */
  lineHeight: number;
  letterSpacing: number;
  textTransform?: 'uppercase';
  textDecorationLine?: 'underline';
  /** NativeWind font-family utility */
  fontClassName: string;
  /** NativeWind text size utility — size only, never line height. */
  sizeClassName: string;
  /**
   * NativeWind leading utility carrying this token's 100% line height.
   *
   * Kept separate from {@link TextStyleToken.sizeClassName} on purpose: a
   * `text-*` utility that also pinned line height would clip the glyphs of any
   * editable line it was applied to, since a `TextInput` draws its value inside
   * a single line box. Display text opts into 100% leading through the token;
   * inputs state their own.
   */
  leadingClassName: string;
}

/** A text style as authored — line height is derived, never hand-set. */
type TextStyleDef = Omit<TextStyleToken, 'lineHeight' | 'leadingClassName'>;

type WithLineHeight<T extends Record<string, TextStyleDef>> = {
  [K in keyof T]: T[K] & {
    lineHeight: T[K]['fontSize'];
    leadingClassName: string;
  };
};

/**
 * Locks `lineHeight` to `fontSize` (100% leading) for every text style, so no
 * token can drift back to a taller line box, and derives the matching leading
 * utility from it.
 */
function withLineHeight<T extends Record<string, TextStyleDef>>(
  defs: T,
): WithLineHeight<T> {
  return Object.fromEntries(
    Object.entries(defs).map(([name, def]) => [
      name,
      {
        ...def,
        lineHeight: def.fontSize,
        leadingClassName: `leading-[${def.fontSize}px]`,
      },
    ]),
  ) as WithLineHeight<T>;
}

export const textStyles = withLineHeight({
  'desktop-body-text': {
    figmaName: 'Desktop/Body text',
    fontFamily: fontFamilies.helvetica.regular,
    fontSize: 16,
    letterSpacing: 0,
    fontClassName: 'font-helvetica',
    sizeClassName: 'text-desktop-body-text',
  },
  'desktop-button-text': {
    figmaName: 'Desktop/Button text',
    fontFamily: fontFamilies.helvetica.bold,
    fontSize: 18,
    letterSpacing: 0,
    fontClassName: 'font-helvetica-bold',
    sizeClassName: 'text-desktop-button-text',
  },
  'desktop-eyebrow-text': {
    figmaName: 'Desktop/Eyebrow text',
    fontFamily: fontFamilies.helvetica.bold,
    fontSize: 16,
    letterSpacing: 1.28,
    textTransform: 'uppercase',
    fontClassName: 'font-helvetica-bold',
    sizeClassName: 'text-desktop-eyebrow-text',
  },
  'desktop-heading-1': {
    figmaName: 'Desktop/Heading 1',
    fontFamily: fontFamilies.helvetica.bold,
    fontSize: 48,
    letterSpacing: 0,
    fontClassName: 'font-helvetica-bold',
    sizeClassName: 'text-desktop-heading-1',
  },
  'desktop-heading-2': {
    figmaName: 'Desktop/Heading 2',
    fontFamily: fontFamilies.helvetica.medium,
    fontSize: 40,
    letterSpacing: 0,
    fontClassName: 'font-helvetica-medium',
    sizeClassName: 'text-desktop-heading-2',
  },
  'desktop-heading-3': {
    figmaName: 'Desktop/Heading 3',
    fontFamily: fontFamilies.helvetica.bold,
    fontSize: 20,
    letterSpacing: 0,
    fontClassName: 'font-helvetica-bold',
    sizeClassName: 'text-desktop-heading-3',
  },
  'desktop-hyperlinks': {
    figmaName: 'Desktop/Hyperlinks',
    fontFamily: fontFamilies.helvetica.bold,
    fontSize: 16,
    letterSpacing: 0,
    textDecorationLine: 'underline',
    fontClassName: 'font-helvetica-bold',
    sizeClassName: 'text-desktop-hyperlinks',
  },
  'desktop-secondary-text': {
    figmaName: 'Desktop/Secondary text',
    fontFamily: fontFamilies.helvetica.regular,
    fontSize: 14,
    letterSpacing: 0,
    fontClassName: 'font-helvetica',
    sizeClassName: 'text-desktop-secondary-text',
  },
  'desktop-tertiary-text': {
    figmaName: 'Desktop/Tertiary text',
    fontFamily: fontFamilies.helvetica.regular,
    fontSize: 12,
    letterSpacing: 0,
    fontClassName: 'font-helvetica',
    sizeClassName: 'text-desktop-tertiary-text',
  },
  'mobile-body-text': {
    figmaName: 'Mobile/Body Text',
    fontFamily: fontFamilies.helvetica.regular,
    fontSize: 14,
    letterSpacing: 0,
    fontClassName: 'font-helvetica',
    sizeClassName: 'text-mobile-body-text',
  },
  'mobile-button-text': {
    figmaName: 'Mobile/Button Text',
    fontFamily: fontFamilies.helvetica.bold,
    fontSize: 12,
    letterSpacing: 0,
    fontClassName: 'font-helvetica-bold',
    sizeClassName: 'text-mobile-button-text',
  },
  'mobile-chip-text': {
    figmaName: 'Mobile/Chip Text',
    fontFamily: fontFamilies.helvetica.regular,
    fontSize: 8,
    letterSpacing: 0,
    fontClassName: 'font-helvetica',
    sizeClassName: 'text-mobile-chip-text',
  },
  'mobile-eyebrow-text': {
    figmaName: 'Mobile/Eyebrow text',
    fontFamily: fontFamilies.helvetica.heavy,
    fontSize: 10,
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    fontClassName: 'font-helvetica-heavy',
    sizeClassName: 'text-mobile-eyebrow-text',
  },
  'mobile-h1-nos-only': {
    figmaName: 'Mobile/H1 No.s only',
    fontFamily: fontFamilies.jetbrains.bold,
    fontSize: 32,
    letterSpacing: 0,
    fontClassName: 'font-mono-bold',
    sizeClassName: 'text-mobile-h1-nos-only',
  },
  'mobile-heading-1': {
    figmaName: 'Mobile/Heading 1',
    fontFamily: fontFamilies.helvetica.medium,
    fontSize: 32,
    letterSpacing: 0,
    fontClassName: 'font-helvetica-medium',
    sizeClassName: 'text-mobile-heading-1',
  },
  'mobile-heading-2': {
    figmaName: 'Mobile/Heading 2',
    fontFamily: fontFamilies.helvetica.medium,
    fontSize: 24,
    letterSpacing: 0,
    fontClassName: 'font-helvetica-medium',
    sizeClassName: 'text-mobile-heading-2',
  },
  'mobile-heading-3': {
    figmaName: 'Mobile/Heading 3',
    fontFamily: fontFamilies.helvetica.bold,
    fontSize: 16,
    letterSpacing: 0,
    fontClassName: 'font-helvetica-bold',
    sizeClassName: 'text-mobile-heading-3',
  },
  'mobile-hyperlinks': {
    figmaName: 'Mobile/Hyperlinks',
    fontFamily: fontFamilies.helvetica.bold,
    fontSize: 14,
    letterSpacing: 0,
    textDecorationLine: 'underline',
    fontClassName: 'font-helvetica-bold',
    sizeClassName: 'text-mobile-hyperlinks',
  },
  'mobile-large-nos': {
    figmaName: 'Mobile/Large No.s',
    fontFamily: fontFamilies.jetbrains.bold,
    fontSize: 30,
    letterSpacing: 0,
    fontClassName: 'font-mono-bold',
    sizeClassName: 'text-mobile-large-nos',
  },
  'mobile-secondary-text': {
    figmaName: 'Mobile/Secondary text',
    fontFamily: fontFamilies.helvetica.regular,
    fontSize: 12,
    letterSpacing: 0,
    fontClassName: 'font-helvetica',
    sizeClassName: 'text-mobile-secondary-text',
  },
  'mobile-tertiary-text': {
    figmaName: 'Mobile/Tertiary text',
    fontFamily: fontFamilies.helvetica.regular,
    fontSize: 10,
    letterSpacing: 0,
    fontClassName: 'font-helvetica',
    sizeClassName: 'text-mobile-tertiary-text',
  },
} as const satisfies Record<string, TextStyleDef>);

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
  const parts = [
    token.fontClassName,
    token.sizeClassName,
    token.leadingClassName,
  ];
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

/** A tailwind `fontSize` entry: `[size, { letterSpacing? }]`. */
export type FontScaleEntry = [string, { letterSpacing?: string }];

/**
 * Tailwind `fontSize` scale, derived from {@link textStyles} so pixel sizes and
 * letter spacing never drift between RN and tailwind.
 *
 * Line height is deliberately absent. A `text-*` utility that also set line
 * height applied it to whatever it touched, including editable lines — and a
 * `TextInput` clips its value and placeholder to that line box, which is how
 * `inputClassName="text-lg"` sliced the tops off the glyphs. Text styles carry
 * their 100% leading through {@link TextStyleToken.leadingClassName} instead, so
 * choosing a size and choosing a line box stay separate decisions.
 */
export const fontScale = Object.fromEntries(
  Object.entries(textStyles).map(([name, token]) => [
    name,
    [
      `${token.fontSize}px`,
      token.letterSpacing ? { letterSpacing: `${token.letterSpacing}px` } : {},
    ] satisfies FontScaleEntry,
  ]),
) as Record<TextStyleTokenName, FontScaleEntry>;

/**
 * Tailwind `fontFamily` map. Primary families come from {@link fontFamilies};
 * the trailing entries are platform fallbacks for web/SSR rendering.
 */
const HELVETICA_FALLBACK = ['Helvetica Neue', 'Helvetica', 'sans-serif'];
const MONO_FALLBACK = ['SFMono-Regular', 'Menlo', 'monospace'];

function buildFontFamilyMap(): Record<string, string[]> {
  const map: Record<string, string[]> = {
    sans: [fontFamilies.sans, ...HELVETICA_FALLBACK],
    mono: [fontFamilies.mono, ...MONO_FALLBACK],
    helvetica: [fontFamilies.sans, ...HELVETICA_FALLBACK],
  };

  // `font-helvetica-<weight>[-condensed|-extended][-italic]`
  for (const [weight, family] of Object.entries(helveticaWeights)) {
    for (const width of helveticaWidths) {
      for (const italic of [false, true]) {
        const suffix = `${width ? `-${width.toLowerCase()}` : ''}${italic ? '-italic' : ''}`;
        map[`helvetica-${weight}${suffix}`] = [
          `${family}${width}${italic ? 'Italic' : ''}`,
          ...HELVETICA_FALLBACK,
        ];
      }
    }
  }

  // Extra Black ships in the condensed cut only.
  map['helvetica-extrablack-condensed'] = [
    'HelveticaNeue-ExtraBlackCondensed',
    ...HELVETICA_FALLBACK,
  ];
  map['helvetica-extrablack-condensed-italic'] = [
    'HelveticaNeue-ExtraBlackCondensedItalic',
    ...HELVETICA_FALLBACK,
  ];

  // `font-mono-<weight>[-italic]`
  for (const [weight, family] of Object.entries(monoWeights)) {
    map[`mono-${weight}`] = [family, ...MONO_FALLBACK];
    map[`mono-${weight}-italic`] = [`${family}Italic`, ...MONO_FALLBACK];
  }

  return map;
}

export const tailwindFontFamily: Record<string, string[]> =
  buildFontFamilyMap();

/** Elevation tokens for tailwind `boxShadow`. */
export const shadows = {
  card: '0 6px 24px rgba(15, 23, 42, 0.08)',
  modal: '0 -8px 32px rgba(15, 23, 42, 0.12)',
} as const;
