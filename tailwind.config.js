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
  bg: { DEFAULT: colorVar('bg'), muted: colorVar('bg-muted') },
  surface: { DEFAULT: colorVar('surface'), muted: colorVar('surface-muted') },
  fg: {
    DEFAULT: colorVar('fg'),
    muted: colorVar('fg-muted'),
    faint: colorVar('fg-faint'),
  },
  border: {
    DEFAULT: colorVar('border'),
    soft: colorVar('border-soft'),
    strong: colorVar('border-strong'),
  },
  primary: {
    DEFAULT: colorVar('primary'),
    ink: colorVar('primary-ink'),
    soft: colorVar('primary-soft'),
  },
  accent: {
    DEFAULT: colorVar('accent'),
    strong: colorVar('accent-strong'),
    soft: colorVar('accent-soft'),
    ink: colorVar('accent-ink'),
  },
  info: { DEFAULT: colorVar('info'), soft: colorVar('info-soft') },
  success: { DEFAULT: colorVar('success'), soft: colorVar('success-soft') },
  warning: { DEFAULT: colorVar('warning'), soft: colorVar('warning-soft') },
  danger: { DEFAULT: colorVar('danger'), soft: colorVar('danger-soft') },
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
