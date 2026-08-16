import { AppRoute, routeWithSearchParams } from '@/lib/routes';
import type { Href } from 'expo-router';

const APP_ENTRY_PATHNAMES: ReadonlySet<string> = new Set<string>([
  AppRoute.Home,
  AppRoute.Signup,
  AppRoute.SignupVerifyMobile,
]);

export function isAppEntryRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const path = pathname.split('?')[0]?.replace(/\/+$/, '') || '/';
  return APP_ENTRY_PATHNAMES.has(path);
}

/**
 * Marks a screen the launch gate sent the user straight to.
 *
 * `/` resolves an unfinished user to the step they still owe us, and does it on
 * every mount — so that step can never treat Home as the screen behind it. It
 * used to: the redirect `replace`s `/` away, leaving one route in the stack, and
 * Back then fell to the native floor, which replaced Home back in, which
 * resolved the very same step again. Back did nothing, forever.
 *
 * A screen reached this way is the app's entry screen for this launch, so Back
 * closes the app exactly as it does on Home or on number entry. The marker only
 * survives on that one screen: every step forward mints its own route.
 */
export const APP_ENTRY_PARAM = 'entry';

export function launchEntryHref(target: Href): Href {
  return routeWithSearchParams(target, { [APP_ENTRY_PARAM]: 'launch' });
}

export function isLaunchEntryParam(
  value: string | string[] | undefined,
): boolean {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return raw === 'launch';
}
