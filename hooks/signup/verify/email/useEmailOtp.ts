import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useRequestOtp } from '@/api/queries/auth/useRequestOtp';
import { useVerifyEmailWithGoogle } from '@/api/queries/auth/useVerifyEmailWithGoogle';
import { useVerifyOtp } from '@/api/queries/auth/useVerifyOtp';
import {
  useGetUserQuery,
  useUpdateUserMutation,
} from '@/api/queries/user/useUsersQueries';
import { ChannelEnum } from '@/api/types/auth.types';
// Pure helper module, not the barrel: importing the barrel would drag the OTP
// component (and Reanimated) into a logic-only hook.
import { sanitizeOtpInputValue } from '@/components/ui-v2/input/otp-input/otp-input-utils';
import { useOtpAttemptLimit, useSubmitGuard } from '@/hooks/shared';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import {
  googleEmailErrorCopy,
  googleNativeFailureCopy,
} from '@/lib/auth/google-email-errors';
import {
  isGoogleEmailVerifyAvailable,
  requestGoogleIdToken,
} from '@/lib/auth/google-email-verify';
import { getOtpErrorCode, otpErrorCopy } from '@/lib/auth/otp-errors';
import { errorCopy, getRetryAfterSeconds } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { openSupportEmail } from '@/lib/support';
import { validateEmailAddress } from '@/lib/utils';
import {
  normalizeInvestmentOrderIdParam,
  sipInvestmentOrderRoute,
} from '@/lib/wealth/sip-order-route';
import { useAuthStore } from '@/store/auth';
import { useUserStore } from '@/store/user';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getEmailOtpFailureState,
  normalizeEmail,
  resolveEmailSuccessRoute,
} from './email-otp.helpers';

const FLOW = 'signup_email_otp';
const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;
/** Upper bound on a server-instructed cooldown, so a bad header can't strand the user. */
const MAX_RESEND_SECONDS = 300;

const LOCKED_COPY = 'Too many wrong tries. Request a new code.';

export type EmailOtpStep = 'loading' | 'form' | 'success' | 'error';

export interface UseEmailOtp {
  step: EmailOtpStep;
  successRoute: Href;
  email: string;
  emailError: string | undefined;
  otp: string;
  otpError: string | undefined;
  actionError: string | undefined;
  emailShakeSignal: number;
  otpShakeSignal: number;
  otpSent: boolean;
  secondsRemaining: number;
  canSubmit: boolean;
  actionLoading: boolean;
  /** False when this build has no Google client IDs; OTP is then the only path. */
  googleAvailable: boolean;
  googleLoading: boolean;
  loadError: string | undefined;
  retrying: boolean;
  setEmailValue: (value: string) => void;
  markEmailTouched: () => void;
  setOtpValue: (value: string) => void;
  editEmail: () => void;
  resendOtp: () => Promise<void>;
  submit: () => Promise<void>;
  verifyOtpCode: (code?: string) => Promise<void>;
  verifyWithGoogle: () => Promise<void>;
  retryLoad: () => Promise<void>;
  openHelp: () => void;
}

