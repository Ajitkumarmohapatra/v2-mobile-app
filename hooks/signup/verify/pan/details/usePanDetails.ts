import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import {
  reconcileUserProfile,
  USERS_QUERY_KEYS,
  useUpdateUserMutation,
  useVerifyPanMutation,
} from '@/api/queries/user/useUsersQueries';
import type { User } from '@/api/types/user.types';
import type { PanDetailsHeadingVariant } from '@/components/app/signup/pan/pan-details-heading';
import type { PanFetchPhase } from '@/components/app/signup/verify/pan/details/fetching-screen';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { useSubmitGuard } from '@/hooks/shared';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { errorCopy, getRetryAfterSeconds } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { shouldShowPanVerificationDowntime } from '@/lib/kyc';
import { parseSipSetupJourneyParam } from '@/lib/navigation/flow-step-policy';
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
  sleep,
  toIsoDate,
  validatePan,
} from '@/lib/utils';
import {
  normalizeInvestmentOrderIdParam,
  sipSetupRoute,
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
  buildIdentityRepairPayload,
  buildPanProfilePayload,
  formatProfileName,
  getPanVerificationError,
  isIdentityAlreadySaved,
  type PanVerificationError,
} from './pan-details.helpers';
import {
  isVerifiedPanProfile,
  runPanProfileRefresh,
} from './pan-profile-refresh';

const FLOW = 'signup_pan';

export type PanStep = 'fetching' | 'form' | 'verified' | 'error' | 'downtime';

/**
 * What the form is being asked to do.
 *
 * `verify` is the normal job: take a PAN, a name and a date of birth, save them
 * and run the third-party check.
 *
 * `complete-name` is the anomaly. `panVerified && !hasFirstName` is an account
 * whose PAN passed but whose name never landed — one that verified before the
 * standalone name step was removed, or one whose name write failed. The PAN is
 * already good, so re-running a per-account-capped third-party check against it
 * would spend a request to be told what we already know. The screen collects
 * only the missing identity, persists it, and hands back to the gate.
 */
export type PanFormMode = 'verify' | 'complete-name';

function isRemotePanDowntimeEnabled(): boolean {
  return ConfigService.getBool(
    CONFIG_KEYS.wealthPanVerificationDowntime,
    false,
  );
}

/** Headline + body of a named failure, rendered as a callout above the CTA. */
export interface PanErrorCallout {
  title: string;
  message: string;
}

/**
 * The callout for a failure no input owns.
 *
 * A field failure is stated once, under the field it belongs to; repeating it
 * above the button would have the user read the same sentence twice and leave
 * them hunting for which of the three inputs it meant. So only a screen-level
 * failure gets a callout — and a silent outcome (our own lookup coming back
 * empty) gets nothing at all.
 */
function panCallout(error: PanVerificationError): PanErrorCallout | undefined {
  if (error.field || !error.message || !error.title) return undefined;
  return { title: error.title, message: error.message };
}

/** A failure with something to say to the user; see `PanVerificationError`. */
type ShownPanError = PanVerificationError & { message: string };

function isShown(
  error: PanVerificationError | undefined,
): error is ShownPanError {
  return Boolean(error?.message);
}

function isValidBirthDate(iso: string): boolean {
  const birth = parseIsoDate(iso);
  return Boolean(birth && birth.getTime() <= Date.now());
}

/**
 * The same fact the onboarding gate routes on.
 *
 * `formatProfileName` joins first, middle and last, so it reports a name for a
 * row that has only a surname — while the gate asks specifically for
 * `firstName` (`normalizeOnboardingProfile`). Where the two disagree the screen
 * settles a user the gate then sends straight back, so every decision about
 * whether the *identity* is complete has to use this one.
 */
function hasProfileFirstName(profile: User | null | undefined): boolean {
  return Boolean(profile?.firstName?.trim());
}

