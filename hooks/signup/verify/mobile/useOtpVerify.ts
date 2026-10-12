import { useRequestOtp } from '@/api/queries/auth/useRequestOtp';
import { useVerifyOtp } from '@/api/queries/auth/useVerifyOtp';
import { useBulkUpdateConsentsMutation } from '@/api/queries/consents/useConsentsQueries';
import type { LoginUserDto } from '@/api/types/auth.types';
import { ChannelEnum } from '@/api/types/auth.types';
import {
  ConsentType,
  type BulkUpdateConsentDto,
} from '@/api/types/consents.types';
import { sanitizeOtpInputValue } from '@/components/ui-v2/input/otp-input';
import {
  useOtpAttemptLimit,
  useSmsRetrieverOtp,
  useSubmitGuard,
} from '@/hooks/shared';
import {
  isMaxAttemptsError,
  OTP_ERROR_COPY,
  otpErrorCopy,
} from '@/lib/auth/otp-errors';
import {
  GENERIC_ERROR_COPY,
  getErrorCode,
  getRetryAfterSeconds,
} from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isMockAuthEnabled, MOCK_OTP, verifyMockOtp } from '@/lib/mock-auth';
import { logApiError } from '@/lib/observability';
import { otpLockoutKey, useAuthStore } from '@/store/auth';
import { useReferralAttributionStore } from '@/store/onboarding';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const FLOW = 'signup_mobile_verify';
const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;
/** Upper bound on a server-instructed cooldown, so a bad header can't strand the user. */
const MAX_RESEND_SECONDS = 300;

/**
 * Retire the automatically obtained referral once a signup completes on this
 * device.
 *
 * Verification, not OTP request, is the moment a referral belongs to a person:
 * before it, "change number" can still send the whole thing back to the number
 * field, and retiring it there would strand the referral on a signup that never
 * happened.
 *
 * Retired whether or not it was actually applied. An invite is for whoever
 * opened it, and if a lookup failure meant the code never made it onto this
 * signup, the answer is to let it go — not to leave it lying in wait for the
 * next person to sign up on the same handset.
 */
function consumeAutoReferral(): void {
  const { code, markConsumed } = useReferralAttributionStore.getState();
  if (code) markConsumed(code);
}

function remainingResendSeconds(requestedAt: number | null): number {
  if (!requestedAt) return RESEND_SECONDS;
  const elapsed = Math.floor((Date.now() - requestedAt) / 1000);
  if (!Number.isFinite(elapsed) || elapsed < 0) return RESEND_SECONDS;
  return Math.max(0, Math.min(RESEND_SECONDS, RESEND_SECONDS - elapsed));
}

const MOCK_ERROR_EXPIRED = OTP_ERROR_COPY.OTP_EXPIRED;
const MOCK_ERROR_INCORRECT = OTP_ERROR_COPY.INVALID_OTP;
const SESSION_EXPIRED_COPY = OTP_ERROR_COPY.OTP_NOT_FOUND;
const LOCKED_COPY = OTP_ERROR_COPY.OTP_MAX_ATTEMPTS_EXCEEDED;
const MOBILE_SIGNUP_CONSENTS: BulkUpdateConsentDto['consents'] = {
  [ConsentType.CREDIT_BUREAU]: true,
  [ConsentType.PERSONAL_DATA_USAGE]: true,
  [ConsentType.EMAIL_MARKETING]: true,
  [ConsentType.SMS_MARKETING]: true,
  [ConsentType.WHATSAPP_MARKETING]: true,
  [ConsentType.USAGE_ANALYTICS]: true,
  [ConsentType.COOKIE_TRACKING]: true,
  [ConsentType.PROMOTIONAL_COMMUNICATION]: true,
  [ConsentType.TERMS_AND_CONDITIONS]: true,
  [ConsentType.PRIVACY_POLICY]: true,
  [ConsentType.GRIEVANCE_SHARING]: true,
  [ConsentType.PRODUCT_TERMS]: true,
  [ConsentType.PARTNER_DATA_SHARING]: true,
};

