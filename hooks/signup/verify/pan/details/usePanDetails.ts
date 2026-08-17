import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  reconcileUserProfile,
  useGetUserQuery,
  usePopulateUserDetailsMutation,
  useUpdateUserMutation,
  useVerifyPanMutation,
} from '@/api/queries/user/useUsersQueries';
import type { User } from '@/api/types/user.types';
import type { PanDetailsHeadingVariant } from '@/components/app/signup/pan/pan-details-heading';
import { useSubmitGuard } from '@/hooks/shared';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { errorCopy, getRetryAfterSeconds } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { AppRoute, href, verifyEmailRoute } from '@/lib/routes';
import {
  isOnboardingOwnerGuardCurrentForUser,
  reconcileNullableFullUserResponse,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import {
  displayDateToIso,
  getInvestmentAgeError,
  isPartialPan,
  isWithinInvestmentAge,
  normalizeIsoDate,
  parseIsoDate,
  sanitizePan,
  toIsoDate,
  validatePan,
} from '@/lib/utils';
import {
  normalizeInvestmentOrderIdParam,
  sipInvestmentOrderRoute,
} from '@/lib/wealth/sip-order-route';
import {
  useOnboardingBootstrapStore,
  useSignupDraftStore,
} from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildPanProfilePayload,
  formatProfileName,
  getPanVerificationError,
  isIdentityAlreadySaved,
  splitFullName,
} from './pan-details.helpers';

const FLOW = 'signup_pan';

export type PanStep = 'fetching' | 'form' | 'verified' | 'error';

/** Headline + body of a named failure, rendered as a callout above the CTA. */
export interface PanErrorCallout {
  title: string;
  message: string;
}

function isValidBirthDate(iso: string): boolean {
  const birth = parseIsoDate(iso);
  return Boolean(birth && birth.getTime() <= Date.now());
}

export interface UsePanDetails {
  step: PanStep;
  variant: PanDetailsHeadingVariant;
  pan: string;
  fullName: string;
  defaultDob: string | undefined;
  panError: string | undefined;
  nameError: string | undefined;
  dobError: string | undefined;
  panShakeSignal: number;
  nameShakeSignal: number;
  dobShakeSignal: number;
  /** Named failure callout shown above the CTA; undefined when there is none. */
  submitError: PanErrorCallout | undefined;
  loadError: string | undefined;
  retrying: boolean;
  verifiedRoute: Href;
  canSubmit: boolean;
  submitting: boolean;
  panInUseVisible: boolean;
  panNotFoundVisible: boolean;
  /** Masked mobile owning a duplicate PAN; null when it can't be resolved. */
  linkedPhone: string | null;
  setPanValue: (value: string) => void;
  setNameValue: (value: string) => void;
  onPanBlur: () => void;
  onDobChange: (date: Date | null, formattedValue: string) => void;
  handleContinue: () => Promise<void>;
  retryLoad: () => Promise<void>;
  dismissPanInUse: () => void;
  dismissPanNotFound: () => void;
}

/**
 * PAN identity flow. Auto-population uses the backend's name+mobile endpoint;
 * manual submission persists identity first and then uses `/users/pan/verify`.
 * Consecutive calls share one loading state and the screen stays presentational.
 */
