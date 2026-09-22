import { useGetUserQuery } from '@/api/queries/user/useUsersQueries';
import {
  additionalDetailsEvaluationQueryOptions,
  kycEvaluationQueryOptions,
  useTriggerWealthPreVerificationMutation,
} from '@/api/queries/wealth/useWealthQueries';
import type {
  AdditionalDetailsEvaluationResponse,
  WealthPreVerificationResponse,
} from '@/api/types/wealth';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { errorCopy } from '@/lib/errors';
import { isQueryUnavailable } from '@/lib/http';
import {
  getDobMismatchMessage,
  getNameMismatchMessage,
  getPanFieldErrorMessage,
  isDobMismatch,
  isNameMismatch,
  isPanAlreadyInUse,
  shouldShowPanVerificationDowntime,
} from '@/lib/kyc';
import { logApiError } from '@/lib/observability';
import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsStage,
} from '@/lib/wealth/additional-details-flow';
import { useUserStore } from '@/store/user';
import {
  isPreVerificationFresh,
  useWealthPreVerificationStore,
} from '@/store/wealth';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_readiness';
const PRE_VERIFICATION_API = 'wealth/pre-verification';

const GENERIC_FAILURE_COPY =
  "We couldn't finish setting up your investment account. Please retry.";
const PAN_IN_USE_COPY =
  'This PAN is already linked to another BlinkMoney account. Contact support to continue.';
const GATE_FAILURE_COPY =
  "We couldn't check what's left to complete for this SIP. Please retry.";

function isRemotePanDowntimeEnabled(): boolean {
  return ConfigService.getBool(
    CONFIG_KEYS.wealthPanVerificationDowntime,
    false,
  );
}

/**
 * `checking` — nothing decided yet; render a skeleton, never a screen.
 * `ready`    — readiness ran (or was already fresh) and came back verified.
 * `blocked`  — a prerequisite is missing; the caller routes by `blockedReason`.
 * `downtime` — PAN verification is unavailable; preserve state and retry here.
 * `error`    — readiness could not be established. Retry, never navigate on.
 */
export type WealthReadinessStatus =
  'checking' | 'ready' | 'blocked' | 'downtime' | 'error';

export type WealthReadinessBlockedReason = 'session' | 'pan';

/** What the gate can decide before any network work of its own. */
type ReadinessPrecheck =
  'waiting' | 'blocked_session' | 'blocked_pan' | 'profile_unavailable' | 'go';

function resolveReadinessPrecheck(input: {
  enabled: boolean;
  userHydrated: boolean;
  storeHydrated: boolean;
  userId: string | undefined;
  panVerified: boolean | undefined;
  profileLoaded: boolean;
  profileSettling: boolean;
  profileFailed: boolean;
}): ReadinessPrecheck {
  if (!input.enabled || !input.userHydrated || !input.storeHydrated) {
    return 'waiting';
  }
  if (!input.userId) return 'blocked_session';
  // Read the user fresh: `isPanVerified` flips server-side during the PAN
  // step, and a persisted copy from before it would block a verified user.
  if (!input.profileLoaded && input.profileSettling) return 'waiting';
  if (input.profileFailed) return 'profile_unavailable';
  if (!input.profileLoaded) return 'waiting';
  return input.panVerified ? 'go' : 'blocked_pan';
}

/** The screen that comes after readiness, resolved from the two gates. */
export type WealthReadinessNext =
  'address' | 'personal' | 'compliance' | 'kyc' | 'consent';

export interface UseWealthReadinessGateOptions {
  /** Hold the run until the caller is genuinely on screen and settled. */
  enabled?: boolean;
  /**
   * Also read both gates afterwards and report {@link UseWealthReadinessGate.next}.
   *
   * Only the readiness screen needs it — it is the one that routes. The consent
   * guard deliberately does not: it must confirm readiness without acquiring an
   * opinion about which screen the user should be on, or a slow gate read would
   * hold up an OTP the user is already waiting for.
   */
  resolveNext?: boolean;
}

export interface UseWealthReadinessGate {
  status: WealthReadinessStatus;
  blockedReason: WealthReadinessBlockedReason | null;
  /** Set only for `resolveNext` callers, once `status` is `ready`. */
  next: WealthReadinessNext | null;
  /** Headline for the failure card. Undefined unless `status` is `error`. */
  title: string | undefined;
  message: string | undefined;
  /** A retry is in flight; keep the action in its loading state. */
  retrying: boolean;
  retry: () => void;
}

/**
 * Turn a rejected pre-verification into the one line worth showing.
 *
 * `panVerified: false` is the exact response for which core-server does not
 * emit `USER_PAN_VERIFIED`, so no FP investor profile or investment account is
 * provisioned by it. Which field failed is the only actionable part, so it is
 * read off the response rather than flattened into one generic message.
 */
