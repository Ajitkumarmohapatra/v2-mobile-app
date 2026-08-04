import { AppRoute } from '@/lib/routes';

/**
 * How the in-app browser should treat a navigation request.
 *
 * `web`      — render it in the WebView (https only).
 * `complete` — our own scheme; the journey is done, close and hand back.
 * `external` — a non-web scheme (UPI, tel, mailto); the OS must handle it.
 * `block`    — anything else, including plain http.
 */
export type InAppNavigationAction = 'web' | 'complete' | 'external' | 'block';

/** Our own deep-link scheme, used by providers to signal completion. */
const APP_SCHEME = 'blinkmoney:';

/** Our own web domain. Providers redirect back to a path under it. */
const APP_HOST_SUFFIX = 'blinkmoney.in';

/**
 * Paths a provider redirects to when a journey finishes.
 *
 * These are real routes in the app, so they resolve if a browser lands on
 * them — but inside the in-app browser we never want to *render* them. The
 * WebView closes instead and the flow behind it reads the outcome from its
 * own status poll. Add a path here whenever a provider gains a return URL.
 */
const CALLBACK_PATHS = new Set<string>([
  AppRoute.SipBankAccountMandateVerify,
  AppRoute.SipBankAccountMandateCallback,
  AppRoute.WealthKycVerifyWebView,
]);

function isAppCallback(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  const onOurDomain =
    host === APP_HOST_SUFFIX || host.endsWith(`.${APP_HOST_SUFFIX}`);
  if (!onOurDomain) return false;
  // Tolerate a trailing slash so `/path` and `/path/` both match.
  return CALLBACK_PATHS.has(url.pathname.replace(/\/+$/, '') || '/');
}

/**
 * Schemes we are willing to hand to the OS. Anything outside this list is
 * blocked rather than launched: a provider page should not be able to open
 * arbitrary apps on the user's device.
 */
const ALLOWED_EXTERNAL_SCHEMES = new Set([
  'upi:',
  'tel:',
  'mailto:',
  'intent:',
]);

export function getInAppNavigationAction(
  rawUrl: string,
): InAppNavigationAction {
  try {
    const url = new URL(rawUrl.trim());
    if (url.protocol === 'https:') {
      // A return URL on our own domain means the provider is done. Rendering
      // it would show the app's own 404 inside the browser instead of closing.
      return isAppCallback(url) ? 'complete' : 'web';
    }
    if (url.protocol === APP_SCHEME) return 'complete';
    // Plain http would downgrade a flow that carries identity or payment data.
    if (url.protocol === 'http:') return 'block';
    return ALLOWED_EXTERNAL_SCHEMES.has(url.protocol) ? 'external' : 'block';
  } catch {
    return 'block';
  }
}
