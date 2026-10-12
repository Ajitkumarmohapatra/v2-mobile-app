import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useRequestOtp } from '@/api/queries/auth/useRequestOtp';
import { useCreateLead } from '@/api/queries/lead/useCreateLead';
import { resolveOtpRequestId } from '@/api/services/auth';
import { buildSignupLeadPayload } from '@/api/services/lead';
import { canonicalReferralCode } from '@/api/services/rewards';
import { ChannelEnum } from '@/api/types/auth.types';
import { sanitizeTextInputValue } from '@/components/ui-v2/input/text-input';
import { useSubmitGuard } from '@/hooks/shared';
import {
  buildInstallReferrerUtmRecord,
  collectInstallAttributionForLead,
  enqueueInstallReferrerSync,
} from '@/lib/attribution';
import {
  OTP_ERROR_COPY,
  otpErrorCopy,
  otpRequestFailureCopy,
} from '@/lib/auth/otp-errors';
import { GENERIC_ERROR_COPY } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isMockAuthEnabled } from '@/lib/mock-auth';
import { logApiError } from '@/lib/observability';
import { requestSignupDevicePermissions } from '@/lib/signup/signup-permissions';
import { isValidIndianMobile } from '@/lib/utils';
import {
  isSmsRetrieverAvailable,
  prepareSmsRetriever,
} from '@/modules/sms-retriever';
import { otpLockoutKey, useAuthStore, useOtpLockoutStore } from '@/store/auth';
import {
  useInstallAttributionStore,
  useReferralAttributionStore,
} from '@/store/onboarding';
import { useCallback, useMemo, useState } from 'react';
import { useAutoReferral } from './useAutoReferral';
import { useReferralResolve } from './useReferralResolve';

const FLOW = 'signup_mobile_verify';
const MOCK_REQUEST_ID = 'mock-request-id';

export const MOBILE_CONSENT_OPTION = {
  TERMS_AND_COMMUNICATIONS: 'terms_and_communications',
  // BANK_ACCOUNT_DETAILS: 'bank_account_details',
  // DEMOGRAPHIC_DETAILS: 'demographic_details',
} as const;

/** Referrer card shown when a referral code resolves to a real referrer. */
export interface DetectedReferral {
  code: string;
  referredByName: string;
}

export interface UseMobileInputParams {
  /** Called with the 10-digit mobile once an OTP has been requested. */
  onOtpSent: (mobileDigits: string) => void;
}

export interface UseMobileInput {
  mobile: string;
  consents: string[];
  allConsentsAccepted: boolean;
  referralOpen: boolean;
  referralCode: string;
  detectedReferral: DetectedReferral | null;
  /**
   * True when the referral came from the invite/install flow. The manual CTA
   * and input are hidden and the beneficiary is asked for nothing.
   */
  referralAutoResolved: boolean;
  /** Referrer's name for an automatic referral, once the API confirms it. */
  autoReferrerName: string | null;
  /** True while the entered referral code is being resolved. */
  referralResolving: boolean;
  /** Set when the code resolved but is not a valid referral. */
  referralInvalid: boolean;
  /** Set when the lookup failed — the verdict is unknown, not negative. */
  referralUnavailable: boolean;
  error: string | undefined;
  mobileShakeSignal: number;
  canSubmit: boolean;
  loading: boolean;
  setMobile: (value: string) => void;
  setConsents: (consents: string[]) => void;
  setReferralCode: (code: string) => void;
  toggleReferral: () => void;
  retryReferral: () => void;
  sendOtp: () => Promise<void>;
}

/**
 * Mobile-number entry step of signup verification. Owns validation, referral
 * resolution, the lead capture (`POST /leads`) and the `/auth/otp/request`
 * call — the last two share one loading flag so the UI shows a single loader.
 * The screen is presentational.
 */
