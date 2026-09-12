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
  /** Default phone page inset. Compact and wide variants are structural only. */
  'page-gutter': '1rem',
  'page-gutter-compact': '0.75rem',
  'page-gutter-wide': '1.5rem',
  /** Default vertical rhythm between page sections. */
  section: '1.5rem',
  /** Minimum 48 dp control; compact controls still retain a 44 dp touch target. */
  control: '3rem',
  'control-compact': '2.75rem',
  'control-large': '3.5rem',
  /** Shared card inset; opt in on cards that own their content padding. */
  card: '1rem',
  /** Clearance for the absolute phone bottom navigation, matching the old pb-32. */
  'bottom-nav': '5rem',
} as const;

/** Semantic width constraints for container-driven layouts. */
export const layoutWidths = {
  readable: '42rem',
  illustration: '22rem',
  wordmark: '11rem',
} as const;

/** Viewport-relative caps are reserved for structural overflow behavior. */
export const layoutHeights = {
  drawer: '90%',
} as const;

/**
 * Width breakpoints used for structural changes, never blanket scaling.
 * `compact` is max-width so its variants only tighten constrained phones.
 */
export const responsiveScreens = {
  compact: { max: '359px' },
  wide: '430px',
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
 * The app ships exactly one family: Mulish, for prose, numerals, inputs and
 * every tabular surface alike.
 *
 * Every name here is the key registered with `expo-font` in `useAppFonts` and
 * must stay in sync with the files under `assets/fonts`. Mulish ships eight
 * weights, each with an italic cut; there are no condensed or extended files,
 * so width is not an axis this app can select.
 *
 * Selection is by family name, never by `fontWeight`: a numeric weight against
 * a single-cut family is synthesised by the platform, so `font-mulish-bold`
 * names the real Bold file rather than faux-bolding Regular.
 */
export const mulishWeights = {
  extralight: 'Mulish-ExtraLight',
  light: 'Mulish-Light',
  regular: 'Mulish-Regular',
  medium: 'Mulish-Medium',
  semibold: 'Mulish-SemiBold',
  bold: 'Mulish-Bold',
  extrabold: 'Mulish-ExtraBold',
  black: 'Mulish-Black',
} as const;

export type MulishWeight = keyof typeof mulishWeights;

/**
 * The italic cut of each weight. Regular italic is filed as `Mulish-Italic`,
 * not `Mulish-RegularItalic` — the upright name cannot simply be suffixed.
 */
export const mulishItalicWeights = {
  extralight: 'Mulish-ExtraLightItalic',
  light: 'Mulish-LightItalic',
  regular: 'Mulish-Italic',
  medium: 'Mulish-MediumItalic',
  semibold: 'Mulish-SemiBoldItalic',
  bold: 'Mulish-BoldItalic',
  extrabold: 'Mulish-ExtraBoldItalic',
  black: 'Mulish-BlackItalic',
} as const satisfies Record<MulishWeight, string>;

/**
 * `font-mono` and its weights survive as aliases onto Mulish: numerals are set
 * in the same family as everything else, and the class stays available for the
 * surfaces that already ask for it. `thin` has no Mulish cut, so it collapses
 * to the lightest one there is.
 */
export const monoWeights = {
  thin: mulishWeights.extralight,
  ...mulishWeights,
} as const;

export type MonoWeight = keyof typeof monoWeights;

export const monoItalicWeights = {
  thin: mulishItalicWeights.extralight,
  ...mulishItalicWeights,
} as const satisfies Record<MonoWeight, string>;

export const fontFamilies = {
  sans: mulishWeights.regular,
  mono: monoWeights.regular,
  mulish: mulishWeights,
  mulishItalic: mulishItalicWeights,
} as const;

/** Stack-level font tokens — prefer these class names for family selection. */
export const fontTokens = {
  sans: { fontFamily: fontFamilies.sans, className: 'font-sans' },
  mono: { fontFamily: fontFamilies.mono, className: 'font-mulish' },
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
  /** Figma line height as a percentage of {@link TextStyleToken.fontSize}. */
  lineHeightPercent: number;
  /** Derived: `fontSize * lineHeightPercent / 100`, rounded. */
  lineHeight: number;
  letterSpacing: number;
  textTransform?: 'uppercase';
  textDecorationLine?: 'underline';
  /** NativeWind font-family utility */
  fontClassName: string;
  /** NativeWind text size utility — size only, never line height. */
  sizeClassName: string;
  /**
   * NativeWind leading utility carrying this token's Figma line height.
   *
   * Kept separate from {@link TextStyleToken.sizeClassName} on purpose: a
   * `text-*` utility that also pinned line height would clip the glyphs of any
   * editable line it was applied to, since a `TextInput` draws its value inside
   * a single line box. Display text pairs the size class with this leading
   * class; inputs state their own.
   */
  leadingClassName: string;
}

/** A text style as authored — line height is derived, never hand-set. */
type TextStyleDef = Omit<TextStyleToken, 'lineHeight' | 'leadingClassName'>;

type WithLineHeight<T extends Record<string, TextStyleDef>> = {
  [K in keyof T]: T[K] & {
    lineHeight: number;
    leadingClassName: string;
  };
};

/**
 * Derives `lineHeight` and the matching `leading-<percent>` utility from each
 * token's Figma `lineHeightPercent`, so a line height can only ever be stated
 * once — here.
 *
 * The class is `leading-[150%]`, never a bracketed percentage. NativeWind's CSS-to-RN
 * parser drops a percentage line height on the floor — `parseLineHeight` warns
 * and returns `undefined` for `percentage`, because RN's `lineHeight` takes a
 * number of points. Only a unitless ratio survives: it parses as `em` and
 * resolves against the element's own `fontSize` at runtime. {@link lineHeights}
 * maps each percent to that ratio.
 */
function withLineHeight<T extends Record<string, TextStyleDef>>(
  defs: T,
): WithLineHeight<T> {
  return Object.fromEntries(
    Object.entries(defs).map(([name, def]) => [
      name,
      {
        ...def,
        lineHeight: Math.round((def.fontSize * def.lineHeightPercent) / 100),
        leadingClassName: `leading-${def.lineHeightPercent}`,
      },
    ]),
  ) as WithLineHeight<T>;
}

export const textStyles = withLineHeight({
  'mobile-body-text': {
    figmaName: 'Mobile/Body Text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 14,
    lineHeightPercent: 150,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-mobile-body-text',
  },
  'mobile-button-text': {
    figmaName: 'Mobile/Button Text',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 16,
    lineHeightPercent: 150,
    letterSpacing: 0,
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-mobile-button-text',
  },
  'mobile-chip-text': {
    figmaName: 'Mobile/Chip Text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 8,
    // Figma states "Auto" — Mulish's auto line box is ~120%.
    lineHeightPercent: 120,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-mobile-chip-text',
  },
  'mobile-eyebrow-text': {
    figmaName: 'Mobile/Eyebrow text',
    fontFamily: fontFamilies.mulish.extrabold,
    fontSize: 10,
    lineHeightPercent: 150,
    letterSpacing: 2,
    textTransform: 'uppercase',
    fontClassName: 'font-mulish-extrabold',
    sizeClassName: 'text-mobile-eyebrow-text',
  },
  'mobile-h1-nos-only': {
    figmaName: 'Mobile/H1 No.s only',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 32,
    lineHeightPercent: 120,
    letterSpacing: 0,
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-mobile-h1-nos-only',
  },
  'mobile-heading-1': {
    figmaName: 'Mobile/Heading 1',
    fontFamily: fontFamilies.mulish.medium,
    fontSize: 32,
    lineHeightPercent: 120,
    letterSpacing: 0,
    fontClassName: 'font-mulish-medium',
    sizeClassName: 'text-mobile-heading-1',
  },
  'mobile-heading-2': {
    figmaName: 'Mobile/Heading 2',
    fontFamily: fontFamilies.mulish.medium,
    fontSize: 24,
    lineHeightPercent: 130,
    letterSpacing: 0,
    fontClassName: 'font-mulish-medium',
    sizeClassName: 'text-mobile-heading-2',
  },
  'mobile-heading-3': {
    figmaName: 'Mobile/Heading 3',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 16,
    lineHeightPercent: 150,
    letterSpacing: 0,
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-mobile-heading-3',
  },
  'mobile-hyperlinks': {
    figmaName: 'Mobile/Hyperlinks',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 14,
    lineHeightPercent: 150,
    letterSpacing: 0,
    textDecorationLine: 'underline',
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-mobile-hyperlinks',
  },
  'mobile-large-nos': {
    figmaName: 'Mobile/Large No.s',
    fontFamily: fontFamilies.mulish.bold,
    fontSize: 30,
    lineHeightPercent: 150,
    letterSpacing: 0,
    fontClassName: 'font-mulish-bold',
    sizeClassName: 'text-mobile-large-nos',
  },
  'mobile-secondary-text': {
    figmaName: 'Mobile/Secondary text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 12,
    lineHeightPercent: 150,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-mobile-secondary-text',
  },
  'mobile-tertiary-text': {
    figmaName: 'Mobile/Tertiary text',
    fontFamily: fontFamilies.mulish.regular,
    fontSize: 10,
    lineHeightPercent: 150,
    letterSpacing: 0,
    fontClassName: 'font-mulish',
    sizeClassName: 'text-mobile-tertiary-text',
  },
} as const satisfies Record<string, TextStyleDef>);

/**
 * `textStyles` is now consumed only by the Tailwind config below, which turns
 * each entry into a `text-*` utility. Components write those utilities
 * directly:
 *
 *   Mobile/Body Text      font-mulish text-mobile-body-text leading-[150%]
 *   Mobile/Heading 2      font-mulish-medium text-mobile-heading-2 leading-[130%]
 *   Mobile/Heading 1      font-mulish-medium text-mobile-heading-1 leading-[120%]
 *   Mobile/Eyebrow text   font-mulish-extrabold text-mobile-eyebrow-text leading-[150%] uppercase
 *
 * The `leading-*` half is not optional, and its value is the token's own
 * `lineHeightPercent` — 120% for the two 32px headings, 130% for Heading 2,
 * 120% for Chip Text ("Auto" in Figma), 150% everywhere else. A `text-*`
 * utility here carries size and letter spacing only — never line height — so a
 * token written without its leading falls back to the platform's default line
 * box. See {@link TextStyleToken.leadingClassName} for why the two are kept
 * apart.
 *
 * These are the only text sizes that exist: `tailwind.config.ts` *replaces*
 * Tailwind's `fontSize` theme rather than extending it, so `text-sm`,
 * `text-lg`, `text-[13px]` and friends no longer resolve.
 */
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
 * an oversized `inputClassName` sliced the tops off the glyphs. Text styles
 * carry their Figma leading through {@link TextStyleToken.leadingClassName}
 * instead, so choosing a size and choosing a line box stay separate decisions.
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

export const lineHeights = Object.fromEntries(
  [...new Set(Object.values(textStyles).map((t) => t.lineHeightPercent))]
    .sort((a, b) => a - b)
    .map((percent) => [String(percent), String(percent / 100)]),
) as Record<string, string>;

const SANS_FALLBACK = ['Mulish', 'system-ui', 'sans-serif'];

function buildFontFamilyMap(): Record<string, string[]> {
  const map: Record<string, string[]> = {
    sans: [fontFamilies.sans, ...SANS_FALLBACK],
    mono: [fontFamilies.mono, ...SANS_FALLBACK],
    mulish: [fontFamilies.sans, ...SANS_FALLBACK],
    'mulish-italic': [mulishItalicWeights.regular, ...SANS_FALLBACK],
    'mono-italic': [monoItalicWeights.regular, ...SANS_FALLBACK],
  };

  // `font-mulish-<weight>[-italic]`
  for (const weight of Object.keys(mulishWeights) as MulishWeight[]) {
    map[`mulish-${weight}`] = [mulishWeights[weight], ...SANS_FALLBACK];
    map[`mulish-${weight}-italic`] = [
      mulishItalicWeights[weight],
      ...SANS_FALLBACK,
    ];
  }

  // `font-mono-<weight>[-italic]` — aliases, each resolving to the Mulish cut.
  for (const weight of Object.keys(monoWeights) as MonoWeight[]) {
    map[`mono-${weight}`] = [monoWeights[weight], ...SANS_FALLBACK];
    map[`mono-${weight}-italic`] = [
      monoItalicWeights[weight],
      ...SANS_FALLBACK,
    ];
  }

  return map;
}

export const tailwindFontFamily: Record<string, string[]> =
  buildFontFamilyMap();

/** Elevation tokens for tailwind `boxShadow`. */
export const shadows = {
  card: '0 6px 24px rgba(15, 23, 42, 0.08)',
  modal: '0 -8px 32px rgba(15, 23, 42, 0.12)',
  knob: '0 3px 8px rgba(15, 23, 42, 0.15)',
} as const;
