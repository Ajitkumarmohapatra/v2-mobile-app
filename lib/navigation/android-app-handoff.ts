/**
 * Handing a web visitor over to the installed app.
 *
 * Android is the only platform where a browser can answer "is the app here?"
 * without guessing. Chrome, Firefox and Samsung Internet all resolve an
 * `intent:` URL atomically — the app opens, or the browser navigates to the
 * declared fallback — so there is no timer, no visibility heuristic, and no
 * "page cannot be opened" dialog. iOS gives no equivalent: there, a link that
 * is going to open the app has already done so via a Universal Link before any
 * of our JavaScript runs.
 *
 * @see https://developer.chrome.com/docs/android/intents
 */
import { Platform } from 'react-native';

/**
 * Marks a page load that has already offered the native app and must not offer
 * it again. The fallback URL carries it back when no app answered the intent;
 * without it, a device without the app bounces between browser and intent
 * forever.
 */
export const HANDOFF_PARAM = 'handoff';
export const HANDOFF_SETTLED = 'web';

export function isHandoffSettled(
  value: string | string[] | undefined,
): boolean {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return raw === HANDOFF_SETTLED;
}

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
 * apps below embed one to open links in place — WhatsApp, Instagram and the
 * rest of the places a campaign link is actually tapped. A WebView hands an
 * unknown scheme back as `ERR_UNKNOWN_URL_SCHEME`, which replaces our screen
 * with the browser's own error page — so somebody who opened the link from a
 * chat or a feed would be left staring at a dead end.
 *
 * The web app renders the same screens, so an embedded browser simply skips the
 * offer rather than gambling on it.
 */
const ANDROID_EMBEDDED_BROWSER =
  /;\s*wv[);]|\bfb(?:an|av|_iab)\b|instagram|micromessenger|line\/|snapchat|linkedinapp|gsa\//;

export function isEmbeddedAndroidBrowser(): boolean {
  const ua = (
    typeof navigator === 'undefined' ? '' : (navigator.userAgent ?? '')
  ).toLowerCase();
  return ANDROID_EMBEDDED_BROWSER.test(ua);
}

/**
 * The Android `intent:` URL for an in-app path.
 *
 * No `package=`: dev, UAT and production install under different application
 * ids and only our apps claim the `blinkmoney` scheme, so resolving by scheme
 * opens whichever build the person actually has. Pinning the store package
 * would make the handoff fail silently on every non-production device.
 *
 * `S.browser_fallback_url` is percent-encoded because the `#Intent;…;end`
 * block is `;`-delimited and a raw URL would end the extra early.
 */
export function androidIntentUrl(options: {
  scheme: string;
  /** Rooted in-app path, e.g. `/wealth/sip/bank-account/mandate`. */
  path: string;
  /** Already-encoded query string, without the leading `?`. */
  query?: string;
  /** Where the browser lands when no app answers. */
  fallbackUrl: string;
}): string {
  const { scheme, path, query, fallbackUrl } = options;

  return [
    `intent:/${path.replace(/^\/+/, '/')}${query ? `?${query}` : ''}#Intent`,
    `scheme=${scheme}`,
    'action=android.intent.action.VIEW',
    'category=android.intent.category.BROWSABLE',
    `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)}`,
    'end',
  ].join(';');
}

/**
 * Fire a built `intent:` URL.
 *
 * `assign` rather than `replace`: the fallback navigation is the browser's, and
 * leaving this entry in history is what lets Back return to the message the
 * link came from instead of skipping past it.
 *
 * @returns `false` when the browser refused the URL outright, so the caller can
 * fall through to the web rather than sitting on a dead screen.
 */
export function startAndroidIntent(url: string): boolean {
  try {
    globalThis.location?.assign(url);
    return true;
  } catch {
    return false;
  }
}
