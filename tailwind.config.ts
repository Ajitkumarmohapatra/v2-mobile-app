// @ts-expect-error nativewind/preset ships an untyped CommonJS module (empty .d.ts).
import nativewindPreset from 'nativewind/preset';
import type { Config } from 'tailwindcss';
import {
  borderRadius,
  fontScale,
  layoutHeights,
  layoutWidths,
  lineHeights,
  responsiveScreens,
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
    fontSize: fontScale,
    lineHeight: lineHeights,
    extend: {
      colors: tailwindColors,
      spacing,
      screens: responsiveScreens,
      maxWidth: layoutWidths,
      maxHeight: layoutHeights,
      borderRadius,
      fontFamily: tailwindFontFamily,
      boxShadow: shadows,
    },
  },
  plugins: [],
};

export default config;
