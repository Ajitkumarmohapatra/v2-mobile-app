import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { logError } from '@/lib/observability';
import {
  getInstallReferrerAsync,
  isInstallReferrerAvailable,
} from '@/modules/install-referrer';
import {
  useInstallAttributionStore,
  useReferralAttributionStore,
} from '@/store/onboarding';
import {
  parseInstallReferrer,
  parseReferralLink,
  type ReferralAttributionSource,
} from './referral-source';

/**
 * The one place a referral code enters the app on the beneficiary's behalf.
 *
 * Both automatic routes — the Play install referrer and a deep link — end here,
 * so there is a single set of rules about what is accepted, what is written and
 * what is logged. The screens read the resulting store; they never parse a URL
 * themselves.
 */

/**
 * How long to wait on the Play Store service before giving up.
 *
 * This runs during start-up. The referrer is worth waiting a moment for, but
 * not worth a splash screen that never leaves, and Play keeps the value for 90
 * days so a timed-out read costs one launch, not the attribution.
 */
const INSTALL_REFERRER_TIMEOUT_MS = 8000;

/** Inconclusive reads to tolerate before treating the device as a lost cause. */
const MAX_INSTALL_REFERRER_ATTEMPTS = 3;

/**
 * Guards against two overlapping reads inside one app session.
 *
 * The persisted flag guards across launches; this guards the window between
 * "started reading" and "wrote the answer down", which a second call during
 * bootstrap would otherwise sit inside.
 */
let installReferrerInFlight: Promise<void> | null = null;

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  fallback: T,
): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    void promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

/** True when the Play referrer still needs reading on this install. */
function shouldReadInstallReferrer(): boolean {
  if (!isInstallReferrerAvailable) return false;
  const state = useInstallAttributionStore.getState();
  if (state.hasCheckedInstallReferrer) return false;
  return state.installReferrerAttempts < MAX_INSTALL_REFERRER_ATTEMPTS;
}

/**
 * Read the Play install referrer at most once per install, and hand any
 * referral code inside it to the referral store.
 *
 * Idempotent by three separate guards — platform, a persisted "already asked"
 * flag, and an in-session promise — because Google's guidance is to call the
 * API once on the first launch after install, and because a second read that
 * raced the first could re-capture a code the user has already consumed.
 *
 * @see https://developer.android.com/google/play/installreferrer/library
 */
export function captureInstallReferralOnce(): Promise<void> {
  if (installReferrerInFlight) return installReferrerInFlight;
  if (!shouldReadInstallReferrer()) return Promise.resolve();

  installReferrerInFlight = (async () => {
    const result = await withTimeout(
      getInstallReferrerAsync(),
      INSTALL_REFERRER_TIMEOUT_MS,
      {
        status: 'failed' as const,
        installReferrer: null,
        referrerClickTimestampSeconds: null,
        installBeginTimestampSeconds: null,
        referrerClickTimestampServerSeconds: null,
        installBeginTimestampServerSeconds: null,
        installVersion: null,
        googlePlayInstantParam: false,
        errorMessage: 'install_referrer_timeout',
      },
    );

    const store = useInstallAttributionStore.getState();

    // Inconclusive: record the attempt and leave the door open for the next
    // cold start rather than writing down "no referrer" as if Play had said so.
    if (result.status === 'failed') {
      store.recordInstallReferrerFailure(result.errorMessage);
      logEvent(ANALYTICS_EVENT_NAMES.REFERRAL_INSTALL_REFERRER_FAILED, {
        attempts: store.installReferrerAttempts + 1,
      });
      return;
    }

    const parsed = parseInstallReferrer(result.installReferrer);

    store.setInstallAttribution({
      status: result.status,
      rawReferrer: result.installReferrer,
      utm: parsed?.utm ?? null,
      referrerClickTimestampSeconds: result.referrerClickTimestampSeconds,
      installBeginTimestampSeconds: result.installBeginTimestampSeconds,
      referrerClickTimestampServerSeconds:
        result.referrerClickTimestampServerSeconds,
      installBeginTimestampServerSeconds:
        result.installBeginTimestampServerSeconds,
      installVersion: result.installVersion,
      googlePlayInstant: result.googlePlayInstantParam,
      capturedAt: new Date().toISOString(),
      errorMessage: null,
    });

    const code = parsed?.code ?? '';
    if (code) {
      useReferralAttributionStore
        .getState()
        .captureReferral({ code, source: 'install_referrer' });
    }

    logEvent(ANALYTICS_EVENT_NAMES.REFERRAL_INSTALL_REFERRER_CHECKED, {
      status: result.status,
      has_referral: Boolean(code),
      has_utm: Boolean(parsed?.utm),
    });

    // Campaign shape only — never the raw referrer, which can carry an
    // encrypted ad payload and a click id.
    if (parsed?.utm || result.installReferrer) {
      logEvent(ANALYTICS_EVENT_NAMES.INSTALL_ATTRIBUTED, {
        utm_source: parsed?.utm?.utmSource,
        utm_medium: parsed?.utm?.utmMedium,
        utm_campaign: parsed?.utm?.utmCampaign,
        has_click_id: Boolean(
          parsed?.utm?.gclid ?? parsed?.utm?.gbraid ?? parsed?.utm?.wbraid,
        ),
        has_referrer: Boolean(result.installReferrer),
      });
    }
  })()
    .catch((error) => {
      // Nothing above is allowed to reject into app bootstrap.
      logError('install referrer capture failed', error);
    })
    .finally(() => {
      installReferrerInFlight = null;
    });

  return installReferrerInFlight;
}

/**
 * Take a referral code out of a link the app was opened with.
 *
 * Returns the captured code, or `''` when the link is not ours, carries no
 * code, or arrives after the referral was already consumed. Safe to call for
 * every URL the app receives — unrelated links are rejected by
 * `parseReferralLink`, and an empty result never clears what is already stored.
 */
export function captureReferralFromLink(
  url: string | null | undefined,
  source: ReferralAttributionSource = 'deep_link',
): string {
  const parsed = parseReferralLink(url);
  if (!parsed) return '';

  // A link's UTM is worth having for `POST /leads`, but only when the install
  // itself carried none — the install referrer is the better attribution and
  // must not be overwritten by a later share.
  if (parsed.utm) useInstallAttributionStore.getState().backfillUtm(parsed.utm);

  const before = useReferralAttributionStore.getState().code;
  useReferralAttributionStore
    .getState()
    .captureReferral({ code: parsed.code, source });
  const after = useReferralAttributionStore.getState().code;

  if (after !== parsed.code) return '';

  logEvent(ANALYTICS_EVENT_NAMES.REFERRAL_LINK_CAPTURED, {
    source,
    replaced_existing: Boolean(before && before !== parsed.code),
  });

  return parsed.code;
}
