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
import { getOtpErrorCode } from '@/lib/auth/otp-errors';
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
    if (!profileQuery.data) return;

    setUser(profileQuery.data);
    if (profileQuery.data.email) setEmail(profileQuery.data.email.trim());
    setStep(profileQuery.data.isEmailVerified ? 'success' : 'form');
  }, [
    profileQuery.data,
    profileQuery.error,
    profileQuery.isError,
    profileQuery.isFetching,
    profileQuery.isLoading,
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
        setActionError(
          error instanceof Error
            ? error.message
            : 'Failed to send OTP. Please try again.',
        );
        return false;
      }
    },
    [normalizedEmail, otpSent, requestOtpMutation],
  );

  const sendOtp = useCallback(async () => {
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
      setActionError(
        error instanceof Error
          ? error.message
          : "We couldn't save your email. Please try again.",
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

  const resendOtp = useCallback(async () => {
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

  const verifyOtpCode = useCallback(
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
        const failure = getEmailOtpFailureState(
          getOtpErrorCode(error),
          error instanceof Error ? error.message : undefined,
        );
        if (failure.requireNewRequest) {
          clearOtpRequest();
          setOtpSent(false);
          setOtp('');
          setActionError(failure.message);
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
      clearOtpRequest,
      mergeUser,
      normalizedEmail,
      otp,
      profileQuery,
      setUser,
      verifyOtpMutation,
    ],
  );

  const submit = useCallback(async () => {
    if (otpSent) await verifyOtpCode();
    else await sendOtp();
  }, [otpSent, sendOtp, verifyOtpCode]);

  const retryLoad = useCallback(async () => {
    if (!userId) return;
    profileErrorLogged.current = false;
    setLoadError(undefined);
    setStep('loading');
    await profileQuery.refetch();
  }, [profileQuery, userId]);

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
