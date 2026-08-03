import { useFonts } from 'expo-font';

/**
 * Every bundled face, keyed by the exact name used in `fontFamily` / the
 * NativeWind `font-*` utilities generated in `lib/theme/theme-tokens.ts`.
 *
 * Mulish covers all text; JetBrains Mono covers numerals, inputs and any
 * tabular surface. Mulish ships upright cuts only — there is no italic,
 * condensed or extended file to register.
 */
const MULISH_FONTS = {
  'Mulish-Regular': require('@/assets/fonts/Mulish-Regular.ttf'),
  'Mulish-Medium': require('@/assets/fonts/Mulish-Medium.ttf'),
  'Mulish-SemiBold': require('@/assets/fonts/Mulish-SemiBold.ttf'),
  'Mulish-Bold': require('@/assets/fonts/Mulish-Bold.ttf'),
  'Mulish-ExtraBold': require('@/assets/fonts/Mulish-ExtraBold.ttf'),
} as const;

const MONO_FONTS = {
  'JetBrainsMono-Thin': require('@/assets/fonts/JetBrainsMono-Thin.ttf'),
  'JetBrainsMono-ThinItalic': require('@/assets/fonts/JetBrainsMono-ThinItalic.ttf'),
  'JetBrainsMono-ExtraLight': require('@/assets/fonts/JetBrainsMono-ExtraLight.ttf'),
  'JetBrainsMono-ExtraLightItalic': require('@/assets/fonts/JetBrainsMono-ExtraLightItalic.ttf'),
  'JetBrainsMono-Light': require('@/assets/fonts/JetBrainsMono-Light.ttf'),
  'JetBrainsMono-LightItalic': require('@/assets/fonts/JetBrainsMono-LightItalic.ttf'),
  'JetBrainsMono-Regular': require('@/assets/fonts/JetBrainsMono-Regular.ttf'),
  'JetBrainsMono-RegularItalic': require('@/assets/fonts/JetBrainsMono-RegularItalic.ttf'),
  'JetBrainsMono-Medium': require('@/assets/fonts/JetBrainsMono-Medium.ttf'),
  'JetBrainsMono-MediumItalic': require('@/assets/fonts/JetBrainsMono-MediumItalic.ttf'),
  'JetBrainsMono-SemiBold': require('@/assets/fonts/JetBrainsMono-SemiBold.ttf'),
  'JetBrainsMono-SemiBoldItalic': require('@/assets/fonts/JetBrainsMono-SemiBoldItalic.ttf'),
  'JetBrainsMono-Bold': require('@/assets/fonts/JetBrainsMono-Bold.ttf'),
  'JetBrainsMono-BoldItalic': require('@/assets/fonts/JetBrainsMono-BoldItalic.ttf'),
  'JetBrainsMono-ExtraBold': require('@/assets/fonts/JetBrainsMono-ExtraBold.ttf'),
  'JetBrainsMono-ExtraBoldItalic': require('@/assets/fonts/JetBrainsMono-ExtraBoldItalic.ttf'),
} as const;

const APP_FONTS = { ...MULISH_FONTS, ...MONO_FONTS };

/** Load the app's two families: Mulish + JetBrains Mono. */
export function useAppFonts(): boolean {
  const [loaded] = useFonts(APP_FONTS);

  return loaded;
}