/** Real email OTP flow for the currently authenticated mobile user. */
export function useEmailOtp(): UseEmailOtp {
  const { redirect, investmentOrderId: routeOrderId } = useLocalSearchParams<{
    redirect?: string;
    investmentOrderId?: string | string[];
  }>();
  const fallbackSuccessRoute = resolveEmailSuccessRoute(redirect) as Href;
  const redirectQuery = String(fallbackSuccessRoute).split('?')[1] ?? '';
  const investmentOrderId =
    normalizeInvestmentOrderIdParam(routeOrderId) ||
    normalizeInvestmentOrderIdParam(
      new URLSearchParams(redirectQuery).get('investmentOrderId') ?? undefined,
    );
  const storedUser = useUserStore((state) => state.user);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = storedUser?.id;
  const setUser = useUserStore((state) => state.setUser);
  const mergeUser = useUserStore((state) => state.mergeUser);
  const clearOtpRequest = useAuthStore((state) => state.clearOtpRequest);
  const gate = useOnboardingGate(userHydrated && Boolean(userId));
  const successRoute =
    gate.route && gate.step && gate.step !== 'email'
      ? sipInvestmentOrderRoute(String(gate.route), investmentOrderId)
      : fallbackSuccessRoute;

  const profileQuery = useGetUserQuery(userId);
  const updateUserMutation = useUpdateUserMutation();
  const requestOtpMutation = useRequestOtp();
  const verifyOtpMutation = useVerifyOtp();
  const verifyGoogleMutation = useVerifyEmailWithGoogle();
  const attempts = useOtpAttemptLimit();
  const profileUnavailable = isQueryUnavailable(profileQuery);
  const profileErrorLogged = useRef(false);
  const navigated = useRef(false);

  const [step, setStep] = useState<EmailOtpStep>('loading');
  const [email, setEmail] = useState(storedUser?.email?.trim() ?? '');
  const [emailTouched, setEmailTouched] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [actionError, setActionError] = useState<string | undefined>();
  const [emailShakeSignal, setEmailShakeSignal] = useState(0);
  const [otpShakeSignal, setOtpShakeSignal] = useState(0);
  const [otpSent, setOtpSent] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const [actionLoading, setActionLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | undefined>();
  const [retrying, setRetrying] = useState(false);
  // Resolved once: the client IDs are baked in at build time and cannot change
  // while the screen is mounted.
  const googleAvailable = useMemo(() => isGoogleEmailVerifyAvailable(), []);

  useEffect(() => {
    if (
      !userHydrated ||
      gate.loading ||
      gate.error ||
      actionLoading ||
      // Same reason as `actionLoading`: a gate refresh must not yank the screen
      // out from under an open Google account picker.
      googleLoading ||
      step === 'success' ||
      navigated.current
    ) {
      return;
    }
    if (!userId) {
      navigated.current = true;
      router.replace(href(AppRoute.SignupVerifyMobile));
      return;
    }
    if (!gate.step || gate.step === 'email' || !gate.route) return;
    navigated.current = true;
    router.replace(gate.route);
  }, [
    actionLoading,
    gate.error,
    gate.loading,
    gate.route,
    gate.step,
    googleLoading,
    step,
    userHydrated,
    userId,
  ]);

  useEffect(() => {
    if (
      !userHydrated ||
      step !== 'loading' ||
      (profileQuery.data === undefined &&
        (profileQuery.isLoading || profileQuery.isFetching))
    ) {
      return;
    }
    if (!userId) {
      setLoadError(
        'Your session details are unavailable. Please sign in again.',
      );
      setStep('error');
      return;
    }
    if (profileUnavailable) {
      if (profileQuery.error && !profileErrorLogged.current) {
        profileErrorLogged.current = true;
        logApiError(profileQuery.error, {
          api: 'users/:id',
          flow: FLOW,
          screen: 'email_loading',
          action: 'fetch_profile',
          safePayload: { user_id_present: true },
        });
      }
      setLoadError("We couldn't load your email details. Please try again.");
      setStep('error');
      return;
    }
    // Settled with no profile: without this the step stays on `loading`
    // forever and the user stares at a spinner that will never resolve.
    if (!profileQuery.data) {
      if (profileQuery.isSuccess) {
        logApiError('empty_user_profile', {
          api: 'users/:id',
          flow: FLOW,
          screen: 'email_loading',
          action: 'fetch_profile',
          safePayload: { user_id_present: true },
        });
        setLoadError("We couldn't load your email details. Please try again.");
        setStep('error');
      }
      return;
    }

    setUser(profileQuery.data);
    if (profileQuery.data.email) setEmail(profileQuery.data.email.trim());
    setStep(profileQuery.data.isEmailVerified ? 'success' : 'form');
  }, [
    profileQuery.data,
    profileQuery.error,
    profileQuery.isError,
    profileQuery.isFetching,
    profileQuery.isLoading,
    profileQuery.isSuccess,
    profileUnavailable,
    setUser,
    step,
    userHydrated,
    userId,
  ]);

  useEffect(() => {
    if (!otpSent || secondsRemaining <= 0) return;
    const timer = setTimeout(() => {
      setSecondsRemaining((current) => Math.max(0, current - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [otpSent, secondsRemaining]);

  const normalizedEmail = normalizeEmail(email);
  const validEmail = validateEmailAddress(normalizedEmail);
  const emailError =
    emailTouched && !validEmail
      ? normalizedEmail.length > 0
        ? 'Enter a valid email address'
        : 'Enter your email address'
      : undefined;

  const resetOtpState = useCallback(() => {
    setOtp('');
    setOtpError(undefined);
    setActionError(undefined);
    setSecondsRemaining(RESEND_SECONDS);
    attempts.reset();
  }, [attempts]);

  /**
   * Apply a server-instructed cooldown from a 429, reusing the existing resend
   * countdown rather than adding a new UI affordance.
   */
  const applyRetryAfter = useCallback((error: unknown) => {
    const retryAfter = getRetryAfterSeconds(error);
    if (retryAfter == null) return;
    setSecondsRemaining(
      Math.min(Math.max(Math.ceil(retryAfter), 1), MAX_RESEND_SECONDS),
    );
  }, []);

  const requestCode = useCallback(
    async (action: 'request_otp' | 'resend_otp'): Promise<boolean> => {
      try {
        const result = await requestOtpMutation.mutateAsync({
          channel: ChannelEnum.EMAIL,
          identifier: normalizedEmail,
        });
        const request = useAuthStore.getState().otpRequest;
        if (
          result.success &&
          request.requestId &&
          request.channel === 'email' &&
          request.identifier === normalizedEmail
        ) {
          return true;
        }

        logApiError(result.error ?? 'invalid_otp_request_response', {
          api: 'auth/otp/request',
          flow: FLOW,
          screen: otpSent ? 'email_otp' : 'email_input',
          action,
          safePayload: { is_email: true, has_email: true },
        });
        setActionError('Failed to send OTP. Please try again.');
        haptics.error();
        return false;
      } catch (error) {
        logApiError(error, {
          api: 'auth/otp/request',
          flow: FLOW,
          screen: otpSent ? 'email_otp' : 'email_input',
          action,
          safePayload: { is_email: true, has_email: true },
        });
        applyRetryAfter(error);
        setActionError(
          otpErrorCopy(error, 'Failed to send OTP. Please try again.'),
        );
        haptics.error();
        return false;
      }
    },
    [applyRetryAfter, normalizedEmail, otpSent, requestOtpMutation],
  );

  const runSendOtp = useCallback(async () => {
    setEmailTouched(true);
    setActionError(undefined);
    if (!validEmail) {
      setEmailShakeSignal((signal) => signal + 1);
      haptics.error();
      return;
    }
    if (!userId || actionLoading) return;

    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_EMAIL_SEND_OTP, {
      has_email: true,
    });
    setActionLoading(true);
    try {
      const updated = await updateUserMutation.mutateAsync({
        id: userId,
        data: { email: normalizedEmail },
      });
      if (updated) setUser(updated);
      else mergeUser({ email: normalizedEmail, isEmailVerified: false });

      const sent = await requestCode('request_otp');
      if (!sent) return;

      setEmail(normalizedEmail);
      resetOtpState();
      setOtpSent(true);
    } catch (error) {
      logApiError(error, {
        api: 'users/:id',
        flow: FLOW,
        screen: 'email_input',
        action: 'persist_email',
        safePayload: { has_email: true, user_id_present: true },
      });
      // `users/:id` is not opted into showing backend text, so a 5xx body or
      // an internal validation string can never reach the screen.
      setActionError(
        errorCopy(error, {
          api: 'users/:id',
          fallback: "We couldn't save your email. Please try again.",
        }),
      );
      haptics.error();
    } finally {
      setActionLoading(false);
    }
  }, [
    actionLoading,
    mergeUser,
    normalizedEmail,
    requestCode,
    resetOtpState,
    setUser,
    updateUserMutation,
    userId,
    validEmail,
  ]);

  const runResendOtp = useCallback(async () => {
    if (secondsRemaining > 0 || actionLoading || !validEmail) return;
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_EMAIL_RESEND_OTP, {
      has_email: true,
    });
    setActionLoading(true);
    setOtpError(undefined);
    setActionError(undefined);
    try {
      const sent = await requestCode('resend_otp');
      if (sent) resetOtpState();
    } finally {
      setActionLoading(false);
    }
  }, [actionLoading, requestCode, resetOtpState, secondsRemaining, validEmail]);

  /**
   * The single post-verification continuation, shared by OTP and Google.
   *
   * Both paths land here so onboarding continues down exactly one code path:
   * refresh the profile the backend just changed, then hand off to the
   * success screen, which routes via `successRoute`.
   */
  const completeVerification = useCallback(
    async (verifiedEmail: string, screen: string) => {
      try {
        const refreshed = await profileQuery.refetch({ throwOnError: true });
        if (refreshed.data) {
          setUser(refreshed.data);
          if (refreshed.data.email) setEmail(refreshed.data.email.trim());
        } else {
          mergeUser({ email: verifiedEmail, isEmailVerified: true });
          setEmail(verifiedEmail);
        }
      } catch (refreshError) {
        logApiError(refreshError, {
          api: 'users/:id',
          flow: FLOW,
          screen,
          action: 'refresh_verified_profile',
          safePayload: { user_id_present: true },
        });
        // The backend has already recorded the verification; a failed refresh
        // must not strand the user on the form.
        mergeUser({ email: verifiedEmail, isEmailVerified: true });
        setEmail(verifiedEmail);
      }

      haptics.success();
      setStep('success');
    },
    [mergeUser, profileQuery, setUser],
  );

  const runVerifyOtpCode = useCallback(
    async (code?: string) => {
      const digits = sanitizeOtpInputValue(code ?? otp, OTP_LENGTH);
      if (digits.length !== OTP_LENGTH || actionLoading) return;

      const request = useAuthStore.getState().otpRequest;
      if (!request.requestId || request.identifier !== normalizedEmail) {
        setOtpSent(false);
        setOtp('');
        setActionError('OTP session expired. Request a new code.');
        haptics.error();
        clearOtpRequest();
        return;
      }

      setActionLoading(true);
      setOtpError(undefined);
      setActionError(undefined);
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_EMAIL_VERIFY_OTP, {
        otp_length: digits.length,
      });
      try {
        await verifyOtpMutation.mutateAsync({
          requestId: request.requestId,
          otpCode: digits,
          identifier: normalizedEmail,
          channel: ChannelEnum.EMAIL,
          generateAuth: false,
        });

        await completeVerification(normalizedEmail, 'email_otp');
      } catch (error) {
        logApiError(error, {
          api: 'auth/otp/verify',
          flow: FLOW,
          screen: 'email_otp',
          action: 'verify_otp',
          safePayload: { is_email: true, otp_length: digits.length },
        });
        applyRetryAfter(error);

        const code = getOtpErrorCode(error);
        // Mapped copy only — never the backend's own message, which may be a
        // 5xx body or an internal validation string.
        const failure = getEmailOtpFailureState(
          code,
          otpErrorCopy(error, undefined, 'auth/otp/verify'),
        );

        // Only a genuinely wrong code costs an attempt; network, timeout and
        // server faults must not push the user toward a lockout.
        let justLocked = false;
        if (code === 'OTP_MAX_ATTEMPTS_EXCEEDED') {
          attempts.lock();
          justLocked = true;
        } else if (code === 'INVALID_OTP') {
          attempts.recordFailure();
          justLocked = attempts.attemptsRemaining <= 1;
        }

        if (justLocked || failure.requireNewRequest) {
          clearOtpRequest();
          setOtpSent(false);
          setOtp('');
          attempts.reset();
          setActionError(justLocked ? LOCKED_COPY : failure.message);
          haptics.error();
        } else {
          setOtpError(failure.message);
          setOtpShakeSignal((signal) => signal + 1);
          haptics.error();
          if (failure.resendNow) setSecondsRemaining(0);
        }
      } finally {
        setActionLoading(false);
      }
    },
    [
      actionLoading,
      applyRetryAfter,
      attempts,
      clearOtpRequest,
      completeVerification,
      normalizedEmail,
      otp,
      verifyOtpMutation,
    ],
  );

  /**
   * Google path: open the account picker, hand the ID token to core-server and
   * continue down the same success path as OTP.
   *
   * The client never decides that an email is verified — it only forwards the
   * token. The ID token is never logged, stored or sent to analytics.
   */
  const runVerifyWithGoogle = useCallback(async () => {
    if (actionLoading || googleLoading || !userId) return;

    setGoogleLoading(true);
    setOtpError(undefined);
    setActionError(undefined);
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_EMAIL_VERIFY_GOOGLE);

    try {
      const google = await requestGoogleIdToken();
      if (google.status === 'failed') {
        // Dismissing the picker is an ordinary action, not a failure to report.
        const message = googleNativeFailureCopy(google.reason);
        if (message) {
          logApiError(`google_signin_${google.reason}`, {
            api: 'google/signin',
            flow: FLOW,
            screen: 'email_input',
            action: 'google_signin',
            // Goes through `detail`, not `safePayload`: safePayload keeps only
            // booleans and counter-ish numbers, so a string status code would
            // be silently dropped. Google's numeric status (10 =
            // DEVELOPER_ERROR) is a config signal, not user data.
            detail: `reason=${google.reason} native_code=${google.code ?? 'none'}`,
          });
          setActionError(message);
          haptics.error();
        }
        return;
      }

      const result = await verifyGoogleMutation.mutateAsync({
        idToken: google.idToken,
      });

      clearOtpRequest();
      await completeVerification(result.email, 'email_google');
    } catch (error) {
      logApiError(error, {
        api: 'auth/email/google/verify',
        flow: FLOW,
        screen: 'email_input',
        action: 'verify_email_google',
        // No token, no email — only whether the call happened.
        safePayload: { user_id_present: true },
      });
      applyRetryAfter(error);
      setActionError(googleEmailErrorCopy(error));
      haptics.error();
    } finally {
      setGoogleLoading(false);
    }
  }, [
    actionLoading,
    applyRetryAfter,
    clearOtpRequest,
    completeVerification,
    googleLoading,
    userId,
    verifyGoogleMutation,
  ]);

  // Ref latches, not `actionLoading`: that flag is set on a re-render, so
  // `onComplete` firing alongside the button can dispatch two requests first.
  const guardedSendOtp = useSubmitGuard(runSendOtp);
  const guardedResendOtp = useSubmitGuard(runResendOtp);
  const guardedVerifyOtpCode = useSubmitGuard(runVerifyOtpCode);
  const guardedVerifyWithGoogle = useSubmitGuard(runVerifyWithGoogle);
  const guardedRetryLoad = useSubmitGuard(
    useCallback(async () => {
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_EMAIL_RETRY, {
        is_gate_retry: Boolean(gate.error),
      });
      if (!userId) {
        router.replace(href(AppRoute.SignupVerifyMobile));
        return;
      }
      setRetrying(true);
      profileErrorLogged.current = false;
      setLoadError(undefined);
      setStep('loading');
      try {
        if (gate.error) await gate.retry();
        else await refetchUnavailableQueries([profileQuery]);
      } catch (error) {
        logApiError(error, {
          api: gate.error ? 'onboarding_gate' : 'users/:id',
          flow: FLOW,
          screen: 'email_loading',
          action: 'retry',
          safePayload: { is_gate_retry: Boolean(gate.error) },
        });
        setLoadError("We couldn't load your email details. Please try again.");
        setStep('error');
      } finally {
        setRetrying(false);
      }
    }, [gate, profileQuery, userId]),
  );

  /**
   * Last-resort catch. Every API path above handles its own failures, so
   * reaching here means an unexpected throw — show generic copy rather than
   * letting it escape as an unhandled rejection.
   */
  const runSafely = useCallback(
    async (action: () => Promise<unknown>, actionName: string) => {
      try {
        await action();
      } catch (error) {
        logApiError(error, {
          api: 'signup/email',
          flow: FLOW,
          screen: otpSent ? 'email_otp' : 'email_input',
          action: actionName,
          safePayload: { unexpected: true },
        });
        setActionError('Something went wrong. Please try again.');
        haptics.error();
        setRetrying(false);
      }
    },
    [otpSent],
  );

  const sendOtp = useCallback(
    () => runSafely(() => guardedSendOtp(), 'request_otp'),
    [guardedSendOtp, runSafely],
  );

  const resendOtp = useCallback(
    () => runSafely(() => guardedResendOtp(), 'resend_otp'),
    [guardedResendOtp, runSafely],
  );

  const verifyOtpCode = useCallback(
    (code?: string) =>
      runSafely(() => guardedVerifyOtpCode(code), 'verify_otp'),
    [guardedVerifyOtpCode, runSafely],
  );

  const verifyWithGoogle = useCallback(
    () => runSafely(() => guardedVerifyWithGoogle(), 'verify_email_google'),
    [guardedVerifyWithGoogle, runSafely],
  );

  const submit = useCallback(async () => {
    if (otpSent) await verifyOtpCode();
    else await sendOtp();
  }, [otpSent, sendOtp, verifyOtpCode]);

  const retryLoad = useCallback(async () => {
    await guardedRetryLoad();
  }, [guardedRetryLoad]);

  const canSubmit = useMemo(() => {
    if (actionLoading) return false;
    return otpSent ? otp.length === OTP_LENGTH : validEmail;
  }, [actionLoading, otp.length, otpSent, validEmail]);

  return {
    step,
    successRoute,
    email,
    emailError,
    otp,
    otpError,
    actionError,
    emailShakeSignal,
    otpShakeSignal,
    otpSent,
    secondsRemaining,
    canSubmit,
    actionLoading,
    googleAvailable,
    googleLoading,
    loadError,
    retrying,
    setEmailValue: (value: string) => {
      setEmail(value);
      // Validate the latest value only after the field loses focus again.
      setEmailTouched(false);
      setActionError(undefined);
      if (otpSent) {
        clearOtpRequest();
        setOtpSent(false);
        resetOtpState();
      }
    },
    markEmailTouched: () => setEmailTouched(true),
    setOtpValue: (value: string) => {
      setOtp(sanitizeOtpInputValue(value, OTP_LENGTH));
      setOtpError(undefined);
    },
    editEmail: () => {
      if (actionLoading) return;
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_EMAIL_EDIT);
      clearOtpRequest();
      setOtpSent(false);
      resetOtpState();
    },
    resendOtp,
    submit,
    verifyOtpCode,
    verifyWithGoogle,
    retryLoad,
    openHelp: () => {
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_EMAIL_HELP_OPENED);
      openSupportEmail({ flow: FLOW, screen: 'email_verification' });
    },
  };
}
