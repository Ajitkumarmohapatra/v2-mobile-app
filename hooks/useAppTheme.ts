import { colorScheme } from 'nativewind';
import { useEffect } from 'react';

import { useThemeStore } from '@/store/theme';

/** What NativeWind is told to render. `system` follows the OS itself. */
export type AppColorScheme = 'light' | 'dark' | 'system';

/**
 * Apply the saved preference before the first render.
 *
 * The theme store persists to MMKV, which is synchronous, so its state is
 * already rehydrated by the time this module is imported — a dark-theme user
 * never sees a light frame. Effects would run one frame too late.
 */
colorScheme.set(useThemeStore.getState().themePreference);

/**
 * Single owner of the app's colour scheme.
 *
 * Every screen follows the saved preference — there is no per-route override.
 * `system` is passed straight through to NativeWind so the OS toggle tracks
 * live rather than being snapshotted at mount.
 */
export function useAppTheme(): AppColorScheme {
  const preference = useThemeStore((s) => s.themePreference);

  useEffect(() => {
    colorScheme.set(preference);
  }, [preference]);

  return preference;
}
