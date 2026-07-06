import {
  Mulish_400Regular,
  Mulish_700Bold,
  Mulish_800ExtraBold,
} from '@expo-google-fonts/mulish';
import { useFonts } from 'expo-font';

/** Load BM Design body fonts. Denton serif files belong in `assets/fonts/` when available. */
export function useAppFonts(): boolean {
  const [loaded] = useFonts({
    'Mulish-Regular': Mulish_400Regular,
    'Mulish-Bold': Mulish_700Bold,
    'Mulish-ExtraBold': Mulish_800ExtraBold,
  });

  return loaded;
}
