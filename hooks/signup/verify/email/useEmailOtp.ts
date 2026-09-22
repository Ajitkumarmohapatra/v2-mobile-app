import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useRequestOtp } from '@/api/queries/auth/useRequestOtp';
import { useVerifyEmailWithGoogle } from '@/api/queries/auth/useVerifyEmailWithGoogle';
import { useVerifyOtp } from '@/api/queries/auth/useVerifyOtp';
import {
  applyUserPatch,
  reconcileUserProfile,
  useGetUserQuery,
  USERS_QUERY_KEYS,
  useUpdateUserMutation,
} from '@/api/queries/user/useUsersQueries';
import { ChannelEnum } from '@/api/types/auth.types';
import type { User } from '@/api/types/user.types';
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
  googleAudienceTag,
  isGoogleEmailVerifyAvailable,
  requestGoogleIdToken,
} from '@/lib/auth/google-email-verify';
import { getOtpErrorCode, otpErrorCopy } from '@/lib/auth/otp-errors';
import { errorCopy, getRetryAfterSeconds } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable } from '@/lib/http';
import {
  parseSipSetupJourneyParam,
  SIP_SETUP_JOURNEY_PARAM,
} from '@/lib/navigation/flow-step-policy';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import {
  commitGuardedUnverifiedEmail,
  commitGuardedVerifiedEmail,
  reconcileNullableFullUserResponse,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { validateEmailAddress } from '@/lib/utils';
import {
  normalizeInvestmentOrderIdParam,
  sipSetupRoute,
} from '@/lib/wealth/sip-order-route';
import { useAuthStore } from '@/store/auth';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useQueryClient } from '@tanstack/react-query';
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

type LoadOutcome =
  | { kind: 'pending' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; profile: User };

const PROFILE_LOAD_ERROR_COPY =
  "We couldn't load your email details. Please try again.";

function resolveLoadOutcome(input: {
  userHydrated: boolean;
  userId: string | undefined;
  profile: User | undefined;
  profileSettling: boolean;
  gateLoading: boolean;
  gateError: boolean;
}): LoadOutcome {
  if (!input.userHydrated || input.profileSettling || input.gateLoading) {
    return { kind: 'pending' };
  }
  if (input.gateError) {
    return {
      kind: 'error',
      message: "We couldn't confirm your onboarding details. Please try again.",
    };
  }
  if (!input.userId) {
    return {
      kind: 'error',
      message: 'Your session details are unavailable. Please sign in again.',
    };
  }
  // Settled with no profile — a failed read or simply nothing to show. Without
  // this the step stays on `loading` forever and the user stares at a spinner
  // that will never resolve.
  if (!input.profile) {
    return { kind: 'error', message: PROFILE_LOAD_ERROR_COPY };
  }
  return { kind: 'ready', profile: input.profile };
}

export interface UseEmailOtp {
  step: EmailOtpStep;
  successRoute: Href;
  /**
   * Where Back goes: the amount screen, not the PAN step behind this one.
   */
  backRoute: Href;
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
}

