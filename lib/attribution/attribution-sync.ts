import { getAnalyticsInstanceId } from '@/analytics/tools/firebase/firebase.analytics';
import { captureInstallReferrerApi } from '@/api/services/lead';
import { logError } from '@/lib/observability';
import { getAdServicesAttributionToken } from '@/modules/ad-services';
import { useInstallAttributionStore } from '@/store/onboarding';
import { Platform } from 'react-native';
import {
  createInstallReferrerSync,
  type InstallReferrerSyncPayload,
} from './attribution-sync-core';

/**
 * Durable delivery for `POST /leads/install-referrer`.
 *
 * THE PROBLEM THIS SOLVES
 *
 * The referrer used to be sent fire-and-forget — `void captureInstallReferrerApi(…)`
 * with a `.catch` that only logged. If the device was offline, the backend was
 * briefly down, or the user backgrounded the app mid-request, the acquisition
 * source was gone for good: the local store had already recorded that Play had
 * been asked, so it was never read again, and nothing remembered that the send
 * had failed.
 *
 * THE MODEL
 *
 * A single-slot outbox. The payload is written to encrypted storage *before*
 * the request goes out and cleared only when the backend acknowledges it or
 * permanently rejects it. Every launch and every auth change drains it
 * (`app/_layout.tsx`), so the referrer survives a restart, a kill, and a
 * multi-day outage.
 *
 * WHY RETRYING IS SAFE
 *
 * `AttributionService.capture` is idempotent by first touch: once a lead has a
 * non-organic, non-pending source it returns the stored record unchanged, and a
 * byte-identical re-delivery is short-circuited before it can re-classify or
 * re-trigger enrichment. Re-sending cannot overwrite the original acquisition
 * source or create a second attribution record.
 *
 * The policy itself lives in `attribution-sync-core.ts` so it can be tested
 * without a store, an HTTP client or a native module.
 */

const isIos = Platform.OS === 'ios';
const isNativeApp = Platform.OS === 'ios' || Platform.OS === 'android';

function countMissingIdentifiers(payload: InstallReferrerSyncPayload): number {
  if (!isNativeApp) return 0;

  let missingIdentifierCount = 0;
  if (isIos && !payload.utm.adServicesToken) missingIdentifierCount++;
  if (!payload.utm.analyticsInstanceId) missingIdentifierCount++;
  return missingIdentifierCount;
}

async function fetchFreshAdServicesToken(): Promise<string | null> {
  if (!isIos) return null;
  return getAdServicesAttributionToken().catch(() => null);
}

async function fetchAnalyticsInstanceIdIfMissing(
  payload: InstallReferrerSyncPayload,
): Promise<string | null> {
  if (payload.utm.analyticsInstanceId) return null;
  return getAnalyticsInstanceId().catch(() => null);
}

async function enrichWithCurrentIdentifiers(
  payload: InstallReferrerSyncPayload,
): Promise<InstallReferrerSyncPayload> {
  const [adServicesToken, analyticsInstanceId] = await Promise.all([
    fetchFreshAdServicesToken(),
    fetchAnalyticsInstanceIdIfMissing(payload),
  ]);

  const utm = { ...payload.utm };
  if (isIos) delete utm.adServicesToken;
  if (adServicesToken) utm.adServicesToken = adServicesToken;
  if (analyticsInstanceId) utm.analyticsInstanceId = analyticsInstanceId;
  return { ...payload, utm };
}

const sync = createInstallReferrerSync({
  state: {
    getSnapshot: () => {
      const s = useInstallAttributionStore.getState();
      return {
        syncPayload: s.syncPayload,
        syncAttempts: s.syncAttempts,
        syncedAt: s.syncedAt,
        syncPermanentError: s.syncPermanentError,
        recoveryPayload: s.recoveryPayload,
        recoveryAttempts: s.recoveryAttempts,
      };
    },
    enqueue: (payload) =>
      useInstallAttributionStore.getState().enqueueSync(payload),
    recordAttempt: () =>
      useInstallAttributionStore.getState().recordSyncAttempt(),
    markSynced: (recoveryPayload) =>
      useInstallAttributionStore.getState().markSynced(recoveryPayload),
    markPermanentlyFailed: (reason) =>
      useInstallAttributionStore.getState().markSyncPermanentlyFailed(reason),
    recordRecoveryAttempt: () =>
      useInstallAttributionStore.getState().recordRecoveryAttempt(),
    setRecoveryPayload: (payload) =>
      useInstallAttributionStore.getState().setRecoveryPayload(payload),
  },
  enrich: enrichWithCurrentIdentifiers,
  countMissingIdentifiers,
  send: (payload) => captureInstallReferrerApi(payload),
  logFailure: (message, error) => logError(message, error),
});

/**
 * Queue a captured referrer and try to deliver it now.
 *
 * Returns immediately — callers must never await delivery. Attribution is not
 * allowed to delay an OTP.
 */
export function enqueueInstallReferrerSync(
  payload: InstallReferrerSyncPayload,
): void {
  sync.enqueue(payload);
}

/**
 * Deliver whatever is queued. Safe to call from anywhere at any time: it no-ops
 * when the outbox is empty, when the backend already acknowledged this install,
 * or when a drain is already running.
 */
export function drainInstallReferrerSync(): Promise<void> {
  return sync.drain();
}

/** True when a referrer is captured but the backend has not acknowledged it. */
export function hasPendingInstallReferrerSync(): boolean {
  return sync.hasPending();
}
