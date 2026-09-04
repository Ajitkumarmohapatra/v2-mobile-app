import { AppRoute } from '@/lib/routes';
import type { Href } from 'expo-router';

/**
 * Turning an untrusted link into a route this app is willing to open.
 *
 * Every link that reaches the app from outside it — a push payload, a magic
 * link, a WhatsApp message, a marketing email — is authored somewhere we do not
 * control and arrives as a string. This module is the one place that decides
 * whether such a string names a real screen, and it answers from the route
 * registry itself rather than from a hand-kept list, so a route that is renamed
 * or deleted stops resolving the moment `AppRoute` changes.
 */

/** Hosts whose https links are ours and may be routed in-app. */
export const INTERNAL_LINK_HOSTS: ReadonlySet<string> = new Set([
  'app.blinkmoney.in',
  'www.app.blinkmoney.in',
  'blinkmoney.in',
  'www.blinkmoney.in',
]);

/**
 * Routes an inbound link may never open, however well-formed it is.
 *
 * `/app-login` installs a session straight from its query string. A magic link
 * is minted for one person and delivered to them; anything that merely *points*
 * at the route — a push payload authored in a campaign console, an `?to=` a
 * stranger typed — would be handing session installation to whoever wrote the
 * link. Magic links arrive as magic links, never as a redirect target.
 */
const BLOCKED_ROUTES: ReadonlySet<string> = new Set<string>([
  AppRoute.AppLogin,
]);

const STATIC_ROUTES: ReadonlySet<string> = new Set(
  Object.values(AppRoute).filter(
    (route) => !route.includes('[') && !BLOCKED_ROUTES.has(route),
  ),
);

/** `/wealth/sip/details/[sipId]` → `^/wealth/sip/details/[^/]+$`. */
const ROUTE_PATTERNS: readonly RegExp[] = Object.values(AppRoute)
  .filter((route) => route.includes('['))
  .map(
    (route) =>
      new RegExp(
        `^${route
          .split('/')
          .map((segment) => {
            if (!segment.startsWith('[') || !segment.endsWith(']')) {
              return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            }
            // `[...slug]` is expo-router's catch-all and swallows the rest of
            // the path, so it cannot compile to a single-segment matcher the
            // way `[sipId]` does — `/open/a/b` would be rejected.
            return segment.startsWith('[...') ? '.+' : '[^/]+';
          })
          .join('/')}$`,
      ),
  );

export function isAllowedInternalPath(path: string): boolean {
  const normalized =
    path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  if (BLOCKED_ROUTES.has(normalized)) return false;
  if (STATIC_ROUTES.has(normalized)) return true;
  return ROUTE_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * The in-app route a link names, or `null` when it names nothing we will open.
 *
 * Accepts the three spellings a link reaches us in: a rooted path
 * (`/wealth/sip/list`), our own scheme (`blinkmoney://wealth/sip/list`) and an
 * https URL on one of {@link INTERNAL_LINK_HOSTS}. Everything else — another
 * origin, another scheme, a path with no route behind it — is `null`, and the
 * caller decides what to do with a link it cannot honour.
 */
export function resolveInternalHref(rawValue: string): Href | null {
  const raw = rawValue.trim();
  if (!raw) return null;

  // `//host` is protocol-relative, not a path. Reject before it looks like one.
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    const path = raw.split('?')[0] ?? '';
    return isAllowedInternalPath(path) ? (raw as Href) : null;
  }

  try {
    const url = new URL(raw);

    if (url.protocol === 'blinkmoney:') {
      const path = `/${[url.hostname, url.pathname.replace(/^\/+/, '')]
        .filter(Boolean)
        .join('/')}`.replace(/\/+/g, '/');
      return isAllowedInternalPath(path)
        ? (`${path}${url.search}` as Href)
        : null;
    }

    if (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      INTERNAL_LINK_HOSTS.has(url.hostname)
    ) {
      const path = url.pathname || '/';
      return isAllowedInternalPath(path)
        ? (`${path}${url.search}` as Href)
        : null;
    }
  } catch {
    return null;
  }

  return null;
}