export function useMobileInput({
  onOtpSent,
}: UseMobileInputParams): UseMobileInput {
  const createLead = useCreateLead();
  const requestOtp = useRequestOtp();
  const setOtpRequest = useAuthStore((s) => s.setOtpRequest);

  const [mobileInput, setMobileInput] = useState('');
  const [consents, setConsents] = useState<string[]>([]);
  const [referralOpen, setReferralOpen] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [mobileShakeSignal, setMobileShakeSignal] = useState(0);
  const [resolvingReferral, setResolvingReferral] = useState(false);
  // The native permission dialogs are a gap the CTA has to account for: no
  // request is in flight behind them, so without this the button sits idle and
  // live while the OS owns the screen.
  const [requestingPermissions, setRequestingPermissions] = useState(false);
  const [preparingSms, setPreparingSms] = useState(false);
  // A submit-time lookup can fail for a code the debounced query never ran
  // (CTA tapped mid-debounce), so that failure is tracked separately.
  const [submitReferralFailed, setSubmitReferralFailed] = useState(false);

  const digits = sanitizeTextInputValue('phone', mobileInput);
  const isValid = isValidIndianMobile(digits);

  const referral = useReferralResolve(referralCode);
  const { resolveNow: resolveReferralNow, retry: retryReferralResolve } =
    referral;

  // A referral the app obtained by itself. It owns the referral slot outright
  // while it is `active`, so the two paths can never both claim a signup.
  const autoReferral = useAutoReferral();
  const { active: autoReferralActive, resolveForSubmit: resolveAutoReferral } =
    autoReferral;

  /**
   * Only what this hook can know: a rejection from the server, a lockout, a
   * failed send.
   *
   * The shape of the number is no longer judged here. It used to be, gated on a
   * `touched` flag that blur set unconditionally — so focusing the field and
   * leaving it produced "Enter your 10-digit mobile number" for a field nobody
   * had typed in, and because the flag never reset, the same line then followed
   * every keystroke from the first digit to the tenth. Empty and incomplete are
   * different states and neither is settled by a blur; the field's own variant
   * distinguishes them and says nothing until there is something to say.
   */
  const error = submitError;

  const detectedReferral = useMemo<DetectedReferral | null>(
    () =>
      // Manual only. An automatic referral says its piece through the social
      // proof line instead — showing both would name the referrer twice on a
      // screen the beneficiary never asked to see a referral on.
      !autoReferralActive && referral.valid && referral.referrerName
        ? {
            code: referral.canonicalCode,
            referredByName: referral.referrerName,
          }
        : null,
    [
      autoReferralActive,
      referral.valid,
      referral.referrerName,
      referral.canonicalCode,
    ],
  );

  // `autoReferral.resolving` is deliberately absent: that lookup runs on its
  // own as the screen mounts, and letting it hold the CTA in a loading state
  // would let a slow referral check block a signup that does not depend on it.
  // Submit does its own bounded wait through `resolveReferralForSubmit`.
  const loading =
    resolvingReferral ||
    requestingPermissions ||
    preparingSms ||
    createLead.isPending ||
    requestOtp.isPending;
  const allConsentsAccepted = Object.values(MOBILE_CONSENT_OPTION).every(
    (option) => consents.includes(option),
  );
  const canSubmit = isValid && allConsentsAccepted && !loading;

  const setMobile = useCallback((value: string) => {
    setMobileInput(sanitizeTextInputValue('phone', value));
    setSubmitError(undefined);
  }, []);

  // Best-effort lead capture with UTM attribution. Never blocks OTP: on failure
  // we log and continue — `/otp/request` also ensures a lead server-side.
  //
  // Two calls, deliberately. `POST /leads` carries the parsed UTM as ordinary
  // lead fields; `POST /leads/install-referrer` carries the raw, unparsed
  // attribution the backend classifier needs — the Meta ciphertext it decrypts,
  // the Google click id it enriches from, the Apple token it exchanges. Sending
  // only the parsed copy loses every one of those.
  const captureLead = useCallback(
    async (mobileDigits: string, referralForLead?: string) => {
      const attribution = await collectInstallAttributionForLead();

      try {
        await createLead.mutateAsync(
          buildSignupLeadPayload({
            mobile: mobileDigits,
            referralCode: referralForLead ?? '',
            utm:
              attribution?.utm ??
              useInstallAttributionStore.getState().utm ??
              undefined,
          }),
        );
      } catch (err) {
        logApiError(err, {
          api: 'leads',
          flow: FLOW,
          screen: 'mobile',
          action: 'create_lead',
          safePayload: { has_referral: !!referralForLead },
        });
      }

      // Queued, not fired. `enqueueInstallReferrerSync` persists the payload to
      // encrypted storage first and only clears it once the backend has
      // acknowledged, so an offline signup, a 5xx, or the app being killed
      // mid-request no longer loses the acquisition source — the next launch
      // or login drains it. It returns immediately; delivery never blocks OTP.
      enqueueInstallReferrerSync({
        mobile: mobileDigits,
        installReferrer: attribution?.installReferrer ?? null,
        utm: attribution ? buildInstallReferrerUtmRecord(attribution) : {},
      });
    },
    [createLead],
  );

  const resolveReferralForSubmit = useCallback(async () => {
    // The automatic referral wins outright when it is in play — the manual
    // field is not even on screen in that state, so there is nothing to weigh
    // it against, and a validated code short-circuits without a second call.
    if (autoReferralActive) {
      setResolvingReferral(true);
      try {
        return (await resolveAutoReferral()) || undefined;
      } finally {
        setResolvingReferral(false);
      }
    }

    const canonical = canonicalReferralCode(referralCode);
    if (!canonical) return undefined;

    setResolvingReferral(true);
    try {
      const resolution = await resolveReferralNow();
      setSubmitReferralFailed(resolution.unavailable);
      return resolution.code === canonical && resolution.valid
        ? canonical
        : undefined;
    } finally {
      setResolvingReferral(false);
    }
  }, [
    autoReferralActive,
    referralCode,
    resolveAutoReferral,
    resolveReferralNow,
  ]);

  const changeReferralCode = useCallback((code: string) => {
    // Drop unsupported characters and cap length as the user types/pastes.
    setReferralCode(canonicalReferralCode(code));
    setSubmitReferralFailed(false);
  }, []);

  const retryReferral = useCallback(() => {
    setSubmitReferralFailed(false);
    retryReferralResolve();
  }, [retryReferralResolve]);

  const runSendOtp = useCallback(async () => {
    setSubmitError(undefined);
    if (!isValid) {
      setMobileShakeSignal((signal) => signal + 1);
      haptics.error();
      return;
    }
    if (!canSubmit) return;

    // Re-entering a blocked number after "change number" must not start a new
    // OTP round. The block belongs to the number, not to the screen.
    const blockedUntil =
      useOtpLockoutStore.getState().lockedUntil[
        otpLockoutKey('mobile', digits)
      ] ?? 0;
    if (blockedUntil > Date.now()) {
      setSubmitError(OTP_ERROR_COPY.OTP_MAX_ATTEMPTS_EXCEEDED);
      haptics.error();
      return;
    }

    // Notifications and location are asked for here rather than at launch: the
    // number is committed, the OTP screen is the next thing to appear, and a
    // dialog at this point reads as part of signing up. Nothing about the OTP
    // depends on the answer — the call cannot throw and its result is unused.
    setRequestingPermissions(true);
    try {
      await requestSignupDevicePermissions();
    } finally {
      setRequestingPermissions(false);
    }

    const identifier = `+91${digits}`;
    const referralForOtp = await resolveReferralForSubmit();

    if (autoReferralActive && referralForOtp) {
      logEvent(ANALYTICS_EVENT_NAMES.REFERRAL_AUTO_APPLIED, {
        source: useReferralAttributionStore.getState().source ?? 'unknown',
      });
    }

    if (isMockAuthEnabled()) {
      setOtpRequest({
        requestId: MOCK_REQUEST_ID,
        identifier,
        channel: 'mobile',
        referralCode: referralForOtp ?? null,
      });
      onOtpSent(digits);
      return;
    }

    // Lead capture runs alongside the OTP request, not in front of it.
    // Awaiting it used to put the Play referrer read (up to 8s) and an
    // untimed native AdServices call between the user's tap and their OTP.
    // `/otp/request` ensures a lead server-side anyway, so nothing here is a
    // precondition — and the referrer now survives in the outbox regardless.
    void captureLead(digits, referralForOtp);

    try {
      // Listen before the SMS is sent — starting on the OTP screen is too late.
      //
      // The handshake is bounded inside the module, but it is not free, and
      // without a loading state the CTA looks live while every tap is silently
      // swallowed by `useSubmitGuard`. Flag it only where the module actually
      // exists: on iOS and web `prepareSmsRetriever` returns straight away, and
      // toggling around a no-op would just flicker the button for users who
      // gain nothing from it.
      if (isSmsRetrieverAvailable) setPreparingSms(true);
      const smsRetriever = await prepareSmsRetriever().finally(() => {
        if (isSmsRetrieverAvailable) setPreparingSms(false);
      });
      const response = await requestOtp.mutateAsync({
        channel: ChannelEnum.MOBILE,
        identifier,
        referralCode: referralForOtp,
        appHash: smsRetriever.appHash,
      });
      if (!response.success || !resolveOtpRequestId(response.requestId)) {
        logApiError(response.error ?? 'otp_request_unsuccessful', {
          api: 'auth/otp/request',
          flow: FLOW,
          screen: 'mobile',
          action: 'request',
          safePayload: { channel: 'mobile', has_referral: !!referralForOtp },
        });
        setSubmitError(
          otpRequestFailureCopy(
            response.error,
            'Could not send OTP. Try again.',
          ),
        );
        haptics.error();
        return;
      }
      onOtpSent(digits);
    } catch (err) {
      logApiError(err, {
        api: 'auth/otp/request',
        flow: FLOW,
        screen: 'mobile',
        action: 'request',
        safePayload: { channel: 'mobile', has_referral: !!referralForOtp },
      });
      setSubmitError(otpErrorCopy(err, 'Could not send OTP. Try again.'));
      haptics.error();
    }
  }, [
    autoReferralActive,
    canSubmit,
    captureLead,
    digits,
    isValid,
    onOtpSent,
    requestOtp,
    resolveReferralForSubmit,
    setOtpRequest,
  ]);

  const guardedSendOtp = useSubmitGuard(runSendOtp);

  const sendOtp = useCallback(async () => {
    try {
      await guardedSendOtp();
    } catch (err) {
      logApiError(err, {
        api: 'auth/otp/request',
        flow: FLOW,
        screen: 'mobile',
        action: 'request',
        safePayload: { unexpected: true },
      });
      setSubmitError(GENERIC_ERROR_COPY);
      haptics.error();
    }
  }, [guardedSendOtp]);

  return {
    mobile: mobileInput,
    consents,
    allConsentsAccepted,
    referralOpen: referralOpen && !autoReferralActive,
    referralCode,
    detectedReferral,
    referralAutoResolved: autoReferralActive,
    autoReferrerName: autoReferral.referrerName,
    referralResolving: referral.resolving,
    referralInvalid: referral.invalidCode,
    referralUnavailable: referral.unavailable || submitReferralFailed,
    error,
    mobileShakeSignal,
    canSubmit,
    loading,
    setMobile,
    setConsents,
    setReferralCode: changeReferralCode,
    toggleReferral: () => setReferralOpen((open) => !open),
    retryReferral,
    sendOtp,
  };
}