export interface UsePanDetails {
  step: PanStep;
  /** Which automatic call the `fetching` step is waiting on. */
  fetchPhase: PanFetchPhase;
  variant: PanDetailsHeadingVariant;
  /** Verifying a PAN, or filling in a name behind one already verified. */
  formMode: PanFormMode;
  /** False in `complete-name`: the PAN is verified and must not be re-typed. */
  panEditable: boolean;
  /**
   * Whether to render the PAN field at all. False only while repairing a name
   * behind a PAN this device cannot read back — a locked, empty box there is a
   * control the user can neither fill nor act on.
   */
  panVisible: boolean;
  ctaLabel: string;
  pan: string;
  fullName: string;
  defaultDob: string | undefined;
  panError: string | undefined;
  nameError: string | undefined;
  dobError: string | undefined;
  panShakeSignal: number;
  nameShakeSignal: number;
  dobShakeSignal: number;
  /**
   * Callout above the CTA, for failures no single input owns. Undefined when a
   * field is carrying the message instead, and for the rate-limit cooldown it
   * is replaced by its own countdown line.
   */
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
  retryDowntime: () => Promise<void>;
  dismissPanInUse: () => void;
  dismissPanNotFound: () => void;
}

/**
 * PAN identity flow. Entry waits for backend-owned identity enrichment by
 * re-reading the profile; manual submission persists identity and then uses
 * `/users/pan/verify`. Consecutive calls share one loading state and the screen
 * stays presentational.
 */
