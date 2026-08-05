import { useFonts } from 'expo-font';

/**
 * Every bundled face, keyed by the exact name used in `fontFamily` / the
 * NativeWind `font-*` utilities generated in `lib/theme/theme-tokens.ts`.
 *
 * Mulish is the app's only family — it covers prose, numerals, inputs and every
 * tabular surface, so `font-mono` resolves to it too. All eight weights ship in
 * upright and italic cuts; the keys below must stay in sync with the files
 * under `assets/fonts` and with `mulishWeights` / `mulishItalicWeights`.
 */
const MULISH_FONTS = {
  'Mulish-ExtraLight': require('@/assets/fonts/Mulish-ExtraLight.ttf'),
  'Mulish-Light': require('@/assets/fonts/Mulish-Light.ttf'),
  'Mulish-Regular': require('@/assets/fonts/Mulish-Regular.ttf'),
  'Mulish-Medium': require('@/assets/fonts/Mulish-Medium.ttf'),
  'Mulish-SemiBold': require('@/assets/fonts/Mulish-SemiBold.ttf'),
  'Mulish-Bold': require('@/assets/fonts/Mulish-Bold.ttf'),
  'Mulish-ExtraBold': require('@/assets/fonts/Mulish-ExtraBold.ttf'),
  'Mulish-Black': require('@/assets/fonts/Mulish-Black.ttf'),
} as const;

const MULISH_ITALIC_FONTS = {
  'Mulish-ExtraLightItalic': require('@/assets/fonts/Mulish-ExtraLightItalic.ttf'),
  'Mulish-LightItalic': require('@/assets/fonts/Mulish-LightItalic.ttf'),
  'Mulish-Italic': require('@/assets/fonts/Mulish-Italic.ttf'),
  'Mulish-MediumItalic': require('@/assets/fonts/Mulish-MediumItalic.ttf'),
  'Mulish-SemiBoldItalic': require('@/assets/fonts/Mulish-SemiBoldItalic.ttf'),
  'Mulish-BoldItalic': require('@/assets/fonts/Mulish-BoldItalic.ttf'),
  'Mulish-ExtraBoldItalic': require('@/assets/fonts/Mulish-ExtraBoldItalic.ttf'),
  'Mulish-BlackItalic': require('@/assets/fonts/Mulish-BlackItalic.ttf'),
} as const;

const APP_FONTS = { ...MULISH_FONTS, ...MULISH_ITALIC_FONTS };

/** Load the app's single family: Mulish, upright and italic. */
export function useAppFonts(): boolean {
  const [loaded] = useFonts(APP_FONTS);

  return loaded;
}
