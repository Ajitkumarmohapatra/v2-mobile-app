/**
 * Magic-login links — handing a web visitor over to the installed app.
 *
 * A magic link is opened wherever the message was read, which on a phone is a
 * browser. If the app is on that device it is where the person belongs: the
 * session lands on the surface they will actually keep using, and the web copy
 * never holds a credential it does not need.
 *
 * The handoff itself is Android-only and generic — see
 * `lib/navigation/android-app-handoff`. What is specific here is the payload:
 * the link carries a live bearer token, so the fallback URL, the "already
 * offered" latch and the address-bar scrub all exist to keep that token from
 * outliving the moment it is read.
 */
import {
  androidIntentUrl,
  detectWebPlatform,
  isEmbeddedAndroidBrowser,
  startAndroidIntent,
} from '@/lib/navigation/android-app-handoff';
import { Platform } from 'react-native';
import {
  APP_LOGIN_PATH,
  APP_SCHEME,
  appLoginWebFallbackUrl,
  type AppLoginParams,
} from './app-login';

export type AppLoginHandoff =
  /** Nothing to offer — sign in here. */
  | { kind: 'none' }
  /** Android: fire `url`; the browser lands on `fallbackUrl` if no app answers. */
  | { kind: 'android-intent'; url: string; fallbackUrl: string };

/**
 * The `intent:` URL for this link — the shared builder, with the login
 * parameters as the query.
 */
function appLoginIntentUrl(
  params: AppLoginParams,
  fallbackUrl: string,
): string {
  const query = new URLSearchParams({
    userId: params.userId,
    token: params.token,
    ...(params.refreshToken ? { refreshToken: params.refreshToken } : {}),
    ...(params.referralCode ? { referralCode: params.referralCode } : {}),
  }).toString();

  return androidIntentUrl({
    scheme: APP_SCHEME,
    path: APP_LOGIN_PATH,
    query,
    fallbackUrl,
  });
}

/**
 * What, if anything, to offer this visitor before signing them in here.
 *
 * @param settled `true` once a handoff has already been offered on this link —
 * the flag the fallback URL carries back. Offering twice is an infinite bounce
 * between the browser and an app that is not installed.
 */
export function resolveAppLoginHandoff(
  params: AppLoginParams,
  options: { settled: boolean },
): AppLoginHandoff {
  if (options.settled) return { kind: 'none' };
  if (detectWebPlatform() !== 'android') return { kind: 'none' };
  if (isEmbeddedAndroidBrowser()) return { kind: 'none' };

  const origin = globalThis.location?.origin;
  if (!origin || typeof globalThis.location?.assign !== 'function') {
    return { kind: 'none' };
  }

  const fallbackUrl = appLoginWebFallbackUrl(params, origin);
  return {
    kind: 'android-intent',
    url: appLoginIntentUrl(params, fallbackUrl),
    fallbackUrl,
  };
}

/**
 * Fire a resolved handoff.
 *
 * `assign` rather than `replace`: the fallback navigation is the browser's, and
 * leaving this entry in history is what lets Back return to the message the
 * link came from instead of skipping past it.
 *
 * @returns `false` when the browser refused the URL outright, so the caller can
 * fall through to signing in on the web rather than sitting on a dead screen.
 */
export function startAppLoginHandoff(handoff: AppLoginHandoff): boolean {
  if (handoff.kind !== 'android-intent') return false;
  return startAndroidIntent(handoff.url);
}

/**
 * Strip the credentials out of the address bar, keeping the router's own
 * history state.
 *
 * A magic link's token is a live bearer credential, and after it has been read
 * into memory the copy in the URL is nothing but exposure: browser history, tab
 * restore, a shared screen, and the `Referer` header of anything the page loads
 * next. Doing it here rather than waiting for the post-login redirect means the
 * window is a few milliseconds instead of a whole network round trip.
 */
export function scrubAppLoginUrl(): void {
  if (Platform.OS !== 'web') return;

  const apply = () => {
    const history = globalThis.history;
    const pathname = globalThis.location?.pathname;
    if (!history?.replaceState || !pathname) return;
    if (!globalThis.location?.search) return;

    try {
      history.replaceState(history.state, '', pathname);
    } catch {
      // A sandboxed or cross-origin frame refuses this. Nothing else here
      // depends on it, and the post-login redirect replaces the URL anyway.
    }
  };

  // Twice, because React runs a child's effects before its parents'. This is
  // called from the screen, and the navigation container above it writes the
  // address bar from its own linking effect — which therefore runs *after* and
  // puts the credentials straight back. The first call closes the window in
  // every other case; the timeout lands after the whole commit, container
  // included. Both are no-ops once the query is gone.
  apply();
  globalThis.setTimeout?.(apply, 0);
}
