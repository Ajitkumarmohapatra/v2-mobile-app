import { shouldDedupe } from '@/analytics/dedupe';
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
 */

const providers = [firebaseProvider, posthogProvider];

let initialized = false;

function cleanParams(params?: AnalyticsParams): CleanParams {
  return Object.fromEntries(
    Object.entries(params ?? {}).filter(
      ([, v]) => v !== undefined && v !== null,
    ),
  ) as CleanParams;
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
  providers.forEach((p) => p.track(event, clean));
}

export function logScreenView(name: string, params?: AnalyticsParams): void {
  const clean = withBaseParams(cleanParams(params));
  providers.forEach((p) => p.screen(name, clean));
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