export function usePanDetails(): UsePanDetails {
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    investmentOrderId?: string | string[];
  }>();
  const storedUser = useUserStore((state) => state.user);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = storedUser?.id;
  const setUser = useUserStore((state) => state.setUser);
  const panDraft = useSignupDraftStore((state) => state.panDetails);
  const aadhaarName = useSignupDraftStore((state) => state.aadhaarName);
  const setPanDetailsDraft = useSignupDraftStore(
    (state) => state.setPanDetailsDraft,
  );

  const profileQuery = useGetUserQuery(userId, {
    enabled: false,
    retry: false,
  });
  const profile = profileQuery.data ?? storedUser ?? undefined;
  const profileUnavailable = !profile && isQueryUnavailable(profileQuery);
  const updateUser = useUpdateUserMutation();
  const populateDetails = usePopulateUserDetailsMutation(userId);
  const verifyPan = useVerifyPanMutation(userId);
  const gate = useOnboardingGate();
  // Route first, then the gate's server-resolved order. Never a persisted draft:
  // a draft outlives the order it was written for, so it can name a SIP this
  // flow has nothing to do with.
  const investmentOrderId =
    normalizeInvestmentOrderIdParam(params.investmentOrderId) ||
    gate.investmentOrderId?.trim() ||
    '';
  const initialRunStarted = useRef(false);
  const navigated = useRef(false);

  const [step, setStep] = useState<PanStep>('fetching');
  // 'confirm' when auto-population prefilled the identity (user checks it),
  // 'manual' when nothing came back and they must type it in. Drives the
  // heading + subtitle copy.
  const [mode, setMode] = useState<'manual' | 'confirm'>('manual');
  const [pan, setPan] = useState(panDraft?.pan?.trim().toUpperCase() ?? '');
  const [fullName, setFullName] = useState(
    panDraft?.fullName || aadhaarName || '',
  );
  const [dobIso, setDobIso] = useState<string | null>(panDraft?.dob ?? null);
  const [panTouched, setPanTouched] = useState(false);
  const [dobTouched, setDobTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [panInUseVisible, setPanInUseVisible] = useState(false);
  const [panNotFoundVisible, setPanNotFoundVisible] = useState(false);
  const [linkedPhone, setLinkedPhone] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<PanErrorCallout | undefined>();
  /**
   * Seconds left on a server-stated rate-limit cooldown.
   *
   * PAN verification is capped per user, and re-tapping into a closed window
   * only earns another 429. Counting the wait down keeps the button honest
   * about when it can be used again.
   */
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [loadError, setLoadError] = useState<string | undefined>();
  const [serverPanError, setServerPanError] = useState<string | undefined>();
  const [serverNameError, setServerNameError] = useState<string | undefined>();
  const [serverDobError, setServerDobError] = useState<string | undefined>();
  const [typedDobError, setTypedDobError] = useState<string | undefined>();
  const [panShakeSignal, setPanShakeSignal] = useState(0);
  const [nameShakeSignal, setNameShakeSignal] = useState(0);
  const [dobShakeSignal, setDobShakeSignal] = useState(0);

  const panAttemptIsCurrent = useCallback(
    (guard: OnboardingOwnerGuard | null, expectedUserId: string) => {
      const checkpoint = useOnboardingBootstrapStore.getState();
      return isOnboardingOwnerGuardCurrentForUser(
        checkpoint,
        checkpoint.ownerGeneration,
        guard,
        useUserStore.getState().user?.id,
        expectedUserId,
      );
    },
    [],
  );

  const verifiedRoute =
    gate.route && gate.step && !['pan', 'email'].includes(gate.step)
      ? sipInvestmentOrderRoute(String(gate.route), investmentOrderId)
      : verifyEmailRoute({
          redirect: sipInvestmentOrderRoute(
            AppRoute.WealthBankAccountAdd,
            investmentOrderId,
          ),
        });

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setTimeout(
      () => setCooldownSeconds((seconds) => seconds - 1),
      1_000,
    );
    return () => clearTimeout(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    if (
      !userHydrated ||
      gate.loading ||
      gate.error ||
      submitting ||
      step === 'verified' ||
      navigated.current
    ) {
      return;
    }
    if (!userId) {
      navigated.current = true;
      router.replace(href(AppRoute.SignupVerifyMobile));
      return;
    }
    if (!gate.step || gate.step === 'pan') return;
    if (!gate.route) return;
    navigated.current = true;
    router.replace(
      sipInvestmentOrderRoute(String(gate.route), investmentOrderId),
    );
  }, [
    gate.error,
    gate.loading,
    gate.route,
    gate.step,
    investmentOrderId,
    step,
    submitting,
    userHydrated,
    userId,
  ]);

  const hydrateFromProfile = useCallback(
    (profile: User, options?: { verified?: boolean }) => {
      const profileName = formatProfileName(profile);
      const profileDob = normalizeIsoDate(profile.dateOfBirth);
      const nextName = profileName || fullName;
      const nextDob = profileDob || dobIso;
      const nextPan = validatePan(profile.panNumber ?? '')
        ? profile.panNumber!
        : pan;

      setUser(profile);
      setFullName(nextName);
      setDobIso(nextDob);
      if (nextPan) setPan(nextPan);

      if (options?.verified) {
        setPanDetailsDraft({
          pan: profile.panNumber || nextPan,
          fullName: nextName,
          dob: nextDob,
          gender: profile.gender ?? panDraft?.gender ?? '',
        });
      }
    },
    [dobIso, fullName, pan, panDraft?.gender, setPanDetailsDraft, setUser],
  );

  const openForm = useCallback(
    (profile?: User | null) => {
      if (profile) hydrateFromProfile(profile);
      // Everything already on file → the user is confirming, not entering.
      const prefilled = Boolean(
        profile &&
        validatePan(profile.panNumber ?? '') &&
        formatProfileName(profile) &&
        profile.dateOfBirth,
      );
      setMode(prefilled ? 'confirm' : 'manual');
      setLoadError(undefined);
      setStep('form');
    },
    [hydrateFromProfile],
  );

  const runAutoPopulation = useCallback(
    async (profile: User) => {
      const flowGuard = useOnboardingBootstrapStore
        .getState()
        .ensureOwnerGuard(profile.id);
      // A guard we cannot establish must not silently abandon the screen on
      // 'fetching' — open the form so the user can type their PAN by hand.
      if (!panAttemptIsCurrent(flowGuard, profile.id)) {
        openForm(profile);
        return;
      }

      if (profile.isPanVerified) {
        hydrateFromProfile(profile, { verified: true });
        setStep('verified');
        return;
      }

      const profileName = formatProfileName(profile);
      const nameForLookup = profileName || aadhaarName?.trim() || '';
      if (!nameForLookup) {
        openForm(profile);
        return;
      }

      if (!profileName) {
        try {
          const updated = await updateUser.mutateAsync({
            id: profile.id,
            data: splitFullName(nameForLookup),
          });
          if (!panAttemptIsCurrent(flowGuard, profile.id)) return;
          if (!updated) {
            const reconciled = await reconcileNullableFullUserResponse(
              updated,
              () => reconcileUserProfile(queryClient, profile.id, flowGuard),
            );
            if (!panAttemptIsCurrent(flowGuard, profile.id)) return;
            if (!formatProfileName(reconciled)) {
              openForm(profile);
              return;
            }
          }
        } catch (error) {
          if (!panAttemptIsCurrent(flowGuard, profile.id)) return;
          logApiError(error, {
            api: 'users/:id',
            flow: FLOW,
            screen: 'pan_fetching',
            action: 'persist_name_for_auto_fetch',
            safePayload: { fields_count: 3 },
          });
          openForm(profile);
          return;
        }
      }

      try {
        const result = await populateDetails.mutateAsync();
        if (!panAttemptIsCurrent(flowGuard, profile.id)) return;
        if (!result.success) {
          logApiError('pan_auto_population_unsuccessful', {
            api: 'users/populate-details',
            flow: FLOW,
            screen: 'pan_fetching',
            action: 'auto_populate',
            safePayload: {
              has_saved_name: true,
              has_reason: Boolean(result.reason),
            },
          });
          openForm(profile);
          return;
        }
        const nextProfile = await reconcileUserProfile(
          queryClient,
          profile.id,
          flowGuard,
        );
        if (!panAttemptIsCurrent(flowGuard, profile.id)) return;
        if (nextProfile.isPanVerified) {
          hydrateFromProfile(nextProfile, { verified: true });
          setStep('verified');
          return;
        }
        openForm(nextProfile);
      } catch (error) {
        if (!panAttemptIsCurrent(flowGuard, profile.id)) return;
        logApiError(error, {
          api: 'users/populate-details',
          flow: FLOW,
          screen: 'pan_fetching',
          action: 'auto_populate',
          safePayload: { has_saved_name: true },
        });
        openForm(profile);
      }
    },
    [
      aadhaarName,
      hydrateFromProfile,
      openForm,
      panAttemptIsCurrent,
      populateDetails,
      queryClient,
      updateUser,
    ],
  );

  useEffect(() => {
    if (
      step !== 'fetching' ||
      !userHydrated ||
      gate.loading ||
      (profileQuery.data === undefined &&
        (profileQuery.isLoading || profileQuery.isFetching))
    ) {
      return;
    }
    if (gate.error) {
      setLoadError(gate.error);
      setStep('error');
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
      if (profileQuery.error) {
        logApiError(profileQuery.error, {
          api: 'users/:id',
          flow: FLOW,
          screen: 'pan_fetching',
          action: 'fetch_profile',
          safePayload: { user_id_present: true },
        });
      }
      setLoadError("We couldn't load your PAN details. Please try again.");
      setStep('error');
      return;
    }
    if (!profile) {
      setLoadError("We couldn't load your PAN details. Please try again.");
      setStep('error');
      return;
    }
    if (initialRunStarted.current) return;

    initialRunStarted.current = true;
    void runAutoPopulation(profile);
  }, [
    profileQuery.data,
    profileQuery.error,
    profileQuery.isError,
    profileQuery.isFetching,
    profileQuery.isLoading,
    profileUnavailable,
    profile,
    gate.error,
    gate.loading,
    runAutoPopulation,
    step,
    userHydrated,
    userId,
  ]);

  const panValidationError = useMemo(() => {
    if (serverPanError) return serverPanError;
    if (pan.length === 0) return undefined;
    // Per-keystroke: a character that can never sit at that position is wrong
    // now. Incompleteness only reads as an error once the field is left.
    if (!isPartialPan(pan)) {
      return pan.length <= 5
        ? 'Incorrect PAN format. eg. ABCDE1234F'
        : pan.length <= 9
          ? 'Incorrect PAN format. eg. ABCDE1234F'
          : 'Incorrect PAN format. eg. ABCDE1234F';
    }
    if (!panTouched) return undefined;
    return validatePan(pan) ? undefined : 'Enter all 10 characters of your PAN';
  }, [pan, panTouched, serverPanError]);

  const nameValidationError = useMemo(() => {
    if (serverNameError) return serverNameError;
    if (fullName.trim().length === 0) return undefined;
    return fullName.trim().length < 2 ? 'Enter your full name' : undefined;
  }, [fullName, serverNameError]);

  const dobValidationError = useMemo(() => {
    if (serverDobError) return serverDobError;
    if (typedDobError) return typedDobError;
    if (!dobTouched) return undefined;
    if (!dobIso || !isValidBirthDate(dobIso)) {
      return 'Enter a valid date of birth';
    }
    return getInvestmentAgeError(dobIso);
  }, [dobIso, dobTouched, serverDobError, typedDobError]);

  const changePan = useCallback((value: string) => {
    setServerPanError(undefined);
    setSubmitError(undefined);
    // A valid PAN prefix is not incomplete until the user leaves the field.
    // Position errors still surface immediately through `isPartialPan`.
    setPanTouched(false);
    // The `pan` variant has already uppercased, stripped and capped the value
    // on its way here; this is the last gate before it reaches state.
    setPan(sanitizePan(value));
  }, []);

  const changeName = useCallback((value: string) => {
    setServerNameError(undefined);
    setSubmitError(undefined);
    setFullName(value);
  }, []);

  const markPanTouched = useCallback(() => setPanTouched(true), []);

  const canSubmit =
    userHydrated &&
    !gate.loading &&
    !gate.error &&
    validatePan(pan) &&
    fullName.trim().length >= 2 &&
    dobIso !== null &&
    isValidBirthDate(dobIso) &&
    isWithinInvestmentAge(dobIso) &&
    !submitting &&
    cooldownSeconds === 0;

  const runContinue = useCallback(async () => {
    if (cooldownSeconds > 0) {
      haptics.error();
      return;
    }
    setPanTouched(true);
    setDobTouched(true);
    setSubmitError(undefined);
    const localPanError = !validatePan(pan)
      ? pan.length === 0
        ? 'Enter your PAN'
        : 'Enter all 10 characters of your PAN'
      : undefined;
    const localNameError =
      fullName.trim().length < 2 ? 'Enter your full name' : undefined;
    const localDobError =
      !dobIso || !isValidBirthDate(dobIso) || !isWithinInvestmentAge(dobIso)
        ? ((dobIso && getInvestmentAgeError(dobIso)) ??
          'Enter a valid date of birth')
        : undefined;

    setServerPanError(localPanError);
    setServerNameError(localNameError);
    setServerDobError(localDobError);

    const firstInvalid = localPanError
      ? 'pan'
      : localNameError
        ? 'name'
        : localDobError
          ? 'dob'
          : null;
    if (firstInvalid) {
      if (firstInvalid === 'pan') setPanShakeSignal((signal) => signal + 1);
      else if (firstInvalid === 'name')
        setNameShakeSignal((signal) => signal + 1);
      else setDobShakeSignal((signal) => signal + 1);
      haptics.error();
      return;
    }
    if (!canSubmit || !userId) return;
    const flowGuard = useOnboardingBootstrapStore
      .getState()
      .ensureOwnerGuard(userId);
    if (!flowGuard || !panAttemptIsCurrent(flowGuard, userId)) return;

    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_VERIFY, {
      is_confirm: mode === 'confirm',
    });

    setPanDetailsDraft({
      pan: pan.toUpperCase(),
      fullName: fullName.trim(),
      dob: dobIso,
      gender: panDraft?.gender ?? '',
    });

    setSubmitting(true);
    let stage: 'update_identity' | 'verify_pan' | 'refresh_profile' =
      'update_identity';
    try {
      const identity = buildPanProfilePayload(fullName, dobIso, pan);
      if (!isIdentityAlreadySaved(profile, identity)) {
        const identityResponse = await updateUser.mutateAsync({
          id: userId,
          data: identity,
        });
        if (!panAttemptIsCurrent(flowGuard, userId)) return;
        if (!identityResponse) {
          const reconciledIdentity = await reconcileNullableFullUserResponse(
            identityResponse,
            () => reconcileUserProfile(queryClient, userId, flowGuard),
          );
          if (!panAttemptIsCurrent(flowGuard, userId)) return;
          if (!isIdentityAlreadySaved(reconciledIdentity, identity)) {
            throw new Error('Updated PAN identity could not be confirmed');
          }
        }
      }

      stage = 'verify_pan';
      const verification = await verifyPan.mutateAsync({
        panNumber: pan.toUpperCase(),
      });
      if (!panAttemptIsCurrent(flowGuard, userId)) return;
      if (!verification.success) {
        throw new Error(
          verification.error?.trim() || 'PAN verification was unsuccessful',
        );
      }

      stage = 'refresh_profile';
      const refreshed = await reconcileUserProfile(
        queryClient,
        userId,
        flowGuard,
      );
      if (!panAttemptIsCurrent(flowGuard, userId)) return;
      if (!refreshed.isPanVerified) {
        throw new Error('PAN verification did not complete');
      }

      hydrateFromProfile(refreshed, { verified: true });
      haptics.success();
      setStep('verified');
    } catch (error) {
      if (!panAttemptIsCurrent(flowGuard, userId)) return;
      const apiByStage = {
        update_identity: 'users/:id',
        verify_pan: 'users/pan/verify',
        refresh_profile: 'users/:id',
      } as const;
      logApiError(error, {
        api: apiByStage[stage],
        flow: FLOW,
        screen: 'pan_details',
        action: stage,
        safePayload: {
          has_pan: true,
          has_name: true,
          has_dob: true,
        },
      });

      const retryAfter = getRetryAfterSeconds(error);
      if (retryAfter && retryAfter > 0) {
        setCooldownSeconds(retryAfter);
        haptics.error();
        return;
      }

      const mapped = getPanVerificationError(error);
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_VERIFY_FAILED, {
        kind: mapped.kind,
        field: mapped.field ?? 'none',
        stage,
      });

      // The offending input is marked and shaken whatever else happens, so the
      // callout above the button and the field it names always agree.
      if (mapped.field === 'pan') {
        setServerPanError(mapped.fieldMessage ?? mapped.title);
        setPanShakeSignal((signal) => signal + 1);
      } else if (mapped.field === 'name') {
        setServerNameError(mapped.fieldMessage ?? mapped.title);
        setNameShakeSignal((signal) => signal + 1);
      } else if (mapped.field === 'dob') {
        setServerDobError(mapped.fieldMessage ?? mapped.title);
        setDobShakeSignal((signal) => signal + 1);
      }

      if (mapped.kind === 'already_verified') {
        // The account is already verified server-side — the block was stale
        // state, not a bad PAN. Re-read the profile and move on if it confirms.
        const refreshed = await reconcileUserProfile(
          queryClient,
          userId,
          flowGuard,
        );
        if (!panAttemptIsCurrent(flowGuard, userId)) return;
        if (refreshed?.isPanVerified) {
          hydrateFromProfile(refreshed, { verified: true });
          haptics.success();
          setStep('verified');
          return;
        }
      }

      // Set before the popups, and for the popup cases too: a popup is
      // dismissed by its own button, and without the callout behind it the
      // screen would go back to looking like nothing had failed.
      setSubmitError({ title: mapped.title, message: mapped.message });

      if (mapped.kind === 'duplicate') {
        setLinkedPhone(mapped.linkedPhone ?? null);
        setPanInUseVisible(true);
      } else if (mapped.kind === 'pan_not_found') {
        setPanNotFoundVisible(true);
      }
      haptics.error();
    } finally {
      if (panAttemptIsCurrent(flowGuard, userId)) setSubmitting(false);
    }
  }, [
    canSubmit,
    cooldownSeconds,
    dobIso,
    fullName,
    hydrateFromProfile,
    mode,
    pan,
    panDraft?.gender,
    panAttemptIsCurrent,
    profile,
    queryClient,
    setPanDetailsDraft,
    updateUser,
    userId,
    verifyPan,
  ]);

  const guardedContinue = useSubmitGuard(runContinue);
  const handleContinue = useCallback(async () => {
    try {
      await guardedContinue();
    } catch (error) {
      logApiError(error, {
        api: 'users/pan/verify',
        flow: FLOW,
        screen: 'pan_details',
        action: 'submit_unexpected',
        safePayload: { unexpected: true },
      });
      setSubmitError({
        title: "We couldn't verify your PAN",
        message: 'Something went wrong on our side. Please try again.',
      });
      haptics.error();
      setSubmitting(false);
    }
  }, [guardedContinue]);

  const runRetryLoad = useCallback(async () => {
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_RETRY, {
      is_gate_retry: Boolean(gate.error),
    });
    if (!userId) {
      router.replace(href(AppRoute.SignupVerifyMobile));
      return;
    }
    setRetrying(true);
    setLoadError(undefined);
    initialRunStarted.current = false;
    try {
      if (gate.error) await gate.retry();
      else await profileQuery.refetch({ throwOnError: true });
      setStep('fetching');
    } catch (error) {
      logApiError(error, {
        api: gate.error ? 'onboarding_gate' : 'users/:id',
        flow: FLOW,
        screen: 'pan_fetching',
        action: 'retry',
        safePayload: { is_gate_retry: Boolean(gate.error) },
      });
      setLoadError(
        errorCopy(error, {
          api: gate.error ? 'onboarding_gate' : 'users/:id',
          fallback: "We couldn't load your PAN details. Please try again.",
        }),
      );
      setStep('error');
    } finally {
      setRetrying(false);
    }
  }, [gate, profileQuery, userId]);

  const guardedRetryLoad = useSubmitGuard(runRetryLoad);
  const retryLoad = useCallback(async () => {
    try {
      await guardedRetryLoad();
    } catch (error) {
      logApiError(error, {
        api: 'users/:id',
        flow: FLOW,
        screen: 'pan_fetching',
        action: 'retry_unexpected',
        safePayload: { unexpected: true },
      });
      setLoadError("We couldn't load your PAN details. Please try again.");
      setStep('error');
      setRetrying(false);
    }
  }, [guardedRetryLoad]);

  return {
    step,
    variant: mode,
    pan,
    fullName,
    defaultDob: dobIso ?? undefined,
    panError: panValidationError,
    nameError: nameValidationError,
    dobError: dobValidationError,
    panShakeSignal,
    nameShakeSignal,
    dobShakeSignal,
    submitError:
      cooldownSeconds > 0
        ? {
            title: 'Too many attempts',
            message: `PAN verification is capped per account. Please try again in ${cooldownSeconds}s.`,
          }
        : submitError,
    loadError,
    retrying,
    verifiedRoute,
    canSubmit,
    submitting,
    panInUseVisible,
    panNotFoundVisible,
    linkedPhone,
    // `useCallback`ed, not inline: a fresh arrow each render defeats the
    // field's memo, so one PAN keystroke would re-render the name field and the
    // date picker beside it.
    setPanValue: changePan,
    setNameValue: changeName,
    onPanBlur: markPanTouched,
    onDobChange: (date: Date | null, formattedValue: string) => {
      setServerDobError(undefined);
      setSubmitError(undefined);
      const complete = /^\d{2}-\d{2}-\d{4}$/.test(formattedValue);
      const typedIso = complete ? displayDateToIso(formattedValue) : null;
      setDobTouched(Boolean(date) || complete);
      setTypedDobError(
        date || !complete
          ? undefined
          : typedIso
            ? getInvestmentAgeError(typedIso)
            : 'Enter a valid date of birth',
      );
      setDobIso(date ? toIsoDate(date) : null);
    },
    handleContinue,
    retryLoad,
    dismissPanInUse: () => setPanInUseVisible(false),
    dismissPanNotFound: () => setPanNotFoundVisible(false),
  };
}
