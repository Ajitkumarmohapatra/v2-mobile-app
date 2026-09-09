import { shouldDedupe } from '@/analytics/dedupe';
import { DomainEventName } from '@/analytics/domain-events';
import { FIREBASE_ONLY_EVENT_NAMES } from '@/analytics/events';
import {
  sanitizeAnalyticsParams,
  templatizeScreenPath,
} from '@/analytics/sanitize';
import { getSessionId } from '@/analytics/session';
import { firebaseProvider } from '@/analytics/tools/firebase/firebase.analytics';
import { metaProvider } from '@/analytics/tools/meta/meta.analytics';
import { posthogProvider } from '@/analytics/tools/posthog/posthog.analytics';
import type { AnalyticsParams, CleanParams } from '@/analytics/types';
import { getDeviceContext } from '@/lib/device/device-info';
import { getLocationAnalyticsParams } from '@/lib/device/location-context';
import { getNetworkType } from '@/lib/device/network';
import { getActiveTheme } from '@/lib/theme/active-theme';

const providers = [firebaseProvider, metaProvider, posthogProvider];

const firebaseOnlyProviders = [firebaseProvider];

const nonMetaProviders = providers.filter((p) => p !== metaProvider);

const DOMAIN_EVENT_WIRE_NAMES: ReadonlySet<string> = new Set<string>(
  Object.values(DomainEventName),
);

function providersForEvent(event: string) {
  if (FIREBASE_ONLY_EVENT_NAMES.has(event)) return firebaseOnlyProviders;
  if (DOMAIN_EVENT_WIRE_NAMES.has(event)) return nonMetaProviders;
  return providers;
}

let initialized = false;

function cleanParams(params?: AnalyticsParams): CleanParams {
  const present = Object.fromEntries(
    Object.entries(params ?? {}).filter(
      ([, v]) => v !== undefined && v !== null,
    ),
  ) as CleanParams;
  return sanitizeAnalyticsParams(present);
}

function withBaseParams(params: CleanParams): CleanParams {
  return {
    ...getDeviceContext(),
    app_theme: getActiveTheme(),
    session_id: getSessionId(),
    network_type: getNetworkType(),
    ...getLocationAnalyticsParams(),
    ...params,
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