export interface UseOtpVerifyParams {
  /** 10-digit mobile, used only for masked display fallback. */
  mobileDigits: string;
  /**
   * True only while the OTP step is on screen. The resend countdown runs (and
   * restarts) off this — without it the timer would tick down while the user is
   * still typing their number, so the code would look expired on arrival.
   */
  active: boolean;
  /** Called once the OTP verifies (and a session is created). */
  onVerified: (loginUser: LoginUserDto | null) => void;
}

export interface UseOtpVerify {
  otp: string;
  consentRetry: boolean;
  error: string | undefined;
  errorNonce: number;
  secondsRemaining: number;
  canSubmit: boolean;
  /** Single shared flag for verify + resend so the UI shows one loader. */
  loading: boolean;
  locked: boolean;
  /** Seconds until the number's block lifts. 0 when it is not blocked. */
  lockedSecondsRemaining: number;
  mockOtp: string | undefined;
  otpLength: number;
  changeOtp: (value: string) => void;
  verify: (code?: string) => Promise<void>;
  resend: () => Promise<void>;
  /** Reset local OTP state (call when leaving the OTP step). */
  reset: () => void;
}

export function useOtpVerify({
  mobileDigits,
  active,
  onVerified,
}: UseOtpVerifyParams): UseOtpVerify {
  const verifyOtp = useVerifyOtp();
  const requestOtp = useRequestOtp();
  const updateConsents = useBulkUpdateConsentsMutation();
  const otpRequest = useAuthStore((s) => s.otpRequest);
  // Keyed to the number, so the block survives change-number → same-number,
  // a remount and an app restart.
  const attempts = useOtpAttemptLimit(otpLockoutKey('mobile', mobileDigits));

  const [otp, setOtp] = useState('');
  const [consentRetry, setConsentRetry] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [errorNonce, setErrorNonce] = useState(0);
  const [secondsRemaining, setSecondsRemaining] = useState(() =>
    active ? remainingResendSeconds(otpRequest.requestedAt) : RESEND_SECONDS,
  );
  const otpExpired = secondsRemaining <= 0;

  const rejectedCodes = useRef<Set<string>>(new Set());
  const verified = useRef(false);
  const verifiedUser = useRef<LoginUserDto | null>(null);
  const verifyRef = useRef<(code?: string) => Promise<void>>(async () => {});
  const pendingAutoOtp = useRef<string | null>(null);

  const { startListening } = useSmsRetrieverOtp({
    enabled: active && !isMockAuthEnabled(),
    onOtp: (code) => {
      // Mirrors the `changeOtp` guard. Without it a blocked number has its
      // lockout message cleared and its boxes filled by a code that can never
      // be submitted — a screen that looks ready and does nothing.
      if (attempts.isLocked || verified.current) return;
      setOtp(code);
      setError(undefined);
      if (!useAuthStore.getState().otpRequest.requestId) {
        pendingAutoOtp.current = code;
        return;
      }
      void verifyRef.current(code);
    },
  });

  const verifying = verifyOtp.isPending;
  const resending = requestOtp.isPending;
  const loading = verifying || resending || updateConsents.isPending;
  const locked = attempts.isLocked;

  const setVerificationError = useCallback((message: string) => {
    setError(message);
    setErrorNonce((nonce) => nonce + 1);
    haptics.error();
  }, []);

  const setActionError = useCallback((message: string) => {
    setError(message);
    haptics.error();
  }, []);

  // Re-arm when the step comes on screen or a fresh code is sent. The
  // countdown is adjusted during render so the step's first frame is already
  // right; the verified latch is a ref, so it resets after commit.
  const liveRequestedAt = active ? (otpRequest.requestedAt ?? 0) : null;
  const [armedRequestedAt, setArmedRequestedAt] = useState(liveRequestedAt);
  if (armedRequestedAt !== liveRequestedAt) {
    setArmedRequestedAt(liveRequestedAt);
    if (active) {
      setSecondsRemaining(remainingResendSeconds(otpRequest.requestedAt));
    }
  }
  useEffect(() => {
    if (!active) return;
    verified.current = false;
  }, [active, otpRequest.requestedAt]);

  // Resend countdown — only ticks while the OTP step is on screen.
  useEffect(() => {
    if (!active || secondsRemaining <= 0) return;
    const timer = setTimeout(
      () => setSecondsRemaining((current) => current - 1),
      1000,
    );
    return () => clearTimeout(timer);
  }, [active, secondsRemaining]);

  const reset = useCallback(() => {
    setOtp('');
    setConsentRetry(false);
    setError(undefined);
    setSecondsRemaining(RESEND_SECONDS);
    rejectedCodes.current.clear();
    verifiedUser.current = null;
    attempts.reset();
  }, [attempts]);

  const changeOtp = useCallback(
    (value: string) => {
      if (locked || verifiedUser.current) return;
      setOtp(value);
      setError(undefined);
    },
    [locked],
  );

  const applyRetryAfter = useCallback((err: unknown) => {
    const retryAfter = getRetryAfterSeconds(err);
    if (retryAfter == null) return;
    setSecondsRemaining(
      Math.min(Math.max(Math.ceil(retryAfter), 1), MAX_RESEND_SECONDS),
    );
  }, []);

  const saveConsents = useCallback(
    async (user: LoginUserDto) => {
      try {
        const result = await updateConsents.mutateAsync({
          userId: user.id,
          consents: MOBILE_SIGNUP_CONSENTS,
        });
        if (!result.success) throw new Error('Consent update was unsuccessful');
      } catch (err) {
        logApiError(err, {
          api: 'consents',
          flow: FLOW,
          screen: 'otp',
          action: 'bulk_update',
        });
        setActionError('Could not save your consent. Tap Retry consent.');
        return;
      }
      haptics.success();
      onVerified(user);
    },
    [onVerified, setActionError, updateConsents],
  );

  const runVerify = useCallback(
    async (code?: string) => {
      if (verifiedUser.current) {
        await saveConsents(verifiedUser.current);
        return;
      }
      if (verified.current || locked) return;

      const otpDigits = sanitizeOtpInputValue(code ?? otp, OTP_LENGTH);
      if (otpDigits.length !== OTP_LENGTH) return;

      if (rejectedCodes.current.has(otpDigits)) {
        setVerificationError(MOCK_ERROR_INCORRECT);
        return;
      }

      if (isMockAuthEnabled()) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        const result = verifyMockOtp(otpDigits, { expired: otpExpired });
        if (result === 'expired')
          return setVerificationError(MOCK_ERROR_EXPIRED);
        if (result === 'incorrect') {
          rejectedCodes.current.add(otpDigits);
          attempts.recordFailure();
          return setVerificationError(
            attempts.attemptsRemaining <= 1
              ? LOCKED_COPY
              : MOCK_ERROR_INCORRECT,
          );
        }
        verified.current = true;
        consumeAutoReferral();
        haptics.success();
        onVerified(null);
        return;
      }

      const requestId = otpRequest.requestId;
      const identifier = otpRequest.identifier ?? `+91${mobileDigits}`;
      if (!requestId) {
        setVerificationError(SESSION_EXPIRED_COPY);
        return;
      }

      try {
        const response = await verifyOtp.mutateAsync({
          requestId,
          otpCode: otpDigits,
          identifier,
          channel: ChannelEnum.MOBILE,
          generateAuth: true,
          referralCode: otpRequest.referralCode ?? undefined,
        });
        verified.current = true;
        verifiedUser.current = response.user;
        setConsentRetry(true);
        consumeAutoReferral();
        // This number proved itself — drop any persisted block for it.
        attempts.clearLock();
      } catch (err) {
        logApiError(err, {
          api: 'auth/otp/verify',
          flow: FLOW,
          screen: 'otp',
          action: 'verify',
          safePayload: { channel: 'mobile' },
        });

        applyRetryAfter(err);

        let justLocked = false;

        if (isMaxAttemptsError(err)) {
          attempts.lock();
          justLocked = true;
        } else if (getErrorCode(err) === 'INVALID_OTP') {
          rejectedCodes.current.add(otpDigits);
          attempts.recordFailure();
          justLocked = attempts.attemptsRemaining <= 1;
        }

        setVerificationError(
          justLocked
            ? LOCKED_COPY
            : otpErrorCopy(err, undefined, 'auth/otp/verify'),
        );
        return;
      }
      await saveConsents(verifiedUser.current);
    },
    [
      applyRetryAfter,
      attempts,
      locked,
      mobileDigits,
      onVerified,
      otp,
      otpExpired,
      otpRequest.identifier,
      otpRequest.referralCode,
      otpRequest.requestId,
      saveConsents,
      setVerificationError,
      verifyOtp,
    ],
  );

  const runResend = useCallback(async () => {
    if (verifiedUser.current) return;
    if (secondsRemaining > 0) return;
    // A blocked number must not be able to pull a fresh code — that was the
    // other way the old block could be shrugged off, and it costs an SMS.
    if (locked) {
      setActionError(LOCKED_COPY);
      return;
    }

    if (isMockAuthEnabled()) {
      reset();
      return;
    }

    const identifier = otpRequest.identifier ?? `+91${mobileDigits}`;
    try {
      const smsRetriever = await startListening();
      const response = await requestOtp.mutateAsync({
        channel: ChannelEnum.MOBILE,
        identifier,
        referralCode: otpRequest.referralCode ?? undefined,
        appHash: smsRetriever.appHash,
      });
      if (!response.success) {
        logApiError(response.error ?? 'otp_resend_unsuccessful', {
          api: 'auth/otp/request',
          flow: FLOW,
          screen: 'otp',
          action: 'resend',
          safePayload: { channel: 'mobile' },
        });
        setActionError(
          otpErrorCopy(response.error, 'Could not resend OTP. Retry.'),
        );
        setSecondsRemaining(RESEND_SECONDS);
        return;
      }
      reset();
    } catch (err) {
      logApiError(err, {
        api: 'auth/otp/request',
        flow: FLOW,
        screen: 'otp',
        action: 'resend',
        safePayload: { channel: 'mobile' },
      });
      applyRetryAfter(err);
      setActionError(otpErrorCopy(err, 'Could not resend OTP. Retry.'));
    }
  }, [
    applyRetryAfter,
    locked,
    mobileDigits,
    otpRequest.identifier,
    otpRequest.referralCode,
    requestOtp,
    reset,
    secondsRemaining,
    setActionError,
    startListening,
  ]);

  const guardedVerify = useSubmitGuard(runVerify);
  const guardedResend = useSubmitGuard(runResend);

  const runSafely = useCallback(
    async (action: () => Promise<unknown>, actionName: string) => {
      try {
        await action();
      } catch (err) {
        logApiError(err, {
          api: 'auth/otp',
          flow: FLOW,
          screen: 'otp',
          action: actionName,
          safePayload: { unexpected: true },
        });
        if (actionName === 'verify') setVerificationError(GENERIC_ERROR_COPY);
        else setActionError(GENERIC_ERROR_COPY);
      }
    },
    [setActionError, setVerificationError],
  );

  const verify = useCallback(
    (code?: string) => runSafely(() => guardedVerify(code), 'verify'),
    [guardedVerify, runSafely],
  );

  useLayoutEffect(() => {
    verifyRef.current = verify;
  }, [verify]);

  useEffect(() => {
    if (!otpRequest.requestId || !pendingAutoOtp.current) return;
    const code = pendingAutoOtp.current;
    pendingAutoOtp.current = null;
    void verify(code);
  }, [otpRequest.requestId, verify]);

  const resend = useCallback(
    () => runSafely(() => guardedResend(), 'resend'),
    [guardedResend, runSafely],
  );

  return {
    otp,
    consentRetry,
    error,
    errorNonce,
    secondsRemaining,
    canSubmit:
      (consentRetry || otp.length === OTP_LENGTH) && !loading && !locked,
    loading,
    locked,
    lockedSecondsRemaining: attempts.lockedSecondsRemaining,
    mockOtp: isMockAuthEnabled() ? MOCK_OTP : undefined,
    otpLength: OTP_LENGTH,
    changeOtp,
    verify,
    resend,
    reset,
  };
}
