import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useGetLead } from '@/api/queries/lead/useGetLead';
import {
  useGetUserBankAccountsQuery,
  useGetUserQuery,
} from '@/api/queries/user/useUsersQueries';
import { logApiError } from '@/lib/observability';
import {
  resolveOnboardingStep,
  stepToRoute,
  type OnboardingStep,
} from '@/lib/signup/onboarding-flow';
import { useLeadStore, useOnboardingStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import type { Href } from 'expo-router';

const FLOW = 'onboarding_gate';

export interface UseOnboardingGate {
  /** Where the user belongs. Null while still resolving or on failure. */
  route: Href | null;
  step: OnboardingStep | null;
  loading: boolean;
  /** Set when the gate could not be resolved; show a retry, never a blank. */
  error: string | undefined;
  retry: () => Promise<void>;
  /**
   * The non-user inputs the gate resolved with. A screen that has just saved
   * part of the profile can re-resolve against its own fresh user without
   * waiting for the gate's query to refetch.
   */
  productInterest: string | null | undefined;
  bankAccountCount: number;
}

/**
 * Central onboarding gate: fetches the user, their lead and their bank
 * accounts, then resolves the step they still owe us.
 *
 * All three are read from the server rather than persisted stores, so a
 * reinstall or a device switch resolves correctly. The lead only supplies
 * `productInterest`; if the lead is unavailable (lead capture is best-effort
 * during signup) the locally-chosen intent stands in, so a missing lead can
 * never trap a user on the intent screen forever.
 */
export function useOnboardingGate(enabled = true): UseOnboardingGate {
  const storedUser = useUserStore((s) => s.user);
  const userId = storedUser?.id;
  const leadId = useLeadStore((s) => s.currentLead?.id);
  const localProductInterest = useOnboardingStore((s) => s.productInterest);

  const userQuery = useGetUserQuery(enabled ? userId : undefined);
  const leadQuery = useGetLead(enabled ? leadId : undefined);
  const bankQuery = useGetUserBankAccountsQuery(enabled ? userId : undefined);

  // The lead is advisory: it contributes `productInterest` and nothing else,
  // so a lead failure must not hold up the gate.
  const blockingLoading =
    enabled && Boolean(userId) && (userQuery.isPending || bankQuery.isPending);
  const leadSettled = !leadId || !leadQuery.isPending;
  const loading =
    blockingLoading || (enabled && Boolean(leadId) && !leadSettled);

  const blockingError = userQuery.isError || bankQuery.isError;

  const productInterest =
    leadQuery.data?.productInterest ?? localProductInterest ?? undefined;

  const step = useMemo<OnboardingStep | null>(() => {
    if (!enabled || loading) return null;
    // No session at all — the caller decides where an anonymous user goes;
    // this gate only answers "which onboarding step does this user owe us".
    if (!userId) return null;
    if (blockingError) return null;

    return resolveOnboardingStep({
      user: userQuery.data ?? storedUser,
      productInterest,
      bankAccountCount: bankQuery.data?.length ?? 0,
    });
  }, [
    bankQuery.data,
    blockingError,
    enabled,
    loading,
    productInterest,
    storedUser,
    userId,
    userQuery.data,
  ]);

  const retry = useCallback(async () => {
    await Promise.all([
      userQuery.refetch(),
      bankQuery.refetch(),
      leadId ? leadQuery.refetch() : Promise.resolve(),
    ]);
  }, [bankQuery, leadId, leadQuery, userQuery]);

  // Log once per failure, not once per render.
  const errorLogged = useRef(false);
  useEffect(() => {
    if (!blockingError) {
      errorLogged.current = false;
      return;
    }
    if (errorLogged.current) return;
    errorLogged.current = true;
    logApiError(userQuery.error ?? bankQuery.error, {
      api: 'onboarding_gate',
      flow: FLOW,
      action: 'resolve_step',
      safePayload: {
        user_failed: userQuery.isError,
        bank_failed: bankQuery.isError,
      },
    });
  }, [
    bankQuery.error,
    bankQuery.isError,
    blockingError,
    userQuery.error,
    userQuery.isError,
  ]);

  return {
    route: step ? stepToRoute(step) : null,
    step,
    loading,
    error: blockingError
      ? "We couldn't check your progress. Please try again."
      : undefined,
    retry,
    productInterest,
    bankAccountCount: bankQuery.data?.length ?? 0,
  };
}
