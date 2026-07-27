import { colorScheme } from 'nativewind';
import { useEffect } from 'react';

import { ROUTE_PREFIX } from '@/lib/routes';
import { useThemeStore, type ThemePreference } from '@/store/theme';

export type AppColorScheme = 'light' | 'dark' | 'system';

export function isLightOnlyRoute(pathname: string): boolean {
  return (
    pathname.startsWith(ROUTE_PREFIX.signup) ||
    pathname.startsWith(`${ROUTE_PREFIX.sip}/`)
  );
}

export function resolveColorScheme(
  preference: ThemePreference,
  lightOnly: boolean,
): AppColorScheme {
  return lightOnly ? 'light' : preference;
}

colorScheme.set(
  resolveColorScheme(useThemeStore.getState().themePreference, false),
);

export function useAppTheme(pathname: string): AppColorScheme {
  const preference = useThemeStore((s) => s.themePreference);
  const scheme = resolveColorScheme(preference, isLightOnlyRoute(pathname));

  useEffect(() => {
    colorScheme.set(scheme);
  }, [scheme]);

  return scheme;
}
