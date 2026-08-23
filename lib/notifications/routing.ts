import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { logWarn } from '@/lib/observability/logging';
import { AppRoute } from '@/lib/routes';
import { router, type Href } from 'expo-router';

export type NotificationPayload = Record<string, unknown>;

/** Where a routed payload came from. Carried into analytics as `source`. */
export type NotificationSource =
  | 'firebase-messaging'
  | 'firebase-initial'
  | 'clevertap'
  | 'clevertap-initial'
  | 'expo-notifications';

/**
 * Keys a deep link can arrive under. `wzrk_dl` is CleverTap's; the rest are
 * what our own backend campaigns send.
 */
const DEEP_LINK_KEYS = [
  'wzrk_dl',
  'deepLink',
  'deeplink',
  'deep_link',
  'url',
  'link',
] as const;

/** Keys that identify the campaign behind a notification, for attribution. */
const CAMPAIGN_ID_KEYS = [
  'wzrk_id',
  'wzrk_pivot',
  'campaign_id',
  'notification_id',
] as const;

/** Hosts whose https links are ours and may be routed in-app. */
const INTERNAL_HOSTS = new Set([
  'app.blinkmoney.in',
  'www.app.blinkmoney.in',
  'blinkmoney.in',
  'www.blinkmoney.in',
]);

const STATIC_ROUTES: ReadonlySet<string> = new Set(
  Object.values(AppRoute).filter((route) => !route.includes('[')),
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

function isAllowedInternalPath(path: string): boolean {
  const normalized =
    path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  if (STATIC_ROUTES.has(normalized)) return true;
  return ROUTE_PATTERNS.some((pattern) => pattern.test(normalized));
}

function normalizeNotificationHref(rawValue: string): Href | null {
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
      INTERNAL_HOSTS.has(url.hostname)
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

function candidatePayloads(
  payload: NotificationPayload,
): NotificationPayload[] {
  const nested = payload.data;
  return nested && typeof nested === 'object' && !Array.isArray(nested)
    ? [payload, nested as NotificationPayload]
    : [payload];
}

function extractNotificationDeepLink(
  payload: NotificationPayload | null | undefined,
): Href | null {
  if (!payload) return null;

  for (const candidate of candidatePayloads(payload)) {
    for (const key of DEEP_LINK_KEYS) {
      const value = candidate[key];
      if (typeof value !== 'string') continue;
      const href = normalizeNotificationHref(value);
      if (href) return href;
    }
  }

  return null;
}

function extractCampaignId(
  payload: NotificationPayload | null | undefined,
): string | undefined {
  if (!payload) return undefined;
  for (const candidate of candidatePayloads(payload)) {
    for (const key of CAMPAIGN_ID_KEYS) {
      const value = candidate[key];
      if (typeof value === 'string' && value) return value;
    }
  }
  return undefined;
}

/**
 * One tap must open one screen.
 *
 * A single tap reaches us more than once by design: on a cold start CleverTap
 * replays the buffered click to the listener AND `getInitialUrl` resolves with
 * the same link, and FCM's `getInitialNotification` overlaps with the
 * expo-notifications response listener the same way.
 *
 * The key is the resolved href plus a per-delivery message id when there is
 * one. `wzrk_id` is deliberately excluded: it identifies the campaign send
 * rather than the delivery, so two reminders from one campaign share it and
 * keying on it would swallow the second tap entirely. Deliberately time-boxed
 * too — someone who taps the same campaign again ten minutes later means it.
 */
const DEDUPE_WINDOW_MS = 10_000;
const MAX_SEEN = 20;
const seen = new Map<string, number>();

/** Per-delivery ids only. See the note above for why `wzrk_id` is not one. */
function messageIdOf(payload: NotificationPayload): string | undefined {
  for (const candidate of candidatePayloads(payload)) {
    for (const key of ['fcmMessageId', 'google.message_id']) {
      const value = candidate[key];
      if (typeof value === 'string' && value) return value;
    }
  }
  return undefined;
}

/**
 * Checked AFTER the deep link resolves, so a payload with nothing to route
 * never consumes a slot and never suppresses a later, real one. Keying on the
 * href is also what lets `getInitialUrl`'s bare string — which carries no id at
 * all — collapse into the click event that describes the same tap.
 */
function alreadyRouted(
  payload: NotificationPayload | null | undefined,
  href: Href,
  now: number,
): boolean {
  const key = `${(payload && messageIdOf(payload)) ?? ''}|${String(href)}`;

  const last = seen.get(key);
  if (last !== undefined && now - last < DEDUPE_WINDOW_MS) return true;

  seen.set(key, now);
  if (seen.size > MAX_SEEN) {
    const oldest = seen.keys().next().value;
    if (oldest !== undefined) seen.delete(oldest);
  }
  return false;
}

let routerReady = false;
let pendingHref: Href | null = null;

/** Called by the root layout once the navigation tree can accept a push. */
export function markNotificationRouterReady(): void {
  routerReady = true;
  const href = pendingHref;
  pendingHref = null;
  if (href) push(href, 'pending');
}

function push(href: Href, source: string): boolean {
  try {
    router.push(href);
    return true;
  } catch (error) {
    logWarn(`[notifications] deep link push failed (${source})`, error);
    return false;
  }
}

export function routeNotificationPayload(
  payload: NotificationPayload | null | undefined,
  source: NotificationSource,
): boolean {
  const href = extractNotificationDeepLink(payload);
  const duplicate = href ? alreadyRouted(payload, href, Date.now()) : false;

  logEvent(ANALYTICS_EVENT_NAMES.NOTIFICATION_OPENED, {
    source,
    campaign_id: extractCampaignId(payload),
    deep_link: typeof href === 'string' ? href : undefined,
    has_deep_link: Boolean(href),
    // Surfaced rather than dropped: a tap that resolved but collapsed into an
    // earlier one is a fact worth seeing in the funnel.
    duplicate,
  });

  if (!href || duplicate) return false;

  if (!routerReady) {
    pendingHref = href;
    return true;
  }

  return push(href, source);
}

/** Route a bare deep-link string (CleverTap's `getInitialUrl` hands us one). */
export function routeNotificationUrl(
  url: string | null | undefined,
  source: NotificationSource,
): boolean {
  if (!url) return false;
  return routeNotificationPayload({ url }, source);
}
