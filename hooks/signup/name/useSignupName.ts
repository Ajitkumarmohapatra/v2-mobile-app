import {
  reconcileUserProfile,
  useUpdateUserMutation,
} from '@/api/queries/user/useUsersQueries';
import type { User } from '@/api/types/user.types';
import { useSubmitGuard } from '@/hooks/shared';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import {
  commitGuardedSignupDraftName,
  normalizeOnboardingProfile,
  reconcileNullableFullUserResponse,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { hasFirstName, normalizeFullName, splitFullName } from '@/lib/utils';
import {
  useOnboardingBootstrapStore,
  useSignupDraftStore,
} from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'signup_name';

const INVALID_NAME_COPY = 'Enter your name as it appears on your Aadhaar';
const SESSION_EXPIRED_COPY = 'Session expired. Please sign in again.';
const SAVE_FAILED_COPY = "We couldn't save your name. Please try again.";

const isCurrentSignupOwner = (guard: OnboardingOwnerGuard): boolean => {
  const current = useOnboardingBootstrapStore.getState().captureOwnerGuard();
  return Boolean(
    current &&
    current.ownerUserId === guard.ownerUserId &&
    current.ownerGeneration === guard.ownerGeneration &&
    useUserStore.getState().user?.id === guard.ownerUserId,
  );
};

/** Name already on the profile, used to prefill and to skip a done step. */
function profileName(user: User | null): string {
  return [user?.firstName, user?.middleName, user?.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
}

export interface UseSignupName {
  name: string;
  error: string | undefined;
  /** True until both persisted stores have hydrated — render a placeholder. */
  hydrating: boolean;
  canContinue: boolean;
  loading: boolean;
  gateErrorCause: unknown | undefined;
  gateRetrying: boolean;
  retryGate: () => Promise<void>;
  setName: (value: string) => void;
  /** Collapse whitespace on blur without fighting the user mid-type. */
  normalizeOnBlur: () => void;
  submit: () => Promise<void>;
}

/**
 * Aadhaar-name step of signup. Persists the name to the backend
 * (`POST /users/:id`), mirrors the response into the user store, and keeps a
 * local draft for the PAN step that reads it later.
 *
 * Guards: waits for store hydration before deciding anything, redirects out if
 * there is no session, skips itself when the name is already known, and never
 * navigates twice.
 */
export function useSignupName(): UseSignupName {
  const queryClient = useQueryClient();
  const updateUser = useUpdateUserMutation();

  const userHydrated = useUserStore((s) => s._hasHydrated);
  const user = useUserStore((s) => s.user);

  const draftHydrated = useSignupDraftStore((s) => s._hasHydrated);
  const savedName = useSignupDraftStore((s) => s.aadhaarName);
  const setAadhaarName = useSignupDraftStore((s) => s.setAadhaarName);

  // The shared gate answers "which step does this user owe us" from server
  // truth. Nothing is decided until both the stores and the gate have settled.
  const gate = useOnboardingGate();
  const resolveGateRouteWith = gate.resolveRouteWith;

  const hydrating = !userHydrated || !draftHydrated || gate.loading;

  const [name, setNameState] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [touched, setTouched] = useState(false);
  const prefilled = useRef(false);

  // Two concurrent navigations while a TextInput holds focus tear down the
  // focused view mid-transition, which Fabric reports as "addViewAt: child
  // already has a parent". One latch, one navigation.
  const navigated = useRef(false);

  /**
   * Resolve the destination from the shared gate rather than hardcoding the
   * next step: a returning user who already got as far as PAN must not be
   * bounced back through steps they have finished.
   *
   * The user is passed in explicitly so the caller can hand over the profile
   * it just saved, instead of waiting on the gate's query to refetch.
   */
  const goNext = useCallback(
    (freshUser?: User | null) => {
      if (navigated.current) return;
      const currentUser =
        freshUser === undefined ? useUserStore.getState().user : freshUser;
      const route = currentUser
        ? resolveGateRouteWith({
            profile: normalizeOnboardingProfile(currentUser),
          })
        : null;
      if (!route) return;
      navigated.current = true;
      router.replace(route);
    },
    [resolveGateRouteWith],
  );

  // Prefill once hydrated: the profile wins over the local draft, since it is
  // what the backend already has.
  useEffect(() => {
    if (hydrating || prefilled.current) return;
    prefilled.current = true;
    setNameState(profileName(user) || savedName || '');
  }, [hydrating, savedName, user]);

  // No session — this step cannot save anything. Send them back to the start.
  useEffect(() => {
    if (hydrating || user?.id) return;
    if (navigated.current) return;
    navigated.current = true;
    router.replace(href(AppRoute.SignupVerifyMobile));
  }, [hydrating, user?.id]);

  // The gate says this user owes us a different step — the name is already on
  // file, so skip rather than ask again. Trusting the gate here is what keeps
  // every onboarding screen agreeing on the same order.
  useEffect(() => {
    if (hydrating || !user?.id || navigated.current) return;
    if (!gate.step || gate.step === 'name') return;
    const existing = profileName(user);
    if (
      hasFirstName(existing) &&
      !commitGuardedSignupDraftName(
        {
          guard: useOnboardingBootstrapStore.getState().captureOwnerGuard(),
          userId: user.id,
          name: existing,
        },
        { isOwnerCurrent: isCurrentSignupOwner, setAadhaarName },
      )
    ) {
      return;
    }
    goNext();
  }, [gate.step, goNext, hydrating, setAadhaarName, user]);

  const setName = useCallback((value: string) => {
    setNameState(value);
    setTouched(false);
    setError(undefined);
  }, []);

  const normalizeOnBlur = useCallback(() => {
    setTouched(true);
    setNameState((current) => normalizeFullName(current));
  }, []);

  const loading = updateUser.isPending;
  const valid = hasFirstName(name);

  const runSubmit = useCallback(async () => {
    if (gate.error) return;
    setTouched(true);
    if (!valid) {
      setError(INVALID_NAME_COPY);
      return;
    }

    const userId = useUserStore.getState().user?.id;
    if (!userId) {
      setError(SESSION_EXPIRED_COPY);
      return;
    }

    const normalized = normalizeFullName(name);
    const ownerGuard = useOnboardingBootstrapStore
      .getState()
      .ensureOwnerGuard(userId);
    if (!ownerGuard || ownerGuard.ownerUserId !== userId) {
      setError(SESSION_EXPIRED_COPY);
      return;
    }

    try {
      const response = await updateUser.mutateAsync({
        id: userId,
        data: splitFullName(normalized),
      });
      const updated = await reconcileNullableFullUserResponse(response, () =>
        reconcileUserProfile(queryClient, userId, ownerGuard),
      );
      if (
        !commitGuardedSignupDraftName(
          { guard: ownerGuard, userId, name: normalized },
          { isOwnerCurrent: isCurrentSignupOwner, setAadhaarName },
        )
      ) {
        setError(SESSION_EXPIRED_COPY);
        return;
      }
      // Resolve against the profile we just saved — the gate's own query is
      // still holding the pre-save user, which would send us back here.
      goNext(updated);
    } catch (err) {
      logApiError(err, {
        api: 'users/update',
        flow: FLOW,
        screen: 'name',
        action: 'save_name',
        safePayload: { word_count: normalized.split(' ').length },
      });
      setError(
        errorCopy(err, { api: 'users/update', fallback: SAVE_FAILED_COPY }),
      );
    }
  }, [
    gate.error,
    goNext,
    name,
    queryClient,
    setAadhaarName,
    updateUser,
    valid,
  ]);

  const guardedSubmit = useSubmitGuard(runSubmit);

  // Last-resort catch so an unexpected throw never escapes as an unhandled
  // rejection — every API path above already handles its own failures.
  const submit = useCallback(async () => {
    try {
      await guardedSubmit();
    } catch (err) {
      logApiError(err, {
        api: 'users/update',
        flow: FLOW,
        screen: 'name',
        action: 'save_name',
        safePayload: { unexpected: true },
      });
      setError(SAVE_FAILED_COPY);
    }
  }, [guardedSubmit]);

  return {
    name,
    error:
      error ??
      (touched && name.trim() && !valid ? INVALID_NAME_COPY : undefined),
    hydrating,
    canContinue: valid && !loading && !gate.error,
    loading,
    gateErrorCause: gate.errorCause,
    gateRetrying: gate.refreshing,
    retryGate: gate.retry,
    setName,
    normalizeOnBlur,
    submit,
  };
}
