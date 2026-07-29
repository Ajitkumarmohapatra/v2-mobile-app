import { useFonts } from 'expo-font';

/**
 * Every bundled face, keyed by the exact name used in `fontFamily` / the
 * NativeWind `font-*` utilities generated in `lib/theme/theme-tokens.ts`.
 *
 * Helvetica Neue LT W1G covers all text; JetBrains Mono covers numerals,
 * inputs and any tabular surface.
 */
const HELVETICA_FONTS = {
  'HelveticaNeue-UltraLight': require('@/assets/fonts/HelveticaNeue-UltraLight.otf'),
  'HelveticaNeue-UltraLightItalic': require('@/assets/fonts/HelveticaNeue-UltraLightItalic.otf'),
  'HelveticaNeue-UltraLightCondensed': require('@/assets/fonts/HelveticaNeue-UltraLightCondensed.otf'),
  'HelveticaNeue-UltraLightCondensedItalic': require('@/assets/fonts/HelveticaNeue-UltraLightCondensedItalic.otf'),
  'HelveticaNeue-UltraLightExtended': require('@/assets/fonts/HelveticaNeue-UltraLightExtended.otf'),
  'HelveticaNeue-UltraLightExtendedItalic': require('@/assets/fonts/HelveticaNeue-UltraLightExtendedItalic.otf'),

  'HelveticaNeue-Thin': require('@/assets/fonts/HelveticaNeue-Thin.otf'),
  'HelveticaNeue-ThinItalic': require('@/assets/fonts/HelveticaNeue-ThinItalic.otf'),
  'HelveticaNeue-ThinCondensed': require('@/assets/fonts/HelveticaNeue-ThinCondensed.otf'),
  'HelveticaNeue-ThinCondensedItalic': require('@/assets/fonts/HelveticaNeue-ThinCondensedItalic.otf'),
  'HelveticaNeue-ThinExtended': require('@/assets/fonts/HelveticaNeue-ThinExtended.otf'),
  'HelveticaNeue-ThinExtendedItalic': require('@/assets/fonts/HelveticaNeue-ThinExtendedItalic.otf'),

  'HelveticaNeue-Light': require('@/assets/fonts/HelveticaNeue-Light.otf'),
  'HelveticaNeue-LightItalic': require('@/assets/fonts/HelveticaNeue-LightItalic.otf'),
  'HelveticaNeue-LightCondensed': require('@/assets/fonts/HelveticaNeue-LightCondensed.otf'),
  'HelveticaNeue-LightCondensedItalic': require('@/assets/fonts/HelveticaNeue-LightCondensedItalic.otf'),
  'HelveticaNeue-LightExtended': require('@/assets/fonts/HelveticaNeue-LightExtended.otf'),
  'HelveticaNeue-LightExtendedItalic': require('@/assets/fonts/HelveticaNeue-LightExtendedItalic.otf'),

  'HelveticaNeue-Regular': require('@/assets/fonts/HelveticaNeue-Regular.otf'),
  'HelveticaNeue-RegularItalic': require('@/assets/fonts/HelveticaNeue-RegularItalic.otf'),
  'HelveticaNeue-RegularCondensed': require('@/assets/fonts/HelveticaNeue-RegularCondensed.otf'),
  'HelveticaNeue-RegularCondensedItalic': require('@/assets/fonts/HelveticaNeue-RegularCondensedItalic.otf'),
  'HelveticaNeue-RegularExtended': require('@/assets/fonts/HelveticaNeue-RegularExtended.otf'),
  'HelveticaNeue-RegularExtendedItalic': require('@/assets/fonts/HelveticaNeue-RegularExtendedItalic.otf'),

  'HelveticaNeue-Medium': require('@/assets/fonts/HelveticaNeue-Medium.otf'),
  'HelveticaNeue-MediumItalic': require('@/assets/fonts/HelveticaNeue-MediumItalic.otf'),
  'HelveticaNeue-MediumCondensed': require('@/assets/fonts/HelveticaNeue-MediumCondensed.otf'),
  'HelveticaNeue-MediumCondensedItalic': require('@/assets/fonts/HelveticaNeue-MediumCondensedItalic.otf'),
  'HelveticaNeue-MediumExtended': require('@/assets/fonts/HelveticaNeue-MediumExtended.otf'),
  'HelveticaNeue-MediumExtendedItalic': require('@/assets/fonts/HelveticaNeue-MediumExtendedItalic.otf'),

  'HelveticaNeue-Bold': require('@/assets/fonts/HelveticaNeue-Bold.otf'),
  'HelveticaNeue-BoldItalic': require('@/assets/fonts/HelveticaNeue-BoldItalic.otf'),
  'HelveticaNeue-BoldCondensed': require('@/assets/fonts/HelveticaNeue-BoldCondensed.otf'),
  'HelveticaNeue-BoldCondensedItalic': require('@/assets/fonts/HelveticaNeue-BoldCondensedItalic.otf'),
  'HelveticaNeue-BoldExtended': require('@/assets/fonts/HelveticaNeue-BoldExtended.otf'),
  'HelveticaNeue-BoldExtendedItalic': require('@/assets/fonts/HelveticaNeue-BoldExtendedItalic.otf'),

  'HelveticaNeue-Heavy': require('@/assets/fonts/HelveticaNeue-Heavy.otf'),
  'HelveticaNeue-HeavyItalic': require('@/assets/fonts/HelveticaNeue-HeavyItalic.otf'),
  'HelveticaNeue-HeavyCondensed': require('@/assets/fonts/HelveticaNeue-HeavyCondensed.otf'),
  'HelveticaNeue-HeavyCondensedItalic': require('@/assets/fonts/HelveticaNeue-HeavyCondensedItalic.otf'),
  'HelveticaNeue-HeavyExtended': require('@/assets/fonts/HelveticaNeue-HeavyExtended.otf'),
  'HelveticaNeue-HeavyExtendedItalic': require('@/assets/fonts/HelveticaNeue-HeavyExtendedItalic.otf'),

  'HelveticaNeue-Black': require('@/assets/fonts/HelveticaNeue-Black.otf'),
  'HelveticaNeue-BlackItalic': require('@/assets/fonts/HelveticaNeue-BlackItalic.otf'),
  'HelveticaNeue-BlackCondensed': require('@/assets/fonts/HelveticaNeue-BlackCondensed.otf'),
  'HelveticaNeue-BlackCondensedItalic': require('@/assets/fonts/HelveticaNeue-BlackCondensedItalic.otf'),
  'HelveticaNeue-BlackExtended': require('@/assets/fonts/HelveticaNeue-BlackExtended.otf'),
  'HelveticaNeue-BlackExtendedItalic': require('@/assets/fonts/HelveticaNeue-BlackExtendedItalic.otf'),

  /** Extra Black ships in the condensed cut only. */
  'HelveticaNeue-ExtraBlackCondensed': require('@/assets/fonts/HelveticaNeue-ExtraBlackCondensed.otf'),
  'HelveticaNeue-ExtraBlackCondensedItalic': require('@/assets/fonts/HelveticaNeue-ExtraBlackCondensedItalic.otf'),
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

const APP_FONTS = { ...HELVETICA_FONTS, ...MONO_FONTS };

/** Load the app's two families: Helvetica Neue + JetBrains Mono. */
export function useAppFonts(): boolean {
  const [loaded] = useFonts(APP_FONTS);

  return loaded;
}
