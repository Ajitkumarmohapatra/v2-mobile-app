import { getAnalyticsInstanceId } from '@/analytics/tools/firebase/firebase.analytics';
import type { UTMParams } from '@/api/types/lead.types';
import { captureInstallReferralOnce } from '@/lib/rewards/referral-attribution';
import { getAdServicesAttributionToken } from '@/modules/ad-services';
import { useInstallAttributionStore } from '@/store/onboarding';

/**
 * What the install carried, assembled for `POST /leads/install-referrer`.
 *
 * The Play referrer read itself lives in `captureInstallReferralOnce` — Google's
 * API may only be called once per install, and the referral path already owns
 * that call. This module is the ads-attribution view of the same capture, plus
 * the one identifier that has no referrer to live in: the iOS AdServices token.
 */

export type InstallAttributionForLead = {
  installReferrer: string | null;
  utm: UTMParams | undefined;
  referrerClickTimestampSeconds: number | null;
  installBeginTimestampSeconds: number | null;
  referrerClickTimestampServerSeconds: number | null;
  installBeginTimestampServerSeconds: number | null;
  installVersion: string | null;
  googlePlayInstant: boolean | null;
  adServicesToken: string | null;
  /**
   * Firebase app instance id. The backend's Google enricher joins on this to
   * resolve a campaign out of GA4/BigQuery — without it, a Google-sourced
   * install can be classified as `google` but never enriched with the campaign,
   * ad group or ad that produced it.
   */
  analyticsInstanceId: string | null;
};

/**
 * Nothing on the attribution path may hang the OTP request behind it.
 * `AAAttribution.attributionToken()` in particular is a native call with no
 * timeout of its own, and `getAppInstanceId` can stall while Firebase starts.
 */
const ATTRIBUTION_FIELD_TIMEOUT_MS = 2500;
const ATTRIBUTION_COLLECTION_TIMEOUT_MS = 10_000;

async function withTimeout<T>(
  work: Promise<T>,
  fallback: T,
  timeoutMs = ATTRIBUTION_FIELD_TIMEOUT_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), timeoutMs);
      }),
    ]);
  } catch {
    return fallback;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Full attribution snapshot for the lead calls.
 *
 * Awaits the referrer capture first, so a signup that happens within the first
 * seconds of a fresh install still sends the referrer rather than racing it.
 * The AdServices token is fetched *now* rather than read from the store: Apple's
 * token is short-lived, and one captured at boot and sent hours later is
 * rejected at validation time.
 */
export async function getInstallAttributionForLead(): Promise<InstallAttributionForLead> {
  await captureInstallReferralOnce();
  const state = useInstallAttributionStore.getState();

  // Fetched together and both time-boxed: neither is worth delaying an OTP for,
  // and a missing value is handled correctly downstream (the key is simply
  // omitted) whereas a slow one is not.
  const [adServicesToken, analyticsInstanceId] = await Promise.all([
    withTimeout(getAdServicesAttributionToken(), null),
    withTimeout(getAnalyticsInstanceId(), null),
  ]);

  return {
    analyticsInstanceId,
    installReferrer: state.rawReferrer,
    utm: state.utm ?? undefined,
    referrerClickTimestampSeconds: state.referrerClickTimestampSeconds,
    installBeginTimestampSeconds: state.installBeginTimestampSeconds,
    referrerClickTimestampServerSeconds:
      state.referrerClickTimestampServerSeconds,
    installBeginTimestampServerSeconds:
      state.installBeginTimestampServerSeconds,
    installVersion: state.installVersion,
    googlePlayInstant: state.googlePlayInstant,
    adServicesToken,
  };
}

export function collectInstallAttributionForLead(): Promise<InstallAttributionForLead | null> {
  return withTimeout(
    getInstallAttributionForLead(),
    null,
    ATTRIBUTION_COLLECTION_TIMEOUT_MS,
  );
}

/**
 * Flatten the snapshot into the single string map the endpoint's `utm` field
 * takes, so every captured attribute travels in one object without a backend
 * DTO change. Empty values are omitted rather than sent as `""`, which the
 * classifier would otherwise have to treat as a present-but-blank campaign.
 */
export function buildInstallReferrerUtmRecord(
  attribution: InstallAttributionForLead,
): Record<string, string> {
  const out: Record<string, string> = {};
  const put = (
    key: string,
    value: string | number | boolean | null | undefined,
  ) => {
    if (value === null || value === undefined || value === '') return;
    out[key] = String(value);
  };

  if (attribution.utm) {
    for (const [key, value] of Object.entries(attribution.utm)) put(key, value);
  }
  put(
    'referrerClickTimestampSeconds',
    attribution.referrerClickTimestampSeconds,
  );
  put('installBeginTimestampSeconds', attribution.installBeginTimestampSeconds);
  put(
    'referrerClickTimestampServerSeconds',
    attribution.referrerClickTimestampServerSeconds,
  );
  put(
    'installBeginTimestampServerSeconds',
    attribution.installBeginTimestampServerSeconds,
  );
  put('installVersion', attribution.installVersion);
  put('googlePlayInstant', attribution.googlePlayInstant);
  // The only key that yields APPLE attribution server-side.
  put('adServicesToken', attribution.adServicesToken);
  // The key the backend's Google enricher joins on to resolve the campaign
  // behind a gclid/gbraid/wbraid via GA4. v1 sent this; dropping it in v2 left
  // every Google-sourced install classified but unenrichable.
  put('analyticsInstanceId', attribution.analyticsInstanceId);

  return out;
}
