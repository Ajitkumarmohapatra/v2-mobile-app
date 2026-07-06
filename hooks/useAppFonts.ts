import { useFonts } from 'expo-font';

/** Load BM Design body fonts. Denton serif files belong in `assets/fonts/` when available. */
export function useAppFonts(): boolean {
  const [loaded] = useFonts({});

  return loaded;
}
