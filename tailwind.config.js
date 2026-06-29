/** @type {import('tailwindcss').Config} */

const fontScale = {
  'display-lg': ['27px', { lineHeight: '29.7px' }],
  'display-md': ['23px', { lineHeight: '25.3px' }],
  'title-lg': ['17px', { lineHeight: '21.25px' }],
  'title-md': ['15px', { lineHeight: '18.75px' }],
  'body-lg': ['13px', { lineHeight: '16.25px' }],
  'body-md': ['12px', { lineHeight: '15px' }],
  'body-sm': ['11px', { lineHeight: '13.75px' }],
  'label-md': ['10px', { lineHeight: '13px' }],
  micro: ['9px', { lineHeight: '11.5px' }],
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
        sans: ['Mulish-Regular', 'system-ui'],
        mulish: ['Mulish-Regular', 'system-ui'],
        'mulish-medium': ['Mulish-Medium', 'system-ui'],
        'mulish-semibold': ['Mulish-SemiBold', 'system-ui'],
        'mulish-bold': ['Mulish-Bold', 'system-ui'],
        'mulish-extrabold': ['Mulish-ExtraBold', 'system-ui'],
        libre: ['LibreBaskerville-Regular', 'serif'],
        'libre-medium': ['LibreBaskerville-Medium', 'serif'],
        'libre-semibold': ['LibreBaskerville-SemiBold', 'serif'],
        'libre-bold': ['LibreBaskerville-Bold', 'serif'],
        serif: ['ui-serif', 'serif'],
        rounded: ['ui-rounded', 'system-ui'],
        mono: ['ui-monospace', 'monospace'],
      },
      fontSize: {
        ...fontScale,
        xs: fontScale['label-md'],
        sm: fontScale['body-sm'],
        base: fontScale['body-md'],
        lg: fontScale['body-lg'],
        xl: fontScale['title-md'],
        '2xl': fontScale['title-lg'],
        '3xl': fontScale['display-md'],
        '4xl': fontScale['display-lg'],
      },
      boxShadow: {
        card: '0 6px 24px rgba(15, 23, 42, 0.08)',
        modal: '0 -8px 32px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};
