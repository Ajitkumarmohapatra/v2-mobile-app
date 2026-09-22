import {
  useTriggerSipConsentOtpMutation,
  useVerifySipConsentOtpMutation,
} from '@/api/queries/wealth/useWealthQueries';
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
import { getErrorCode, getRetryAfterSeconds } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const FLOW = 'wealth_sip_consent';
const RESEND_SECONDS = 30;
const OTP_LENGTH = 6;
/** Upper bound on a server-instructed cooldown, so a bad header can't strand the user. */
const MAX_RESEND_SECONDS = 300;

/** These endpoints are not opted into showing backend text — keep them named. */
const TRIGGER_API = 'wealth/investment-order/:id/consent/otp-trigger';
const VERIFY_API = 'wealth/investment-order/:id/consent/verify';

const ORDER_MISSING_COPY =
  "We couldn't identify this in-progress investment. Return to Home and resume it again.";
const TRIGGER_FAILED_COPY = "We couldn't send the OTP. Please retry.";
const LOCKED_COPY = OTP_ERROR_COPY.OTP_MAX_ATTEMPTS_EXCEEDED;

/** Backend rejects a re-trigger once consent is done — treat that as success. */
function isAlreadyVerified(error: unknown): boolean {
  return (
    error instanceof Error && /already verified/i.test(error.message ?? '')
  );
}

/**
 * `triggerSipConsentOtp` refuses unless the order is exactly `consent_pending`
 * (`wealth.services.ts`: "Order is not awaiting consent"). That happens when
 * the screen is reached before the mandate-approval webhook has promoted
 * `mandate_pending → consent_pending`.
 *
 * Retrying the trigger can never fix it — only the order moving on can — so
 * this must not be reported as a transient send failure.
 */
function isNotAwaitingConsent(error: unknown): boolean {
  return (
    error instanceof Error && /not awaiting consent/i.test(error.message ?? '')
  );
}

const NOT_AWAITING_CONSENT_COPY =
  "Your mandate approval is still being confirmed. We'll be able to send the code once it completes — please try again shortly.";

export interface UseSipConsentOtpOptions {
  /**
   * Investor readiness has been confirmed for this user.
   *
   * The OTP is held until it is true. Verifying consent is what places the
   * order, and core-server's `loadOrderPlacementContext` throws
   * "Investment account not found" when the FP account was never provisioned —
   * which fails the order permanently. Burning a code to reach that is strictly
   * worse than waiting a moment for the check that prevents it.
   *
   * Defaults to true so a caller that has already established readiness some
   * other way is not forced to thread a flag through.
   */
  ready?: boolean;
}

