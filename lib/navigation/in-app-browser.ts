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
    if (url.protocol === 'https:') return 'web';
    if (url.protocol === APP_SCHEME) return 'complete';
    // Plain http would downgrade a flow that carries identity or payment data.
    if (url.protocol === 'http:') return 'block';
    return ALLOWED_EXTERNAL_SCHEMES.has(url.protocol) ? 'external' : 'block';
  } catch {
    return 'block';
  }
}
