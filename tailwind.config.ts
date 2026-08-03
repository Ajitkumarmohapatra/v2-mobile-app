// @ts-expect-error nativewind/preset ships an untyped CommonJS module (empty .d.ts).
import nativewindPreset from 'nativewind/preset';
import type { Config } from 'tailwindcss';
import {
  borderRadius,
  fontScale,
  lineHeights,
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
    // Overrides — NOT `extend` — so Tailwind's default `text-xs`…`text-9xl`
    // scale is deleted rather than sitting alongside the design system. The
    // Figma Mobile styles are the only sizes that exist; anything off-scale
    // now fails to resolve instead of silently shipping.
    fontSize: fontScale,
    // Likewise an override: `leading-none`/`leading-tight`/`leading-6` are
    // gone. What is left is `leading-120`/`130`/`150`, whose values are the
    // unitless ratios NativeWind can actually apply — a `%` line height parses
    // to `undefined` and renders as nothing at all.
    lineHeight: lineHeights,
    extend: {
      colors: tailwindColors,
      spacing,
      borderRadius,
      fontFamily: tailwindFontFamily,
      boxShadow: shadows,
    },
  },
  plugins: [],
};

export default config;
