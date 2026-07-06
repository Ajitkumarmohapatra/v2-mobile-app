/** @type {import('tailwindcss').Config} */

/** BM Design text styles — synced with `lib/theme-tokens.ts` (Figma: BM Design). */
const fontScale = {
  'desktop-body-text': ['16px', { lineHeight: '24px' }],
  'desktop-button-text': ['18px', { lineHeight: '27px' }],
  'desktop-eyebrow-text': [
    '16px',
    { lineHeight: '24px', letterSpacing: '1.28px' },
  ],
  'desktop-heading-1': ['48px', { lineHeight: '57.6px' }],
  'desktop-heading-2': ['40px', { lineHeight: '48px' }],
  'desktop-heading-3': ['20px', { lineHeight: '26px' }],
  'desktop-hyperlinks': ['16px', { lineHeight: '24px' }],
  'desktop-secondary-text': ['14px', { lineHeight: '21px' }],
  'desktop-tertiary-text': ['12px', { lineHeight: '18px' }],
  'mobile-body-text': ['14px', { lineHeight: '21px' }],
  'mobile-button-text': ['12px', { lineHeight: '18px' }],
  'mobile-chip-text': ['8px', { lineHeight: '10px' }],
  'mobile-eyebrow-text': [
    '10px',
    { lineHeight: '15px', letterSpacing: '2.5px' },
  ],
  'mobile-h1-nos-only': ['32px', { lineHeight: '38.4px' }],
  'mobile-heading-1': ['32px', { lineHeight: '38.4px' }],
  'mobile-heading-2': ['24px', { lineHeight: '31.2px' }],
  'mobile-heading-3': ['16px', { lineHeight: '24px' }],
  'mobile-hyperlinks': ['14px', { lineHeight: '21px' }],
  'mobile-large-nos': ['30px', { lineHeight: '45px' }],
  'mobile-secondary-text': ['12px', { lineHeight: '18px' }],
  'mobile-tertiary-text': ['10px', { lineHeight: '15px' }],
};

const colorVar = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

const colors = {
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
};

const spacing = {
  'space-4': '0.25rem',
  'space-8': '0.5rem',
  'space-12': '0.75rem',
  'space-16': '1rem',
  'space-24': '1.5rem',
  'space-32': '2rem',
  'space-48': '3rem',
  'space-64': '4rem',
  'space-96': '6rem',
};

const borderRadius = {
  button: '0.75rem',
  'small-card': '0.75rem',
  pill: '6.1875rem',
  input: '0.5rem',
  'large-card': '1.5rem',
};

module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './features/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors,
      spacing,
      borderRadius,
      fontFamily: {
        sans: ['Mulish-Regular', 'system-ui', 'sans-serif'],
        serif: ['DentonTest-Medium', 'Georgia', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        mulish: ['Mulish-Regular', 'system-ui'],
        'mulish-bold': ['Mulish-Bold', 'system-ui'],
        'mulish-extrabold': ['Mulish-ExtraBold', 'system-ui'],
        'denton-medium': ['DentonTest-Medium', 'serif'],
        'denton-bold': ['DentonTest-Bold', 'serif'],
        rounded: ['ui-rounded', 'system-ui'],
      },
      fontSize: {
        ...fontScale,
        xs: fontScale['mobile-tertiary-text'],
        sm: fontScale['mobile-secondary-text'],
        base: fontScale['mobile-body-text'],
        lg: fontScale['mobile-heading-3'],
        xl: fontScale['mobile-heading-2'],
        '2xl': fontScale['mobile-heading-1'],
        '3xl': fontScale['mobile-large-nos'],
        '4xl': fontScale['mobile-h1-nos-only'],
      },
      boxShadow: {
        card: '0 6px 24px rgba(15, 23, 42, 0.08)',
        modal: '0 -8px 32px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};