export function useSipConsentOtp(
  investmentOrderId: string,
  options?: UseSipConsentOtpOptions,
) {
  const ready = options?.ready ?? true;
  const mobile = useUserStore((s) => s.user?.mobile);
  const trigger = useTriggerSipConsentOtpMutation();
  const verify = useVerifySipConsentOtpMutation();
  const attempts = useOtpAttemptLimit();

  const [otp, setOtpState] = useState('');
  const [requestId, setRequestId] = useState<string>();
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [error, setError] = useState<string>();
  const [errorNonce, setErrorNonce] = useState(0);
  const [success, setSuccess] = useState(false);
  /** Order has not reached `consent_pending` — a resend cannot help. */
  const [awaitingEarlierStep, setAwaitingEarlierStep] = useState(false);
  // Consent places the order; SMS autofill must wait until the user opens the sheet.
  const [otpOpen, setOtpOpen] = useState(false);

  // `submit` is declared below (it needs `startListening` from this hook), so
  // the broadcast reaches it through a ref that is synced after each commit.
  const submitRef = useRef<(code?: string) => Promise<void>>(async () => {});
  const pendingAutoOtp = useRef<string | null>(null);

  // `onOtp` fires from a native broadcast, outside React's render. The hook
  // invokes the latest committed callback, so `requestId` and `otpOpen` are
  // live here rather than values captured when the listener was armed.
  const { startListening } = useSmsRetrieverOtp({
    enabled: Boolean(investmentOrderId) && !success,
    onOtp: (code) => {
      // A locked or already-consented screen must not arm a code: `runSubmit`
      // bails before it can clear `pendingAutoOtp`, so the next resend's fresh
      // requestId would replay it and cost another attempt.
      if (success || attempts.isLocked) return;
      setOtpState(code);
      // No live request yet, or the OTP sheet is dismissed — hold it until the
      // trigger returns one and the user is back on the sheet. Arming it
      // unconditionally is what let a code from a previous round through.
      if (!requestId || !otpOpen) {
        pendingAutoOtp.current = code;
        return;
      }
      void submitRef.current(code);
    },
  });

  // Consent places the order. Once it has gone through, a late second call must
  // not be able to run it again.
  const consented = useRef(false);

  const setVerificationError = useCallback((message: string) => {
    setError(message);
    setErrorNonce((nonce) => nonce + 1);
    haptics.error();
  }, []);

  const setActionError = useCallback((message: string, tactile = false) => {
    setError(message);
    if (tactile) haptics.error();
  }, []);

  /** Apply a server-instructed cooldown from a 429 to the existing countdown. */
  const applyRetryAfter = useCallback((cause: unknown) => {
    const retryAfter = getRetryAfterSeconds(cause);
    if (retryAfter == null) return;
    setSeconds(
      Math.min(Math.max(Math.ceil(retryAfter), 1), MAX_RESEND_SECONDS),
    );
  }, []);

  const markConsented = useCallback(() => {
    consented.current = true;
    setSuccess(true);
  }, []);

  const runRequestOtp = useCallback(
    async (action: 'initial' | 'resend' = 'initial') => {
      if (consented.current) return;
      if (!ready || !otpOpen) return;
      if (!investmentOrderId) {
        setActionError(ORDER_MISSING_COPY);
        return;
      }
      // A fresh code is on its way, so anything still armed belongs to the
      // last round. Leaving it would auto-submit a spent code the moment the
      // new requestId lands.
      pendingAutoOtp.current = null;
      setError(undefined);
      try {
        // Listen before the SMS is sent, and tell the backend which hash to
        // put on its last line — the same self-correcting path signup uses.
        const smsRetriever = await startListening();
        const response = await trigger.mutateAsync({
          investmentOrderId,
          payload: {
            investmentOrderId,
            ...(smsRetriever.appHash ? { appHash: smsRetriever.appHash } : {}),
          },
        });
        if (!response.requestId) throw new Error('OTP request ID was missing');
        setAwaitingEarlierStep(false);
        setRequestId(response.requestId);
        setSeconds(RESEND_SECONDS);
        setOtpState('');
        attempts.reset();
      } catch (cause) {
        // The order was already consented (e.g. revisiting the screen) — skip.
        if (isAlreadyVerified(cause)) {
          markConsented();
          return;
        }
        // Not a delivery failure: the order has not reached the consent stage.
        // Say so, and stop offering a retry that cannot succeed.
        if (isNotAwaitingConsent(cause)) {
          logApiError(cause, {
            api: TRIGGER_API,
            flow: FLOW,
            screen: 'sip_otp',
            action,
            safePayload: {
              investment_order_id: investmentOrderId,
              not_awaiting_consent: true,
            },
          });
          setAwaitingEarlierStep(true);
          setActionError(NOT_AWAITING_CONSENT_COPY, action === 'resend');
          return;
        }
        logApiError(cause, {
          api: TRIGGER_API,
          flow: FLOW,
          screen: 'sip_otp',
          action,
          safePayload: { investment_order_id: investmentOrderId },
        });
        applyRetryAfter(cause);
        setActionError(
          otpErrorCopy(cause, TRIGGER_FAILED_COPY, TRIGGER_API),
          action === 'resend',
        );
      }
    },
    [
      applyRetryAfter,
      attempts,
      investmentOrderId,
      markConsented,
      otpOpen,
      ready,
      setActionError,
      startListening,
      trigger,
    ],
  );

  const guardedRequestOtp = useSubmitGuard(runRequestOtp);

  // Failed sends require an explicit retry; mutation state must not re-trigger them.
  useEffect(() => {
    if (!ready || !otpOpen || !investmentOrderId) return;
    if (requestId || trigger.isPending || error) return;
    void guardedRequestOtp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [investmentOrderId, ready, otpOpen]);

  useEffect(() => {
    if (!requestId || seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [requestId, seconds]);

  const runSubmit = useCallback(
    async (code?: string) => {
      if (consented.current || attempts.isLocked) return;
      // `submit` is public: a bare `onPress={submit}` hands us a
      // GestureResponderEvent, and `.replace` on that is a hard crash.
      const source = typeof code === 'string' ? code : otp;
      const otpDigits = source.replace(/\D/g, '').slice(0, OTP_LENGTH);
      if (!investmentOrderId || !requestId || otpDigits.length !== OTP_LENGTH)
        return;
      pendingAutoOtp.current = null;
      setError(undefined);
      haptics.confirm();
      try {
        await verify.mutateAsync({
          investmentOrderId,
          payload: { investmentOrderId, requestId, otpCode: otpDigits },
        });
        setOtpState('');
        setRequestId(undefined);
        haptics.success();
        markConsented();
      } catch (cause) {
        if (isAlreadyVerified(cause)) {
          markConsented();
          return;
        }
        logApiError(cause, {
          api: VERIFY_API,
          flow: FLOW,
          screen: 'sip_otp',
          action: 'verify',
          safePayload: {
            investment_order_id: investmentOrderId,
            request_id_present: true,
          },
        });

        applyRetryAfter(cause);

        // Only a genuinely wrong code costs an attempt — network, timeout and
        // server faults must not push the user toward a lockout.
        let justLocked = false;
        if (isMaxAttemptsError(cause)) {
          attempts.lock();
          justLocked = true;
        } else if (getErrorCode(cause) === 'INVALID_OTP') {
          attempts.recordFailure();
          justLocked = attempts.attemptsRemaining <= 1;
        }

        // Pass the real endpoint: the default is `auth/otp/request`, which *is*
        // opted into showing backend text, so a consent-API message would have
        // been rendered verbatim.
        setVerificationError(
          justLocked ? LOCKED_COPY : otpErrorCopy(cause, undefined, VERIFY_API),
        );
        setOtpState('');
      }
    },
    [
      applyRetryAfter,
      attempts,
      investmentOrderId,
      markConsented,
      otp,
      requestId,
      setVerificationError,
      verify,
    ],
  );

  const guardedSubmit = useSubmitGuard(runSubmit);

  /** Last-resort catch so an unexpected throw never escapes to the console. */
  const runSafely = useCallback(
    async (action: () => Promise<unknown>, actionName: string) => {
      try {
        await action();
      } catch (cause) {
        logApiError(cause, {
          api: VERIFY_API,
          flow: FLOW,
          screen: 'sip_otp',
          action: actionName,
          safePayload: { unexpected: true },
        });
        if (actionName === 'verify') setVerificationError(TRIGGER_FAILED_COPY);
        else setActionError(TRIGGER_FAILED_COPY, actionName === 'resend');
      }
    },
    [setActionError, setVerificationError],
  );

  const submit = useCallback(
    (code?: string) => runSafely(() => guardedSubmit(code), 'verify'),
    [guardedSubmit, runSafely],
  );
  useLayoutEffect(() => {
    submitRef.current = submit;
  }, [submit]);

  useEffect(() => {
    if (!otpOpen || !requestId || !pendingAutoOtp.current) return;
    const code = pendingAutoOtp.current;
    pendingAutoOtp.current = null;
    void submit(code);
  }, [otpOpen, requestId, submit]);

  const resend = useCallback(() => {
    // With no live request there is nothing to wait for: the first send failed,
    // and blocking on the countdown would leave the user unable to retry at all.
    if (requestId && seconds > 0) return Promise.resolve();
    if (trigger.isPending) return Promise.resolve();
    return runSafely(() => guardedRequestOtp('resend'), 'resend');
  }, [guardedRequestOtp, requestId, runSafely, seconds, trigger.isPending]);

  const digits = mobile?.replace(/\D/g, '') ?? '';
  const maskedMobile = digits
    ? `+91 ••••••${digits.slice(-4)}`
    : 'your registered mobile';

  const confirm = useCallback(() => setOtpOpen(true), []);
  const dismiss = useCallback(() => setOtpOpen(false), []);

  return {
    otp,
    setOtp: (v: string) =>
      setOtpState(v.replace(/\D/g, '').slice(0, OTP_LENGTH)),
    otpOpen,
    confirm,
    dismiss,
    requestId,
    seconds,
    error,
    errorNonce,
    success,
    /** Attempts exhausted — only a fresh code recovers. */
    locked: attempts.isLocked,
    /**
     * The order has not reached `consent_pending` yet (mandate approval still
     * settling), so no code can be sent. Resend stays available because it is
     * exactly what recovers once the order moves on.
     */
    awaitingEarlierStep,
    /**
     * A resend is genuinely available. The countdown only runs once a code has
     * been sent, so when the first send failed there is nothing to wait for —
     * gating purely on the timer would leave the user unable to retry at all.
     */
    canResend:
      ready &&
      otpOpen &&
      !trigger.isPending &&
      !verify.isPending &&
      (requestId ? seconds <= 0 : Boolean(investmentOrderId)),
    loading: trigger.isPending || verify.isPending,
    sending: trigger.isPending,
    canVerify: Boolean(
      requestId &&
      otp.length === OTP_LENGTH &&
      !verify.isPending &&
      !attempts.isLocked,
    ),
    submit,
    resend,
    maskedMobile,
  };
}