export function usePanDetails(): UsePanDetails {
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    investmentOrderId?: string | string[];
    setupJourney?: string | string[];
  }>();
  const storedUser = useUserStore((state) => state.user);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = storedUser?.id;
  const setUser = useUserStore((state) => state.setUser);
  const panDraft = useSignupDraftStore((state) => state.panDetails);
  const setPanDetailsDraft = useSignupDraftStore(
    (state) => state.setPanDetailsDraft,
  );

  const profile = storedUser ?? undefined;
  const updateUser = useUpdateUserMutation();
  const verifyPan = useVerifyPanMutation(userId);
  const gate = useOnboardingGate();
  // Route first, then the gate's server-resolved order. Never a persisted draft:
  // a draft outlives the order it was written for, so it can name a SIP this
  // flow has nothing to do with.
  const investmentOrderId =
    normalizeInvestmentOrderIdParam(params.investmentOrderId) ||
    gate.investmentOrderId?.trim() ||
    '';
  /**
   * Reaching this screen at all means a first investment.
   *
   * `resolveOnboardingStep` only routes here for an account that is not yet
   * complete, and completing is exactly what closes the first run — so a route
   * that arrived without the marker is a route that lost it, not a repeat
   * investment. Defaulting to `first-investment` keeps the seven-step bar intact
   * on the screens this one hands off to.
   */
  const setupJourney =
    parseSipSetupJourneyParam(params.setupJourney) ?? 'first-investment';
  const profileRefreshRun = useRef(0);
  const navigated = useRef(false);

  const [step, setStep] = useState<PanStep>('fetching');
  // Automatic entry now waits only on fresh user-profile reads.
  const fetchPhase: PanFetchPhase = 'lookup';
  // Set by `openForm` from what the automatic run came back with. Drives the
  // heading and the subtitle.
  const [mode, setMode] = useState<PanDetailsHeadingVariant>('manual');
  // What the form is for: verifying a PAN, or repairing a name behind one that
  // is already verified. See {@link PanFormMode}.
  const [formMode, setFormMode] = useState<PanFormMode>('verify');
  const [pan, setPan] = useState(panDraft?.pan?.trim().toUpperCase() ?? '');
  const [fullName, setFullName] = useState(panDraft?.fullName || '');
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

  const showDowntime = useCallback(() => {
    setLoadError(undefined);
    setSubmitError(undefined);
    setStep('downtime');
  }, []);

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
      ? sipSetupRoute(String(gate.route), investmentOrderId, setupJourney)
      : verifyEmailRoute({
          redirect: sipSetupRoute(
            AppRoute.WealthBankAccountAdd,
            investmentOrderId,
            setupJourney,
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
    if (!userHydrated || userId || navigated.current) return;
    navigated.current = true;
    router.replace(href(AppRoute.SignupVerifyMobile));
  }, [userHydrated, userId]);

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

  /**
   * Hand the screen to the user.
   *
   * `autoError` is what the automatic run came back with, when it came back
   * with something nameable. It is applied here rather than by each caller so
   * the callout above the button and the field it names can never disagree.
   */
  const openForm = useCallback(
    (
      profile?: User | null,
      autoError?: PanVerificationError,
      nextFormMode: PanFormMode = 'verify',
    ) => {
      if (profile) hydrateFromProfile(profile);
      setFormMode(nextFormMode);
      // Everything already on file → the user is confirming, not entering.
      const prefilled = Boolean(
        profile &&
        validatePan(profile.panNumber ?? '') &&
        formatProfileName(profile) &&
        profile.dateOfBirth,
      );

      setServerPanError(undefined);
      setServerNameError(undefined);
      setServerDobError(undefined);
      setSubmitError(undefined);

      // A silent outcome is the automatic lookup coming back with nothing — no
      // PAN registered against the mobile, or too little on file to look one up
      // with. The user has not typed anything yet and the form below is the
      // next step either way, so it is not an error to them and nothing is
      // shown. It is already logged where the call is made.
      const shown = isShown(autoError) ? autoError : undefined;

      // A named failure over a full prefill is not a confirmation — the user is
      // correcting the thing that failed. With nothing prefilled there is
      // nothing to correct either, so they are simply entering it by hand.
      // A name repair is none of those: the PAN is settled and the heading says
      // so, rather than asking the user to "enter" something they cannot change.
      setMode(
        nextFormMode === 'complete-name'
          ? 'complete'
          : shown && prefilled
            ? 'recheck'
            : prefilled
              ? 'confirm'
              : 'manual',
      );

      if (shown) {
        if (shown.field === 'pan') setServerPanError(shown.message);
        else if (shown.field === 'name') setServerNameError(shown.message);
        else if (shown.field === 'dob') setServerDobError(shown.message);
        setSubmitError(panCallout(shown));

        if (shown.kind === 'duplicate') {
          setLinkedPhone(shown.linkedPhone ?? null);
          setPanInUseVisible(true);
        } else if (shown.kind === 'pan_not_found') {
          setPanNotFoundVisible(true);
        }
      }

      setLoadError(undefined);
      setStep('form');
    },
    [hydrateFromProfile],
  );

  /**
   * Give the backend-owned Decentro pull time to finish, without starting any
   * populate or verification mutation from the app. Each GET settles before
   * the one-second delay and next GET begin.
   */
  const runProfileRefresh = useCallback(
    async (fallbackProfile: User, runIsCurrent: () => boolean) => {
      const expectedUserId = fallbackProfile.id;
      const flowGuard = useOnboardingBootstrapStore
        .getState()
        .ensureOwnerGuard(expectedUserId);
      if (!flowGuard) {
        if (
          runIsCurrent() &&
          useUserStore.getState().user?.id === expectedUserId
        ) {
          openForm(fallbackProfile);
        }
        return;
      }
      const requestIsCurrent = () =>
        runIsCurrent() && panAttemptIsCurrent(flowGuard, expectedUserId);
      if (!requestIsCurrent()) {
        return;
      }

      let requestAttempt = 0;
      const result = await runPanProfileRefresh<User>({
        fetchProfile: async () => {
          requestAttempt += 1;
          try {
            return await reconcileUserProfile(
              queryClient,
              expectedUserId,
              flowGuard,
            );
          } catch (error) {
            if (requestIsCurrent()) {
              logApiError(error, {
                api: 'users/:id',
                flow: FLOW,
                screen: 'pan_fetching',
                action: 'refresh_profile_attempt',
                safePayload: {
                  user_id_present: true,
                  attempt: requestAttempt,
                },
              });
            }
            throw error;
          }
        },
        isVerified: (candidate) => isVerifiedPanProfile(candidate, validatePan),
        isCurrent: requestIsCurrent,
        delay: sleep,
      });

      if (result.status === 'cancelled') return;

      const latestProfile =
        result.status === 'unavailable' ? fallbackProfile : result.profile;
      if (result.status === 'verified') {
        if (!hasProfileFirstName(latestProfile)) {
          logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_AUTO_FETCH, {
            outcome: 'name_missing_after_verification',
            error_kind: 'none',
            attempt_count: result.attempts,
          });
          openForm(latestProfile, undefined, 'complete-name');
          return;
        }

        logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_AUTO_FETCH, {
          outcome: 'verified_by_profile_refresh',
          error_kind: 'none',
          attempt_count: result.attempts,
        });
        hydrateFromProfile(latestProfile, { verified: true });
        haptics.success();
        setStep('verified');
        return;
      }

      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_PAN_AUTO_FETCH, {
        outcome:
          result.status === 'unavailable'
            ? 'manual_after_profile_refresh_failed'
            : 'manual_after_profile_refresh',
        error_kind: result.status === 'unavailable' ? 'generic' : 'none',
        attempt_count: result.attempts,
      });
      openForm(latestProfile);
    },
    [hydrateFromProfile, openForm, panAttemptIsCurrent, queryClient],
  );

  useEffect(() => {
    if (step !== 'fetching' || !userHydrated || gate.loading) {
      return;
    }
    if (gate.error) {
      setLoadError(gate.error);
      setStep('error');
      return;
    }
    const currentProfile = useUserStore.getState().user;
    if (!userId || !currentProfile || currentProfile.id !== userId) {
      setLoadError(
        'Your session details are unavailable. Please sign in again.',
      );
      setStep('error');
      return;
    }

    const runId = profileRefreshRun.current + 1;
    profileRefreshRun.current = runId;
    void runProfileRefresh(
      currentProfile,
      () => profileRefreshRun.current === runId,
    );

    return () => {
      if (profileRefreshRun.current === runId) {
        profileRefreshRun.current += 1;
      }
      void queryClient.cancelQueries({
        queryKey: USERS_QUERY_KEYS.detail(userId),
        exact: true,
      });
    };
  }, [
    gate.error,
    gate.loading,
    queryClient,
    runProfileRefresh,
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

  /**
   * The repair does not collect a PAN, so it must not require one.
   *
   * The persisted user row stores `panNumber: null` by design, so on a cold
   * start this screen can be repairing the name behind a verified PAN it cannot
   * display. Requiring `validatePan(pan)` there left the CTA permanently
   * disabled under a field the user is not allowed to type in — and with no
   * Back on this screen, that is a dead end rather than a hurdle.
   */
  const panRequired = formMode === 'verify';
  const canSubmit =
    userHydrated &&
    !gate.loading &&
    !gate.error &&
    (!panRequired || validatePan(pan)) &&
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
    const localPanError =
      panRequired && !validatePan(pan)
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
      form_mode: formMode,
    });

    setPanDetailsDraft({
      pan: pan.toUpperCase(),
      fullName: fullName.trim(),
      dob: dobIso,
      gender: panDraft?.gender ?? '',
    });

    /**
     * The PAN is already verified; only the identity behind it is missing.
     *
     * No `/users/pan/verify` call, and deliberately no downtime check either —
     * neither has anything to do with saving a name, and the verification
     * provider being down must not block a repair that never touches it.
     */
    if (formMode === 'complete-name') {
      setSubmitting(true);
      try {
        const identity = buildIdentityRepairPayload(fullName, dobIso);
        const response = await updateUser.mutateAsync({
          id: userId,
          data: identity,
        });
        if (!panAttemptIsCurrent(flowGuard, userId)) return;
        const refreshed = await reconcileNullableFullUserResponse(
          response,
          () => reconcileUserProfile(queryClient, userId, flowGuard),
        );
        if (!panAttemptIsCurrent(flowGuard, userId)) return;
        if (!formatProfileName(refreshed)) {
          throw new Error('Updated name could not be confirmed');
        }
        hydrateFromProfile(refreshed, { verified: true });
        haptics.success();
        setStep('verified');
      } catch (error) {
        if (!panAttemptIsCurrent(flowGuard, userId)) return;
        logApiError(error, {
          api: 'users/:id',
          flow: FLOW,
          screen: 'pan_details',
          action: 'complete_name',
          safePayload: { has_name: true, has_dob: Boolean(dobIso) },
        });
        setSubmitError({
          title: "We couldn't save your details",
          message: errorCopy(error, {
            api: 'users/:id',
            fallback: 'Something went wrong on our side. Please try again.',
          }),
        });
        haptics.error();
      } finally {
        if (panAttemptIsCurrent(flowGuard, userId)) setSubmitting(false);
      }
      return;
    }

    if (
      shouldShowPanVerificationDowntime({
        remoteEnabled: isRemotePanDowntimeEnabled(),
      })
    ) {
      showDowntime();
      return;
    }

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

      if (
        stage === 'verify_pan' &&
        shouldShowPanVerificationDowntime({
          remoteEnabled: isRemotePanDowntimeEnabled(),
          error,
        })
      ) {
        showDowntime();
        return;
      }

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

      // A named failure lands on the input it belongs to and nowhere else: the
      // field is marked, shaken and carries the whole message, so a PAN problem
      // never appears under the name and the user is not told twice.
      if (mapped.field === 'pan') {
        setServerPanError(mapped.message ?? undefined);
        setPanShakeSignal((signal) => signal + 1);
      } else if (mapped.field === 'name') {
        setServerNameError(mapped.message ?? undefined);
        setNameShakeSignal((signal) => signal + 1);
      } else if (mapped.field === 'dob') {
        setServerDobError(mapped.message ?? undefined);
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

      // Undefined for anything a field already states — the marked input is
      // what the user is left with once a popup is dismissed, so the screen
      // never goes back to looking like nothing had failed.
      setSubmitError(panCallout(mapped));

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
    formMode,
    panRequired,
    fullName,
    hydrateFromProfile,
    mode,
    pan,
    panDraft?.gender,
    panAttemptIsCurrent,
    profile,
    queryClient,
    setPanDetailsDraft,
    showDowntime,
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

  const runRetryDowntime = useCallback(async () => {
    setRetrying(true);
    try {
      if (isRemotePanDowntimeEnabled()) return;
      setStep('form');
      await guardedContinue();
    } finally {
      setRetrying(false);
    }
  }, [guardedContinue]);

  const guardedRetryDowntime = useSubmitGuard(runRetryDowntime);
  const retryDowntime = useCallback(async () => {
    try {
      await guardedRetryDowntime();
    } catch (error) {
      logApiError(error, {
        api: 'users/pan/verify',
        flow: FLOW,
        screen: 'pan_downtime',
        action: 'retry_unexpected',
        safePayload: { unexpected: true },
      });
      showDowntime();
      setRetrying(false);
    }
  }, [guardedRetryDowntime, showDowntime]);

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
    setSubmitError(undefined);
    try {
      if (gate.error) await gate.retry();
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
  }, [gate, userId]);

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
    fetchPhase,
    variant: mode,
    formMode,
    panEditable: formMode === 'verify',
    panVisible: formMode === 'verify' || validatePan(pan),
    ctaLabel: formMode === 'complete-name' ? 'Continue' : 'Verify PAN',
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
            message: `PAN checks are capped per account. Please try again in ${cooldownSeconds}s.`,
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
    retryDowntime,
    dismissPanInUse: () => setPanInUseVisible(false),
    dismissPanNotFound: () => setPanNotFoundVisible(false),
  };
}
