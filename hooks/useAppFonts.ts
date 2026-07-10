import { useFonts } from 'expo-font';

const APP_FONTS = {
  'Mulish-Regular': require('@/assets/fonts/Mulish-Regular.ttf'),
  'Mulish-Medium': require('@/assets/fonts/Mulish-Medium.ttf'),
  'Mulish-SemiBold': require('@/assets/fonts/Mulish-SemiBold.ttf'),
  'Mulish-Bold': require('@/assets/fonts/Mulish-Bold.ttf'),
  'Mulish-ExtraBold': require('@/assets/fonts/Mulish-ExtraBold.ttf'),
  /** Interim stand-ins until Denton Test files are bundled. */
  'DentonTest-Medium': require('@/assets/fonts/Mulish-Bold.ttf'),
  'DentonTest-Bold': require('@/assets/fonts/Mulish-ExtraBold.ttf'),
} as const;

/** Load BM Design fonts (Mulish + Denton aliases). */
export function useAppFonts(): boolean {
  const [loaded] = useFonts(APP_FONTS);

  return loaded;
}