function describeRejection(result: WealthPreVerificationResponse): string {
  if (isPanAlreadyInUse(result)) return PAN_IN_USE_COPY;
  const panError = getPanFieldErrorMessage(result);
  if (panError) return panError;
  if (isNameMismatch(result)) return getNameMismatchMessage(result);
  if (isDobMismatch(result)) return getDobMismatchMessage(result);
  return result.error?.trim() || GENERIC_FAILURE_COPY;
}

function resolveNextScreen(
  evaluation: AdditionalDetailsEvaluationResponse,
  kycNeeded: boolean,
): WealthReadinessNext {
  // The details gate is re-read *after* readiness, not trusted from before it:
  // the same run that provisions the FP account also syncs the investor
  // profile, and core-server can widen `missingFields` as a result.
  const stage = resolveAdditionalDetailsStage(
    classifyAdditionalDetailFields(evaluation.missingFields ?? []),
  );
  // `stage === 'kyc'` means there is nothing left this app can collect. Routing
  // back to a details screen on an `incomplete` with no collectable field would
  // bounce the user straight here again — an infinite round trip — so the KYC
  // gate decides instead. `blocked` has no screen of its own; compliance is
  // where the unsupported-field support path renders.
  if (!evaluation.complete && stage !== 'kyc') {
    return stage === 'address' || stage === 'personal' ? stage : 'compliance';
  }
  return kycNeeded ? 'kyc' : 'consent';
}

/**
 * Investor-readiness gate — V2's single owner of `POST /wealth/pre-verification`.
 *
 * That call is the frontend's only way back into core-server's FP onboarding
 * chain: it is the sole emitter of `USER_PAN_VERIFIED`, which is what
 * `handleStartOnboarding` listens on to create the FP investor profile and,
 * critically, the **investment account**. Core-server swallows a failed
 * investment-account create (`ensureInvestmentAccountSafe`) and never retries
 * it inside that run, so the account only ever appears on a *later* run — one
 * made once the user's profile, bank and email are all on file. Without a
 * trigger at that point the account is simply never created, and the order is
 * placed and then failed at `loadOrderPlacementContext`.
 *
 * The run is idempotent server-side, so repeating it is safe; a recent verified
 * run is reused via {@link isPreVerificationFresh} so the consent guard costs
 * nothing on the happy path.
 */
