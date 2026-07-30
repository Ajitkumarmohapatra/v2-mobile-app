import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useGetLead } from '@/api/queries/lead/useGetLead';
import {
  useGetUserBankAccountsQuery,
  useGetUserQuery,
} from '@/api/queries/user/useUsersQueries';
import { useWealthOrdersQuery } from '@/api/queries/wealth/useWealthQueries';
import { errorCopy, GENERIC_ERROR_COPY } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import {
  isSignupProductInterest,
  type SignupProductInterest,
} from '@/lib/signup/intent';
import {
  resolveOnboardingStep,
  stepToRoute,
  type OnboardingStep,
} from '@/lib/signup/onboarding-flow';
import { isSetupIncompleteSipStatus } from '@/lib/wealth/sip-order-status';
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
  productInterest: SignupProductInterest | null | undefined;
  bankAccountCount: number;
  investmentOrderCount: number;
  /**
   * The exact order the post-amount invest steps belong to, from server truth.
   * Null when there is none, or when more than one is still in setup.
   */
  investmentOrderId: string | null;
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
  const leadMobile = userQuery.data?.mobile || storedUser?.mobile;
  const leadQuery = useGetLead(
    enabled ? leadId : undefined,
    enabled && !leadId ? leadMobile : undefined,
  );
  const bankQuery = useGetUserBankAccountsQuery(enabled ? userId : undefined);

  // The lead is advisory: it contributes `productInterest` and nothing else,
  // so a lead failure must not hold up the gate.
  const blockingLoading =
    enabled && Boolean(userId) && (userQuery.isPending || bankQuery.isPending);
  const hasLeadLookup = Boolean(leadId || leadMobile);
  const leadSettled = !hasLeadLookup || !leadQuery.isPending;
  const serverProductInterest = leadQuery.data?.productInterest;
  const productInterest = isSignupProductInterest(serverProductInterest)
    ? serverProductInterest
    : (localProductInterest ?? undefined);
  const resolvedUser = userQuery.data ?? storedUser;
  // Needed for every invest user, not only pre-PAN ones: the steps after the
  // amount screen (PAN, email, bank) belong to one exact investment order, and
  // this list is the only place its ID can be resolved from server truth.
  const ordersEnabled =
    enabled &&
    Boolean(userId) &&
    !userQuery.isPending &&
    !userQuery.isError &&
    leadSettled &&
    productInterest === 'invest';
  const ordersQuery = useWealthOrdersQuery({ enabled: ordersEnabled });
  const ordersLoading = ordersEnabled && ordersQuery.isPending;
  const ordersError = ordersEnabled && ordersQuery.isError;
  const loading =
    blockingLoading ||
    (enabled && hasLeadLookup && !leadSettled) ||
    ordersLoading;
  const blockingError = userQuery.isError || bankQuery.isError || ordersError;
  const blockingErrorValue =
    userQuery.error ?? bankQuery.error ?? ordersQuery.error;
  const investmentOrderCount = ordersQuery.data?.data.length ?? 0;

  /**
   * The one order the remaining invest steps belong to.
   *
   * Resolved from the server list, never from a persisted draft: a draft
   * survives a finished SIP and would hand the next flow the previous order's
   * identity. Deliberately null when more than one order is still in setup —
   * the gate cannot know which one this user is mid-way through, and guessing is
   * exactly the bug. Callers fail closed to the dashboard, where the user picks
   * the SIP themselves.
   */
  const resolvedInvestmentOrderId = useMemo<string | null>(() => {
    const inSetup = (ordersQuery.data?.data ?? []).filter(
      (order) => order.id?.trim() && isSetupIncompleteSipStatus(order.status),
    );
    return inSetup.length === 1 ? inSetup[0].id.trim() : null;
  }, [ordersQuery.data?.data]);

  const step = useMemo<OnboardingStep | null>(() => {
    if (!enabled || loading) return null;
    // No session at all — the caller decides where an anonymous user goes;
    // this gate only answers "which onboarding step does this user owe us".
    if (!userId) return null;
    if (blockingError) return null;

    return resolveOnboardingStep({
      user: resolvedUser,
      productInterest,
      bankAccountCount: bankQuery.data?.length ?? 0,
      investmentOrderCount,
    });
  }, [
    bankQuery.data,
    blockingError,
    enabled,
    loading,
    productInterest,
    resolvedUser,
    investmentOrderCount,
    userId,
  ]);

  const retry = useCallback(async () => {
    await Promise.all([
      userQuery.refetch(),
      bankQuery.refetch(),
      hasLeadLookup ? leadQuery.refetch() : Promise.resolve(),
      ordersEnabled ? ordersQuery.refetch() : Promise.resolve(),
    ]);
  }, [
    bankQuery,
    hasLeadLookup,
    leadQuery,
    ordersEnabled,
    ordersQuery,
    userQuery,
  ]);

  // Log each failure combination once, not once per render.
  const loggedFailure = useRef('');
  useEffect(() => {
    const hasFailure = blockingError || leadQuery.isError;
    if (!hasFailure) {
      loggedFailure.current = '';
      return;
    }
    const failureKey = [
      userQuery.isError ? 'user' : '',
      bankQuery.isError ? 'bank' : '',
      leadQuery.isError ? 'lead' : '',
      ordersError ? 'orders' : '',
    ].join(':');
    if (loggedFailure.current === failureKey) return;
    loggedFailure.current = failureKey;
    logApiError(
      userQuery.error ??
        bankQuery.error ??
        ordersQuery.error ??
        leadQuery.error,
      {
        api: 'onboarding_gate',
        flow: FLOW,
        action: 'resolve_step',
        safePayload: {
          user_failed: userQuery.isError,
          bank_failed: bankQuery.isError,
          lead_failed: leadQuery.isError,
          orders_failed: ordersError,
        },
      },
    );
  }, [
    bankQuery.error,
    bankQuery.isError,
    blockingError,
    leadQuery.error,
    leadQuery.isError,
    ordersQuery.error,
    ordersError,
    userQuery.error,
    userQuery.isError,
  ]);

  const invalidInterestLogged = useRef(false);
  useEffect(() => {
    const invalid =
      serverProductInterest != null &&
      !isSignupProductInterest(serverProductInterest);
    if (!invalid) {
      invalidInterestLogged.current = false;
      return;
    }
    if (invalidInterestLogged.current) return;
    invalidInterestLogged.current = true;
    logApiError('invalid_product_interest', {
      api: 'leads/:id',
      flow: FLOW,
      action: 'validate_product_interest',
      safePayload: {
        invalid_product_interest: true,
        has_local_fallback: Boolean(localProductInterest),
      },
    });
  }, [localProductInterest, serverProductInterest]);

  return {
    route: step ? stepToRoute(step, resolvedInvestmentOrderId) : null,
    step,
    investmentOrderId: resolvedInvestmentOrderId,
    loading,
    error: blockingError
      ? errorCopy(blockingErrorValue, {
          api: 'onboarding_gate',
          fallback: GENERIC_ERROR_COPY,
        })
      : undefined,
    retry,
    productInterest,
    bankAccountCount: bankQuery.data?.length ?? 0,
    investmentOrderCount,
  };
}