/** Real email OTP flow for the currently authenticated mobile user. */
export function useEmailOtp(): UseEmailOtp {
  const queryClient = useQueryClient();
  const {
    redirect,
    investmentOrderId: routeOrderId,
    setupJourney: routeSetupJourney,
  } = useLocalSearchParams<{
    redirect?: string;
    investmentOrderId?: string | string[];
    setupJourney?: string | string[];
  }>();
  const fallbackSuccessRoute = resolveEmailSuccessRoute(redirect) as Href;
  const redirectSearch = new URLSearchParams(
    String(fallbackSuccessRoute).split('?')[1] ?? '',
  );
  const investmentOrderId =
    normalizeInvestmentOrderIdParam(routeOrderId) ||
    normalizeInvestmentOrderIdParam(
      redirectSearch.get('investmentOrderId') ?? undefined,
    );
  /**
   * Same reasoning as the PAN screen: the gate only routes here for an account
   * that is not yet complete, so this screen is always part of a first
   * investment and a route without the marker is a route that dropped it.
   */
  const setupJourney =
    parseSipSetupJourneyParam(routeSetupJourney) ??
    parseSipSetupJourneyParam(
      redirectSearch.get(SIP_SETUP_JOURNEY_PARAM) ?? undefined,
    ) ??
    'first-investment';
  const storedUser = useUserStore((state) => state.user);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = storedUser?.id;
  const mergeUser = useUserStore((state) => state.mergeUser);
  const clearOtpRequest = useAuthStore((state) => state.clearOtpRequest);
  const gate = useOnboardingGate(userHydrated && Boolean(userId));
  const successRoute =
    gate.route && gate.step && gate.step !== 'email'
      ? sipSetupRoute(String(gate.route), investmentOrderId, setupJourney)
      : fallbackSuccessRoute;

  const backRoute = sipSetupRoute(
    String(href(AppRoute.SipCreate)),
    investmentOrderId,
    setupJourney,
  );

  const profileQuery = useGetUserQuery(userId, {
    enabled: false,
    retry: false,
  });
  const updateUserMutation = useUpdateUserMutation();
  const requestOtpMutation = useRequestOtp();
  const verifyOtpMutation = useVerifyOtp();
  const verifyGoogleMutation = useVerifyEmailWithGoogle();
  const attempts = useOtpAttemptLimit();
  const profile = profileQuery.data ?? storedUser ?? undefined;
  const profileUnavailable = !profile && isQueryUnavailable(profileQuery);
  const profileErrorLogged = useRef(false);
  const navigated = useRef(false);
  const googlePickerOpened = useRef(false);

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

  // Where the loading step lands once everything it waits on has settled.
  // Pure, so it is applied during render: the step moves in the same frame
  // rather than one commit later. The profile itself is already in the store —
  // the query seam is the only writer — so nothing here has to sync it.
  const loadOutcome =
    step === 'loading'
      ? resolveLoadOutcome({
          userHydrated,
          userId,
          profile,
          profileSettling:
            !profile && (profileQuery.isLoading || profileQuery.isFetching),
          gateLoading: gate.loading,
          gateError: Boolean(gate.error),
        })
      : null;
  if (loadOutcome?.kind === 'error') {
    setLoadError(loadOutcome.message);
    setStep('error');
  } else if (loadOutcome?.kind === 'ready') {
    if (loadOutcome.profile.email) setEmail(loadOutcome.profile.email.trim());
    setStep(loadOutcome.profile.isEmailVerified ? 'success' : 'form');
  }

  // Logged once per attempt; the retry resets the latch.
  useEffect(() => {
    if (
      !profileUnavailable ||
      !profileQuery.error ||
      profileErrorLogged.current
    ) {
      return;
    }
    profileErrorLogged.current = true;
    logApiError(profileQuery.error, {
      api: 'users/:id',
      flow: FLOW,
      screen: 'email_loading',
      action: 'fetch_profile',
      safePayload: { user_id_present: true },
    });
  }, [profileQuery.error, profileUnavailable]);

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
    async (
      action: 'request_otp' | 'resend_otp',
      ownerGuard: OnboardingOwnerGuard,
    ): Promise<boolean> => {
      try {
        const result = await requestOtpMutation.mutateAsync({
          channel: ChannelEnum.EMAIL,
          identifier: normalizedEmail,
          ownerGuard,
          ownerUserId: userId,
        });
        const currentOwner = useOnboardingBootstrapStore
          .getState()
          .captureOwnerGuard();
        if (
          useUserStore.getState().user?.id !== userId ||
          currentOwner?.ownerUserId !== ownerGuard.ownerUserId ||
          currentOwner.ownerGeneration !== ownerGuard.ownerGeneration
        ) {
          throw new Error('Onboarding owner was superseded');
        }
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
    [applyRetryAfter, normalizedEmail, otpSent, requestOtpMutation, userId],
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
      const ownerGuard = useOnboardingBootstrapStore
        .getState()
        .ensureOwnerGuard(userId);
      if (!ownerGuard || ownerGuard.ownerUserId !== userId) {
        throw new Error('Onboarding owner is unavailable');
      }
      const response = await updateUserMutation.mutateAsync({
        id: userId,
        data: { email: normalizedEmail },
      });
      if (!response) {
        const accepted = commitGuardedUnverifiedEmail(
          { guard: ownerGuard, userId, email: normalizedEmail },
          {
            isOwnerCurrent: (guard) => {
              const current = useOnboardingBootstrapStore
                .getState()
                .captureOwnerGuard();
              return Boolean(
                useUserStore.getState().user?.id === userId &&
                current?.ownerUserId === guard.ownerUserId &&
                current.ownerGeneration === guard.ownerGeneration,
              );
            },
            markCheckpointUnverified: (guard) =>
              useOnboardingBootstrapStore.getState().markEmailUnverified(guard),
            getExactQuery: (id) =>
              queryClient.getQueryData<User>(USERS_QUERY_KEYS.detail(id)),
            // One writer for the profile: the patch seam updates the query
            // cache and the persisted store together.
            setExactQuery: (id, updated) => {
              applyUserPatch(queryClient, id, updated);
            },
            mergeUser,
          },
        );
        if (!accepted) throw new Error('Onboarding owner was superseded');
      }
      const updated = await reconcileNullableFullUserResponse(response, () =>
        reconcileUserProfile(queryClient, userId, ownerGuard),
      );
      if (
        normalizeEmail(updated.email ?? '') !== normalizedEmail ||
        updated.isEmailVerified
      ) {
        throw new Error('Updated email could not be confirmed');
      }

      const sent = await requestCode('request_otp', ownerGuard);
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
    queryClient,
    requestCode,
    resetOtpState,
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
      const ownerGuard = useOnboardingBootstrapStore
        .getState()
        .ensureOwnerGuard(userId);
      if (!ownerGuard || ownerGuard.ownerUserId !== userId) {
        throw new Error('Onboarding owner is unavailable');
      }
      const sent = await requestCode('resend_otp', ownerGuard);
      if (sent) resetOtpState();
    } finally {
      setActionLoading(false);
    }
  }, [
    actionLoading,
    requestCode,
    resetOtpState,
    secondsRemaining,
    userId,
    validEmail,
  ]);

  /**
   * The single post-verification continuation, shared by OTP and Google.
   *
   * Both paths land here after their exact response owner has patched the
   * verified email, so completion never spends a redundant profile read.
   */
  const completeVerification = useCallback(
    async (
      verifiedEmail: string,
      _screen: string,
      ownerGuard: OnboardingOwnerGuard,
    ) => {
      const current = useOnboardingBootstrapStore
        .getState()
        .captureOwnerGuard();
      if (
        current?.ownerUserId !== ownerGuard.ownerUserId ||
        current.ownerGeneration !== ownerGuard.ownerGeneration
      ) {
        throw new Error('Email verification owner was superseded');
      }
      setEmail(verifiedEmail.trim());
      haptics.success();
      setStep('success');
    },
    [],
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
        const ownerGuard = useOnboardingBootstrapStore
          .getState()
          .ensureOwnerGuard(userId);
        if (!ownerGuard || ownerGuard.ownerUserId !== userId) {
          throw new Error('Onboarding owner is unavailable');
        }
        await verifyOtpMutation.mutateAsync({
          requestId: request.requestId,
          otpCode: digits,
          identifier: normalizedEmail,
          channel: ChannelEnum.EMAIL,
          generateAuth: false,
        });

        await completeVerification(normalizedEmail, 'email_otp', ownerGuard);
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
      userId,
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
      const ownerGuard = useOnboardingBootstrapStore
        .getState()
        .ensureOwnerGuard(userId);
      if (!ownerGuard || ownerGuard.ownerUserId !== userId) {
        throw new Error('Onboarding owner is unavailable');
      }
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
            // `audience` is the tail of the OAuth client's numeric prefix, not
            // a credential: it is the one thing that distinguishes "the uat
            // build asked prod's backend" from a genuine device failure.
            detail: `reason=${google.reason} native_code=${google.code ?? 'none'} audience=${googleAudienceTag()}`,
          });
          setActionError(message);
          haptics.error();
        }
        return;
      }

      const result = await verifyGoogleMutation.mutateAsync({
        payload: { idToken: google.idToken },
        guard: ownerGuard,
        userId,
      });
      if (!result.success || !result.email.trim()) {
        throw new Error('Google email verification was unsuccessful');
      }
      const accepted = commitGuardedVerifiedEmail(
        { guard: ownerGuard, userId, email: result.email },
        {
          isOwnerCurrent: (guard) => {
            const current = useOnboardingBootstrapStore
              .getState()
              .captureOwnerGuard();
            return Boolean(
              current &&
              current.ownerUserId === guard.ownerUserId &&
              current.ownerGeneration === guard.ownerGeneration,
            );
          },
          markCheckpointVerified: (guard) =>
            useOnboardingBootstrapStore.getState().markEmailVerified(guard),
          getExactQuery: (id) =>
            queryClient.getQueryData<User>(USERS_QUERY_KEYS.detail(id)),
          setExactQuery: (id, updated) => {
            applyUserPatch(queryClient, id, updated);
          },
          mergeUser,
        },
      );
      if (!accepted) throw new Error('Email verification was superseded');
      clearOtpRequest();
      await completeVerification(result.email, 'email_google', ownerGuard);
    } catch (error) {
      logApiError(error, {
        api: 'auth/email/google/verify',
        flow: FLOW,
        screen: 'email_input',
        action: 'verify_email_google',
        // No token, no email — only whether the call happened.
        safePayload: { user_id_present: true },
        // A rejection here is nearly always an audience the backend does not
        // allowlist; without this the log cannot tell which client was sent.
        detail: `audience=${googleAudienceTag()}`,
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
    mergeUser,
    queryClient,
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
        else await profileQuery.refetch({ throwOnError: true });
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

  useEffect(() => {
    if (
      googlePickerOpened.current ||
      step !== 'form' ||
      otpSent ||
      !googleAvailable ||
      !userId ||
      gate.loading ||
      gate.error
    ) {
      return;
    }
    googlePickerOpened.current = true;
    void verifyWithGoogle();
  }, [
    gate.error,
    gate.loading,
    googleAvailable,
    otpSent,
    step,
    userId,
    verifyWithGoogle,
  ]);

  const submit = useCallback(async () => {
    if (otpSent) await verifyOtpCode();
    else await sendOtp();
  }, [otpSent, sendOtp, verifyOtpCode]);

  const retryLoad = useCallback(async () => {
    await guardedRetryLoad();
  }, [guardedRetryLoad]);

  const canSubmit = useMemo(() => {
    if (actionLoading || gate.loading || gate.error) return false;
    return otpSent ? otp.length === OTP_LENGTH : validEmail;
  }, [
    actionLoading,
    gate.error,
    gate.loading,
    otp.length,
    otpSent,
    validEmail,
  ]);

  return {
    step,
    successRoute,
    backRoute,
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
  };
}
