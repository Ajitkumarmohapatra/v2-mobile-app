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
};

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

  const adServicesToken = await getAdServicesAttributionToken();
  if (adServicesToken) {
    useInstallAttributionStore.getState().setAdServicesToken(adServicesToken);
  }

  return {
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
    adServicesToken: adServicesToken ?? state.adServicesToken ?? null,
  };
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

  return out;
}
