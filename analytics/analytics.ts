import { shouldDedupe } from '@/analytics/dedupe';
import { FIREBASE_ONLY_EVENT_NAMES } from '@/analytics/events';
import {
  sanitizeAnalyticsParams,
  templatizeScreenPath,
} from '@/analytics/sanitize';
import { firebaseProvider } from '@/analytics/tools/firebase/firebase.analytics';
import { posthogProvider } from '@/analytics/tools/posthog/posthog.analytics';
import type { AnalyticsParams, CleanParams } from '@/analytics/types';
import { getAppVersion } from '@/config/env';
import { Platform } from 'react-native';

/**
 * Analytics facade — the single entry point the app uses for all event
 * tracking. Fans every call out to each registered provider so callers never
 * import a vendor SDK directly. Add a provider by dropping a module in
 * `tools/<vendor>/` and registering it below.
 *
 * Meta is deliberately NOT a provider. The SDK stays configured — it still
 * answers `getMetaAnonymousId()` for device attribution — but it must receive
 * zero events from this app. Re-registering `metaProvider` here is not enough
 * to undo that on its own: `META_EVENTS_ENABLED` in
 * `tools/meta/meta.analytics.ts` is a second, independent stop.
 */

const providers = [firebaseProvider, posthogProvider];

/**
 * Marketing conversion events go to Firebase Analytics only — that is what
 * feeds Google Ads through the Firebase ↔ Google Ads link. PostHog does not
 * need a second copy of a conversion the backend already reports server-side.
 * See `CONVERSION_EVENT_NAMES`.
 */
const firebaseOnlyProviders = [firebaseProvider];

function providersForEvent(event: string) {
  return FIREBASE_ONLY_EVENT_NAMES.has(event)
    ? firebaseOnlyProviders
    : providers;
}

let initialized = false;

function cleanParams(params?: AnalyticsParams): CleanParams {
  const present = Object.fromEntries(
    Object.entries(params ?? {}).filter(
      ([, v]) => v !== undefined && v !== null,
    ),
  ) as CleanParams;
  // Last line of defence before anything leaves the app. Call sites are typed
  // to scalars, so a whole response object cannot be spread in — but a single
  // sensitive scalar still can, and this is the one place every event passes.
  return sanitizeAnalyticsParams(present);
}

function withBaseParams(params: CleanParams): CleanParams {
  return {
    ...params,
    platform: Platform.OS,
    app_version: getAppVersion(),
  };
}

export async function initAnalytics(): Promise<void> {
  if (initialized) return;
  initialized = true;
  await Promise.all(providers.map((p) => p.init()));
}

export function logEvent(event: string, params?: AnalyticsParams): void {
  const clean = withBaseParams(cleanParams(params));
  if (shouldDedupe(event, clean, Date.now())) return;
  providersForEvent(event).forEach((p) => p.track(event, clean));
}

export function logScreenView(name: string, params?: AnalyticsParams): void {
  const clean = withBaseParams(cleanParams(params));
  // Templated here rather than at the call sites so no screen can bypass it.
  // `usePathname()` hands us the resolved path, so `/wealth/sip/[sipId]`
  // arrives carrying a real order id — which would make `screen_name` a
  // high-cardinality dimension holding customer data.
  providers.forEach((p) => p.screen(templatizeScreenPath(name), clean));
}

export function setAnalyticsUserId(
  userId: string | null,
  traits?: AnalyticsParams,
): void {
  if (!userId) {
    providers.forEach((p) => p.reset());
    return;
  }
  const clean = cleanParams(traits);
  providers.forEach((p) => p.identify(userId, clean));
}
