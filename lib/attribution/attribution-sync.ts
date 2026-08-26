import { getAnalyticsInstanceId } from '@/analytics/tools/firebase/firebase.analytics';
import { captureInstallReferrerApi } from '@/api/services/lead';
import { logError } from '@/lib/observability';
import { getAdServicesAttributionToken } from '@/modules/ad-services';
import { useInstallAttributionStore } from '@/store/onboarding';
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

/**
 * Fill in identifiers the signup-path time-box dropped.
 *
 * `getInstallAttributionForLead` gives the AdServices token and the Firebase
 * instance id 2.5s each, because nothing on the attribution path may hold up an
 * OTP. On a cold, slow device either can miss that window and the payload is
 * queued without it — `adServicesToken` is the only key that yields APPLE
 * attribution server-side, and `analyticsInstanceId` is what the Google
 * enricher joins on, so a payload missing one is classified but never enriched.
 *
 * Draining runs at launch and on auth changes, with no user waiting on it, so
 * the fetch is simply retried here. Existing values are never overwritten: the
 * token captured at signup is the one Apple will match, and the AdServices
 * token is short-lived — a fresh one is only useful when there was none.
 */
async function enrichWithMissingIdentifiers(
  payload: InstallReferrerSyncPayload,
): Promise<InstallReferrerSyncPayload> {
  const needsToken = !payload.utm.adServicesToken;
  const needsInstanceId = !payload.utm.analyticsInstanceId;
  if (!needsToken && !needsInstanceId) return payload;

  const [adServicesToken, analyticsInstanceId] = await Promise.all([
    needsToken
      ? getAdServicesAttributionToken().catch(() => null)
      : Promise.resolve(null),
    needsInstanceId
      ? getAnalyticsInstanceId().catch(() => null)
      : Promise.resolve(null),
  ]);

  if (!adServicesToken && !analyticsInstanceId) return payload;

  return {
    ...payload,
    utm: {
      ...payload.utm,
      ...(adServicesToken ? { adServicesToken } : {}),
      ...(analyticsInstanceId ? { analyticsInstanceId } : {}),
    },
  };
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
      };
    },
    enqueue: (payload) =>
      useInstallAttributionStore.getState().enqueueSync(payload),
    recordAttempt: () =>
      useInstallAttributionStore.getState().recordSyncAttempt(),
    markSynced: () => useInstallAttributionStore.getState().markSynced(),
    markPermanentlyFailed: (reason) =>
      useInstallAttributionStore.getState().markSyncPermanentlyFailed(reason),
  },
  enrich: enrichWithMissingIdentifiers,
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