export function useWealthReadinessGate(
  options?: UseWealthReadinessGateOptions,
): UseWealthReadinessGate {
  const enabled = options?.enabled ?? true;
  const withNext = options?.resolveNext ?? false;

  const storedUser = useUserStore((state) => state.user);
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = storedUser?.id;
  const setUser = useUserStore((state) => state.setUser);

  const storeHydrated = useWealthPreVerificationStore((s) => s._hasHydrated);
  const setResult = useWealthPreVerificationStore(
    (s) => s.setPreVerificationResult,
  );

  const profile = useGetUserQuery(enabled ? userId : undefined);
  const { refetch: refetchProfile } = profile;
  const preVerification = useTriggerWealthPreVerificationMutation();
  const { mutateAsync: runPreVerification } = preVerification;
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<WealthReadinessStatus>('checking');
  const [blockedReason, setBlockedReason] =
    useState<WealthReadinessBlockedReason | null>(null);
  const [next, setNext] = useState<WealthReadinessNext | null>(null);
  const [title, setTitle] = useState<string>();
  const [message, setMessage] = useState<string>();
  // Structural sharing keeps query object identity stable across a refetch of
  // unchanged truth, so a retry needs its own signal to re-run the effect.
  const [attempt, setAttempt] = useState(0);
  const profileUnavailable = isQueryUnavailable(profile);

  // Latched before the first await so a re-render mid-run cannot start a
  // second `POST /wealth/pre-verification` for the same user.
  const started = useRef(false);
  // A retry after the KYC gate fails must resume at that failed read. Without
  // this checkpoint it re-issued the already successful details evaluation.
  const evaluationCheckpointRef =
    useRef<AdditionalDetailsEvaluationResponse | null>(null);

  const fail = useCallback((failureTitle: string, detail: string) => {
    setTitle(failureTitle);
    setMessage(detail);
    setStatus('error');
  }, []);

  const showDowntime = useCallback(() => {
    setTitle(undefined);
    setMessage(undefined);
    setStatus('downtime');
  }, []);

  const precheck = resolveReadinessPrecheck({
    enabled,
    userHydrated,
    storeHydrated,
    userId,
    panVerified: profile.data?.isPanVerified,
    profileLoaded: profile.data !== undefined,
    profileSettling: profile.isLoading || profile.isFetching,
    profileFailed: profile.isError && profile.data === undefined,
  });

  // Decisions that need no work of their own land during render, so the frame
  // that makes them already shows them. Each is guarded against re-applying
  // what is already on screen.
  if (precheck === 'blocked_session' || precheck === 'blocked_pan') {
    const reason = precheck === 'blocked_session' ? 'session' : 'pan';
    if (status !== 'blocked' || blockedReason !== reason) {
      setBlockedReason(reason);
      setStatus('blocked');
    }
  }
  const [failedProfileError, setFailedProfileError] = useState<unknown>();
  if (
    precheck === 'profile_unavailable' &&
    failedProfileError !== profile.error
  ) {
    setFailedProfileError(profile.error);
    fail(
      "Couldn't verify your details",
      errorCopy(profile.error, {
        api: 'users/:id',
        fallback: GENERIC_FAILURE_COPY,
      }),
    );
  }

  useEffect(() => {
    if (precheck !== 'profile_unavailable') return;
    logApiError(profile.error, {
      api: 'users/:id',
      flow: FLOW,
      screen: 'sip_readiness',
      action: 'load_profile',
      safePayload: { user_id_present: true },
    });
  }, [precheck, profile.error]);

  useEffect(() => {
    if (precheck !== 'go' || started.current) return;
    started.current = true;

    void (async () => {
      // Which half of the work a throw came from. A gate that will not answer
      // is a different failure from a rejected identity and must not be
      // reported as one.
      let readinessEstablished = false;
      try {
        const cached = useWealthPreVerificationStore.getState();
        if (isPreVerificationFresh(cached)) {
          readinessEstablished = true;
        } else {
          // A genuinely new readiness run can change the required fields, so
          // no gate answer from the prior run is valid beyond this point.
          evaluationCheckpointRef.current = null;
          if (isRemotePanDowntimeEnabled()) {
            showDowntime();
            return;
          }
          const result = await runPreVerification(undefined);
          setResult(result);
          if (
            shouldShowPanVerificationDowntime({
              remoteEnabled: isRemotePanDowntimeEnabled(),
              result,
            })
          ) {
            showDowntime();
            return;
          }
          if (result.panVerified !== true) {
            logApiError('wealth_pre_verification_rejected', {
              api: PRE_VERIFICATION_API,
              flow: FLOW,
              screen: 'sip_readiness',
              action: 'run_pre_verification',
              safePayload: {
                pan_status: result.pan?.status ?? null,
                name_status: result.name?.status ?? null,
                dob_status: result.dob?.status ?? null,
                bank_status: result.bank?.status ?? null,
              },
            });
            // Deliberately terminal. Going forward from here places an order
            // against an FP investment account that does not exist, and that
            // order can only end at `ORDER_FAILED`.
            fail("Couldn't verify your details", describeRejection(result));
            return;
          }
          readinessEstablished = true;
        }

        if (!withNext) {
          setStatus('ready');
          return;
        }

        // Each canonical gate is fetched exactly once after readiness. A prior
        // invalidate used to refetch active observers and then fetch the same
        // keys again here, doubling the request count for one decision.
        // Both reads use the hooks' own options, so this gate caches under the
        // same keys and publishes through the same seams. A private `queryFn`
        // here would make the write depend on which caller won the fetch.
        const evaluation: AdditionalDetailsEvaluationResponse =
          evaluationCheckpointRef.current ??
          (await queryClient.fetchQuery(
            additionalDetailsEvaluationQueryOptions(queryClient),
          ));
        evaluationCheckpointRef.current = evaluation;
        const kyc = await queryClient.fetchQuery(
          kycEvaluationQueryOptions(queryClient),
        );

        setNext(resolveNextScreen(evaluation, kyc.kycNeeded));
        setStatus('ready');
      } catch (cause) {
        logApiError(cause, {
          api: readinessEstablished
            ? 'wealth/additional-details/evaluation'
            : PRE_VERIFICATION_API,
          flow: FLOW,
          screen: 'sip_readiness',
          action: readinessEstablished
            ? 'resolve_next_step'
            : 'run_pre_verification',
          safePayload: { resolve_next: withNext },
        });
        if (
          !readinessEstablished &&
          shouldShowPanVerificationDowntime({
            remoteEnabled: isRemotePanDowntimeEnabled(),
            error: cause,
          })
        ) {
          showDowntime();
          return;
        }
        fail(
          readinessEstablished
            ? "Couldn't load the next step"
            : 'Setup check failed',
          errorCopy(cause, {
            api: PRE_VERIFICATION_API,
            fallback: readinessEstablished
              ? GATE_FAILURE_COPY
              : GENERIC_FAILURE_COPY,
          }),
        );
      }
    })();
  }, [
    attempt,
    fail,
    precheck,
    queryClient,
    runPreVerification,
    setResult,
    showDowntime,
    withNext,
  ]);

  // Keep the store in step with the profile this hook just read, so screens
  // downstream see the same `isPanVerified` it decided on.
  useEffect(() => {
    if (profile.data) setUser(profile.data);
  }, [profile.data, setUser]);

  const retry = useCallback(() => {
    setStatus('checking');
    setTitle(undefined);
    setMessage(undefined);
    setNext(null);
    setBlockedReason(null);
    started.current = false;
    setAttempt((value) => value + 1);
    if (profileUnavailable) void refetchProfile();
  }, [profileUnavailable, refetchProfile]);

  return {
    status,
    blockedReason,
    next,
    title,
    message,
    // Derived, not stored: a retry is in flight for exactly as long as the
    // effect has not settled on an outcome again.
    retrying: attempt > 0 && status === 'checking',
    retry,
  };
}
