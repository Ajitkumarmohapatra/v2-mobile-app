/**
 * Magic-login links — handing a web visitor over to the installed app.
 *
 * A magic link is opened wherever the message was read, which on a phone is a
 * browser. If the app is on that device it is where the person belongs: the
 * session lands on the surface they will actually keep using, and the web copy
 * never holds a credential it does not need.
 *
 * Android is the only platform where a browser can answer "is the app here?"
 * without guessing. Chrome, Firefox and Samsung Internet all resolve an
 * `intent:` URL atomically — the app opens, or the browser navigates to the
 * declared fallback — so there is no timer, no visibility heuristic, and no
 * "page cannot be opened" dialog. iOS gives no equivalent, so an iOS visitor
 * signs in on the web, which works.
 *
 * @see https://developer.chrome.com/docs/android/intents
 */
import { Platform } from 'react-native';
import {
  APP_LOGIN_PATH,
  APP_SCHEME,
  appLoginWebFallbackUrl,
  type AppLoginParams,
} from './app-login';

export type WebPlatform = 'android' | 'ios' | 'other';

/**
 * Best-effort mobile-OS read from the user agent. Web only; native is `other`,
 * because native has nothing to hand off to.
 */
export function detectWebPlatform(): WebPlatform {
  if (Platform.OS !== 'web') return 'other';

  const nav = typeof navigator === 'undefined' ? undefined : navigator;
  const ua = (nav?.userAgent ?? '').toLowerCase();

  if (/android/.test(ua)) return 'android';

  // iPadOS 13+ reports itself as desktop Safari; touch points separate a real
  // Mac from an iPad pretending to be one.
  const isIos =
    /iphone|ipad|ipod/.test(ua) ||
    (/macintosh/.test(ua) && (nav?.maxTouchPoints ?? 0) > 1);

  return isIos ? 'ios' : 'other';
}

/**
 * Android browsers that will not resolve an `intent:` URL.
 *
 * `; wv)` is the marker every Android WebView stamps on its user agent, and the
 * apps below embed one to open links in place. A WebView hands an unknown
 * scheme back as `ERR_UNKNOWN_URL_SCHEME`, which replaces our screen with the
 * browser's own error page — so somebody who opened the link from a chat or a
 * feed would be left staring at a dead end instead of being signed in.
 *
 * Signing in on the web works everywhere, so an embedded browser simply skips
 * the offer rather than gambling on it.
 */
const ANDROID_EMBEDDED_BROWSER =
  /;\s*wv[);]|\bfb(?:an|av|_iab)\b|instagram|micromessenger|line\/|snapchat|linkedinapp|gsa\//;

function isEmbeddedAndroidBrowser(): boolean {
  const ua = (
    typeof navigator === 'undefined' ? '' : (navigator.userAgent ?? '')
  ).toLowerCase();
  return ANDROID_EMBEDDED_BROWSER.test(ua);
}

export type AppLoginHandoff =
  /** Nothing to offer — sign in here. */
  | { kind: 'none' }
  /** Android: fire `url`; the browser lands on `fallbackUrl` if no app answers. */
  | { kind: 'android-intent'; url: string; fallbackUrl: string };

/**
 * The Android `intent:` URL for this link.
 *
 * No `package=`: dev, UAT and production install under different application
 * ids and only our apps claim the `blinkmoney` scheme, so resolving by scheme
 * opens whichever build the person actually has. Pinning the store package
 * would make the handoff fail silently on every non-production device.
 *
 * `S.browser_fallback_url` is percent-encoded because the `#Intent;…;end`
 * block is `;`-delimited and a raw URL would end the extra early.
 */
function androidIntentUrl(params: AppLoginParams, fallbackUrl: string): string {
  const query = new URLSearchParams({
    userId: params.userId,
    token: params.token,
    ...(params.refreshToken ? { refreshToken: params.refreshToken } : {}),
    ...(params.referralCode ? { referralCode: params.referralCode } : {}),
  }).toString();

  return [
    `intent:/${APP_LOGIN_PATH}?${query}#Intent`,
    `scheme=${APP_SCHEME}`,
    'action=android.intent.action.VIEW',
    'category=android.intent.category.BROWSABLE',
    `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)}`,
    'end',
  ].join(';');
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
    url: androidIntentUrl(params, fallbackUrl),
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

  try {
    globalThis.location?.assign(handoff.url);
    return true;
  } catch {
    return false;
  }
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
