import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useLocalSearchParams, type Href } from 'expo-router';

import { useRequestOtp } from '@/api/queries/auth/useRequestOtp';
import { useVerifyOtp } from '@/api/queries/auth/useVerifyOtp';
import {
  useGetUserQuery,
  useUpdateUserMutation,
} from '@/api/queries/user/useUsersQueries';
import { ChannelEnum } from '@/api/types/auth.types';
import { sanitizeOtpInputValue } from '@/components/ui-v2/input/otp-input';
import { useOtpAttemptLimit, useSubmitGuard } from '@/hooks/shared';
import { getOtpErrorCode, otpErrorCopy } from '@/lib/auth/otp-errors';
import { errorCopy, getRetryAfterSeconds } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { validateEmailAddress } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { useUserStore } from '@/store/user';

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
  otpSent: boolean;
  secondsRemaining: number;
  canSubmit: boolean;
  actionLoading: boolean;
  loadError: string | undefined;
  setEmailValue: (value: string) => void;
  markEmailTouched: () => void;
  setOtpValue: (value: string) => void;
  editEmail: () => void;
  resendOtp: () => Promise<void>;
  submit: () => Promise<void>;
  verifyOtpCode: (code?: string) => Promise<void>;
  retryLoad: () => Promise<void>;
}

/** Real email OTP flow for the currently authenticated mobile user. */
export function useEmailOtp(): UseEmailOtp {
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const successRoute = resolveEmailSuccessRoute(redirect) as Href;
  const storedUser = useUserStore((state) => state.user);
  const userId = storedUser?.id;
  const setUser = useUserStore((state) => state.setUser);
  const mergeUser = useUserStore((state) => state.mergeUser);
  const clearOtpRequest = useAuthStore((state) => state.clearOtpRequest);

  const profileQuery = useGetUserQuery(userId);
  const updateUserMutation = useUpdateUserMutation();
  const requestOtpMutation = useRequestOtp();
  const verifyOtpMutation = useVerifyOtp();
  const attempts = useOtpAttemptLimit();
  const profileErrorLogged = useRef(false);

  const [step, setStep] = useState<EmailOtpStep>('loading');
  const [email, setEmail] = useState(storedUser?.email?.trim() ?? '');
  const [emailTouched, setEmailTouched] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [actionError, setActionError] = useState<string | undefined>();
  const [otpSent, setOtpSent] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_SECONDS);
  const [actionLoading, setActionLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | undefined>();

  useEffect(() => {
    if (
      step !== 'loading' ||
      profileQuery.isLoading ||
      profileQuery.isFetching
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
    if (profileQuery.isError) {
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
    setUser,
    step,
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
    emailTouched && normalizedEmail.length > 0 && !validEmail
      ? 'Enter a valid email address'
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
        if (result.success && result.requestId) return true;

        const message = result.error ?? 'Failed to send OTP. Please try again.';
        logApiError(message, {
          api: 'auth/otp/request',
          flow: FLOW,
          screen: otpSent ? 'email_otp' : 'email_input',
          action,
          safePayload: { channel: 'email', has_email: true },
        });
        setActionError(message);
        return false;
      } catch (error) {
        logApiError(error, {
          api: 'auth/otp/request',
          flow: FLOW,
          screen: otpSent ? 'email_otp' : 'email_input',
          action,
          safePayload: { channel: 'email', has_email: true },
        });
        applyRetryAfter(error);
        setActionError(
          otpErrorCopy(error, 'Failed to send OTP. Please try again.'),
        );
        return false;
      }
    },
    [applyRetryAfter, normalizedEmail, otpSent, requestOtpMutation],
  );

  const runSendOtp = useCallback(async () => {
    setEmailTouched(true);
    setActionError(undefined);
    if (!validEmail || !userId || actionLoading) return;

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

  const runVerifyOtpCode = useCallback(
    async (code?: string) => {
      const digits = sanitizeOtpInputValue(code ?? otp, OTP_LENGTH);
      if (digits.length !== OTP_LENGTH || actionLoading) return;

      const request = useAuthStore.getState().otpRequest;
      if (!request.requestId || request.identifier !== normalizedEmail) {
        setOtpSent(false);
        setOtp('');
        setActionError('OTP session expired. Request a new code.');
        clearOtpRequest();
        return;
      }

      setActionLoading(true);
      setOtpError(undefined);
      setActionError(undefined);
      try {
        await verifyOtpMutation.mutateAsync({
          requestId: request.requestId,
          otpCode: digits,
          identifier: normalizedEmail,
          channel: ChannelEnum.EMAIL,
          generateAuth: false,
        });

        try {
          const refreshed = await profileQuery.refetch({ throwOnError: true });
          if (refreshed.data) setUser(refreshed.data);
          else mergeUser({ email: normalizedEmail, isEmailVerified: true });
        } catch (refreshError) {
          logApiError(refreshError, {
            api: 'users/:id',
            flow: FLOW,
            screen: 'email_otp',
            action: 'refresh_verified_profile',
            safePayload: { user_id_present: true },
          });
          mergeUser({ email: normalizedEmail, isEmailVerified: true });
        }

        setStep('success');
      } catch (error) {
        logApiError(error, {
          api: 'auth/otp/verify',
          flow: FLOW,
          screen: 'email_otp',
          action: 'verify_otp',
          safePayload: { channel: 'email', otp_length: digits.length },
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
        } else {
          setOtpError(failure.message);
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
      mergeUser,
      normalizedEmail,
      otp,
      profileQuery,
      setUser,
      verifyOtpMutation,
    ],
  );

  // Ref latches, not `actionLoading`: that flag is set on a re-render, so
  // `onComplete` firing alongside the button can dispatch two requests first.
  const guardedSendOtp = useSubmitGuard(runSendOtp);
  const guardedResendOtp = useSubmitGuard(runResendOtp);
  const guardedVerifyOtpCode = useSubmitGuard(runVerifyOtpCode);
  const guardedRetryLoad = useSubmitGuard(
    useCallback(async () => {
      if (!userId) return;
      profileErrorLogged.current = false;
      setLoadError(undefined);
      setStep('loading');
      await profileQuery.refetch();
    }, [profileQuery, userId]),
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
    otpSent,
    secondsRemaining,
    canSubmit,
    actionLoading,
    loadError,
    setEmailValue: (value: string) => {
      setEmail(value);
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
      clearOtpRequest();
      setOtpSent(false);
      resetOtpState();
    },
    resendOtp,
    submit,
    verifyOtpCode,
    retryLoad,
  };
}
