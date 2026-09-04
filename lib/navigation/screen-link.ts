import { APP_SCHEME } from '@/lib/auth/app-login';
import { AppRoute } from '@/lib/routes';
import type { Href } from 'expo-router';
import {
  androidIntentUrl,
  detectWebPlatform,
  HANDOFF_PARAM,
  HANDOFF_SETTLED,
  isEmbeddedAndroidBrowser,
} from './android-app-handoff';
import { resolveInternalHref } from './internal-link-target';

/**
 * Links that open one named screen — the shape anything outside the app uses to
 * point at something inside it.
 *
 * A WhatsApp bot, a CRM email or a support agent needs to send "here is your
 * mandate page" without knowing anything about expo-router, and the same URL
 * has to work three ways: open the app on that screen when it is installed,
 * render that screen on the web when it is not, and survive being forwarded to
 * somebody the link was never minted for.
 *
 * `/open` is the carrier because it is already declared as an App Link and a
 * Universal Link (`app.json` intent filters, `public/.well-known/*`), so this
 * needs no native change and works on builds that are already installed. The
 * target rides in a query parameter rather than the path so the link keeps one
 * shape whatever it points at.
 *
 *   https://www.app.blinkmoney.in/open?to=%2Fwealth%2Fsip%2Fbank-account%2Fmandate
 */

/**
 * Origin links are minted against.
 *
 * The web app, not the marketing site: when the app is missing, the fallback
 * should be the same screen rendered on the web rather than a page that knows
 * nothing about the target. `www.` is deliberate — the apex redirects here, and
 * iOS refuses an association file it had to follow a redirect to reach, so a
 * link on the apex is a link iOS will not hand to the app.
 */
export const SCREEN_LINK_ORIGIN = 'https://www.app.blinkmoney.in';

/** Query key the target path rides in. */
export const SCREEN_LINK_PARAM = 'to';

/** `/open` and its catch-all form, which may never be a target themselves. */
function isOpenRoute(path: string): boolean {
  return path === AppRoute.Open || path.startsWith(`${AppRoute.Open}/`);
}

/**
 * The screen a `to=` names, or `null` when it names nothing we will open.
 *
 * Everything {@link resolveInternalHref} refuses is refused here — another
 * origin, a path with no route behind it, `/app-login` — and `/open` itself is
 * refused on top, because a link pointing at the router would resolve to the
 * router again and again.
 */
export function screenLinkTarget(raw: string | undefined): Href | null {
  if (!raw) return null;
  const href = resolveInternalHref(raw);
  if (!href) return null;
  return isOpenRoute(String(href).split('?')[0] ?? '') ? null : href;
}

function openLinkQuery(target: Href): string {
  return `${SCREEN_LINK_PARAM}=${encodeURIComponent(String(target))}`;
}

/**
 * The https link to send someone.
 *
 * `null` when the target is not a screen this app will open from outside, so a
 * caller cannot mint a link that dead-ends — validate before sending, not after
 * the message is delivered.
 */
export function screenLinkUrl(
  target: Href | string,
  options?: { origin?: string },
): string | null {
  const resolved = screenLinkTarget(String(target));
  if (!resolved) return null;

  const origin = (options?.origin ?? SCREEN_LINK_ORIGIN).replace(/\/+$/, '');
  return `${origin}${AppRoute.Open}?${openLinkQuery(resolved)}`;
}

/**
 * The custom-scheme form of the same link.
 *
 * What an "Open in app" control fires, and what a push payload carries: it
 * skips App Link verification entirely, which is the only thing that works from
 * a context where the OS never gets to resolve the https URL itself.
 */
export function screenDeepLinkUrl(target: Href | string): string | null {
  const resolved = screenLinkTarget(String(target));
  if (!resolved) return null;
  return `${APP_SCHEME}://${AppRoute.Open.replace(/^\/+/, '')}?${openLinkQuery(resolved)}`;
}

/**
 * Offering the app to a web visitor who landed on a screen link.
 *
 * Only Android, and only in a browser that will resolve an `intent:` URL — see
 * `android-app-handoff` for why an embedded WebView is skipped and why iOS gets
 * nothing. Unlike the magic-link handoff there is no credential at stake here,
 * so the fallback is simply this same page with the offer marked as spent: a
 * visitor without the app reads the screen on the web, which is the point of
 * minting the link against the web app's own origin.
 */
export type ScreenLinkHandoff =
  | { kind: 'none' }
  | { kind: 'android-intent'; url: string; fallbackUrl: string };

function webFallbackUrl(): string | null {
  const href = globalThis.location?.href;
  if (!href) return null;

  try {
    const url = new URL(href);
    url.searchParams.set(HANDOFF_PARAM, HANDOFF_SETTLED);
    return url.toString();
  } catch {
    return null;
  }
}

export function resolveScreenLinkHandoff(
  target: Href,
  options: { settled: boolean },
): ScreenLinkHandoff {
  if (options.settled) return { kind: 'none' };
  if (detectWebPlatform() !== 'android') return { kind: 'none' };
  if (isEmbeddedAndroidBrowser()) return { kind: 'none' };
  if (typeof globalThis.location?.assign !== 'function')
    return { kind: 'none' };

  const fallbackUrl = webFallbackUrl();
  if (!fallbackUrl) return { kind: 'none' };

  return {
    kind: 'android-intent',
    url: androidIntentUrl({
      scheme: APP_SCHEME,
      path: AppRoute.Open,
      query: openLinkQuery(target),
      fallbackUrl,
    }),
    fallbackUrl,
  };
}
