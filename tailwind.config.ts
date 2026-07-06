// @ts-expect-error nativewind/preset ships an untyped CommonJS module (empty .d.ts).
import nativewindPreset from 'nativewind/preset';
import type { Config } from 'tailwindcss';
import {
  borderRadius,
  fontScale,
  shadows,
  spacing,
  tailwindColors,
  tailwindFontFamily,
} from './lib/theme/theme-tokens';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './features/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [nativewindPreset],
  theme: {
    extend: {
      colors: tailwindColors,
      spacing,
      borderRadius,
      fontFamily: tailwindFontFamily,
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
      boxShadow: shadows,
    },
  },
  plugins: [],
};

export default config;
