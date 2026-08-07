import { HOME_SCREEN_PARAM, type HomeScreenKey } from '@/lib/home/home-screen';
import { returnToScreen } from '@/lib/navigation/back-routing';
import { homeRoute } from '@/lib/routes';
import { router } from 'expo-router';

/**
 * Change the section while already standing on `/`.
 *
 * One query value on the route the caller is already on: no screen is pushed,
 * nothing above the section remounts, and Back is not left unwinding a trail
 * of tab presses. Use this only from inside the home shell — from anywhere
 * else the route has to be navigated to, which is {@link openHomeScreen}.
 */
export function switchHomeScreen(screen: HomeScreenKey): void {
  router.setParams({ [HOME_SCREEN_PARAM]: screen });
}

/**
 * Open Home at a given section from any other screen in the app.
 *
 * Deliberately not `navigate`: React Navigation's stack only reuses an
 * existing route on NAVIGATE when it is the one currently on top, so
 * navigating to `/` from a deeper screen pushes a *second* Home rather than
 * returning to the one already at the bottom. Popping to it — falling back to
 * a replace when there is nothing to pop — keeps `/` single and carries the
 * section parameter onto the route it lands on.
 */
export function openHomeScreen(screen: HomeScreenKey): void {
  returnToScreen(homeRoute(screen));
}
