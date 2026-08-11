import { useGetLead } from '@/api/queries/lead/useGetLead';
import {
  useGetUserBankAccountsQuery,
  useGetUserQuery,
} from '@/api/queries/user/useUsersQueries';
import { useWealthOrdersQuery } from '@/api/queries/wealth/useWealthQueries';
import { errorCopy, GENERIC_ERROR_COPY } from '@/lib/errors';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import {
  isSignupProductInterest,
  type SignupProductInterest,
} from '@/lib/signup/intent';
import {
  parseProductInterestNeededParam,
  PRODUCT_INTEREST_NEEDED_PARAM,
  resolveOnboardingRouteWith,
  resolveOnboardingStep,
  stepToRoute,
  type OnboardingStep,
} from '@/lib/signup/onboarding-flow';
import { isSetupIncompleteSipStatus } from '@/lib/wealth/sip-order-status';
import { useLeadStore, useOnboardingStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const FLOW = 'onboarding_gate';

export interface UseOnboardingGate {
  /** Where the user belongs. Null while still resolving or on failure. */
  route: Href | null;
  step: OnboardingStep | null;
  loading: boolean;
  /** Set when the gate could not be resolved; show a retry, never a blank. */
  error: string | undefined;
  /** The original failure behind `error`, for flow-specific recovery copy. */
  errorCause: unknown | undefined;
  /** A manual recovery is re-reading the missing blocking queries. */
  refreshing: boolean;
  retry: () => Promise<void>;
  /**
   * The non-user inputs the gate resolved with. A screen that has just saved
   * part of the profile can re-resolve against its own fresh user without
   * waiting for the gate's query to refetch.
   */
  productInterest: SignupProductInterest | null | undefined;
  /**
   * Whether this user still owes us the intent → amount portion of onboarding.
   * Undefined only while it is still unknown.
   */
  productInterestNeeded: boolean | undefined;
  bankAccountCount: number;
  /**
   * The exact order the post-amount invest steps belong to, from server truth.
   * Null when there is none, or when more than one is still in setup.
   */
  investmentOrderId: string | null;
  /**
   * Where a caller belongs once something it just did becomes true.
   *
   * The screen that creates the investment order knows the amount step is done
   * before any query does. Rather than hardcode its own next screen — which is
   * how it ended up sending users to a step the gate then bounced them out of —
   * it asks here, and the same rule decides.
   */
  resolveRouteWith: (overrides: OnboardingRouteOverrides) => Href | null;
  /**
   * The step behind {@link resolveRouteWith}.
   *
   * The invest flow needs it as well as the route: `done` means "owes us
   * nothing", which for onboarding is Home but for a user who just created a
   * SIP is that SIP's bank selection. Only the caller knows which it is in.
   */
  resolveStepWith: (
    overrides: OnboardingRouteOverrides,
  ) => OnboardingStep | null;
}

export interface OnboardingRouteOverrides {
  /**
   * The order the caller has just created, before any query has seen it.
   *
   * One field rather than a boolean beside it: the id both proves the amount
   * step is done and names the order every step after it is scoped to, so the
   * two can never disagree.
   */
  investmentOrderId?: string | null;
}

/**
 * Central onboarding gate: fetches the user, their lead and their bank
 * accounts, then resolves the step they still owe us.
 *
 * All are read from the server rather than persisted stores, so a reinstall or
 * a device switch resolves correctly. The lead is advisory only: it supplies
 * `productInterest` for the flows that branch on it and decides no step here,
 * because the lead lookup keys on a mobile number the backend returns masked —
 * which is exactly how users ended up re-answering intent every session.
 */
export function useOnboardingGate(enabled = true): UseOnboardingGate {
  const storedUser = useUserStore((s) => s.user);
  const userId = storedUser?.id;
  const leadId = useLeadStore((s) => s.currentLead?.id);
  const localProductInterest = useOnboardingStore((s) => s.productInterest);
  const storedInterestNeeded = useOnboardingStore(
    (s) => s.productInterestNeeded,
  );
  const setStoredInterestNeeded = useOnboardingStore(
    (s) => s.setProductInterestNeeded,
  );
  // The route the user is on is the source of truth for the requirement: it is
  // stamped once, from the lead, and then carried forward. Screens outside
  // onboarding simply carry no such parameter.
  const routeParams = useLocalSearchParams();
  const routeInterestNeeded = parseProductInterestNeededParam(
    routeParams[PRODUCT_INTEREST_NEEDED_PARAM] as string | string[] | undefined,
  );

  const userQuery = useGetUserQuery(enabled ? userId : undefined);
  const leadQuery = useGetLead(enabled ? leadId : undefined);
  const bankQuery = useGetUserBankAccountsQuery(enabled ? userId : undefined);
  // Orders do not depend on lead truth. Starting them alongside the other
  // blocking reads saves a waterfall and keeps an advisory lead failure from
  // hiding an in-progress investment order.
  const ordersEnabled = enabled && Boolean(userId);
  const ordersQuery = useWealthOrdersQuery({ enabled: ordersEnabled });
  const [refreshing, setRefreshing] = useState(false);

  const userUnavailable = isQueryUnavailable(userQuery);
  const bankUnavailable = isQueryUnavailable(bankQuery);
  const ordersUnavailable = ordersEnabled && isQueryUnavailable(ordersQuery);

  // The lead is advisory: it contributes `productInterest` and nothing else,
  // so a lead failure must not hold up the gate.
  const blockingLoading =
    enabled &&
    Boolean(userId) &&
    ((userQuery.data === undefined && userQuery.isPending) ||
      (bankQuery.data === undefined && bankQuery.isPending) ||
      (ordersEnabled &&
        ordersQuery.data === undefined &&
        ordersQuery.isPending));
  const serverProductInterest = leadQuery.data?.productInterest;
  const productInterest = isSignupProductInterest(serverProductInterest)
    ? serverProductInterest
    : (localProductInterest ?? undefined);
  /**
   * What the lead says about the requirement, and only what it says.
   *
   * Undefined when the lead could not be read at all — never `true`, because a
   * failed lookup must not push a user who has already answered back through
   * intent. A local interest counts as an answer for the same reason.
   */
  const leadInterestNeeded = leadQuery.data
    ? !isSignupProductInterest(serverProductInterest) && !localProductInterest
    : undefined;
  const productInterestNeeded =
    routeInterestNeeded ?? storedInterestNeeded ?? leadInterestNeeded;
  const resolvedUser = userQuery.data ?? storedUser;
  // The steps after the amount screen (PAN, email, bank) belong to one exact
  // investment order, and this list is the only place its ID can be resolved
  // from server truth. Deliberately not conditioned on `productInterest`: the
  // lead is frequently unreadable, and a missing lead must not cost a user the
  // order they are mid-way through.
  const loading = blockingLoading;
  const blockingError = userUnavailable || bankUnavailable || ordersUnavailable;
  const blockingErrorValue =
    (userUnavailable ? userQuery.error : undefined) ??
    (bankUnavailable ? bankQuery.error : undefined) ??
    (ordersUnavailable ? ordersQuery.error : undefined);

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
    const rows = (ordersQuery.data?.data ?? []).filter((order) =>
      order.id?.trim(),
    );
    const inSetup = rows.filter((order) =>
      isSetupIncompleteSipStatus(order.status),
    );
    // The one order still being set up is unambiguously the one this run
    // belongs to. Past that, any order answers the only other question asked of
    // this id — whether the amount step is behind the user — and the newest is
    // the one they were last working on.
    if (inSetup.length === 1) return inSetup[0].id.trim();
    return rows[0]?.id.trim() ?? null;
  }, [ordersQuery.data?.data]);

  /**
   * Pin the requirement the first time it is known, so it outlives both the
   * route that carried it and the lead answer that produced it — the moment
   * intent is saved the lead would start saying "not needed", which is exactly
   * how the amount screen got skipped on a restart.
   */
  useEffect(() => {
    if (!enabled || !userId) return;
    const decided = routeInterestNeeded ?? leadInterestNeeded;
    if (decided === undefined || decided === storedInterestNeeded) return;
    // Only the route may overturn a stored answer; the lead may only fill in a
    // blank one.
    if (storedInterestNeeded !== null && routeInterestNeeded === undefined)
      return;
    setStoredInterestNeeded(decided);
  }, [
    enabled,
    leadInterestNeeded,
    routeInterestNeeded,
    setStoredInterestNeeded,
    storedInterestNeeded,
    userId,
  ]);

  const step = useMemo<OnboardingStep | null>(() => {
    if (!enabled || loading) return null;
    // No session at all — the caller decides where an anonymous user goes;
    // this gate only answers "which onboarding step does this user owe us".
    if (!userId) return null;
    if (blockingError) return null;

    return resolveOnboardingStep({
      user: resolvedUser,
      bankAccountCount: bankQuery.data?.length ?? 0,
      productInterestNeeded,
      productInterest,
      investmentOrderId: resolvedInvestmentOrderId,
    });
  }, [
    bankQuery.data,
    blockingError,
    enabled,
    loading,
    resolvedInvestmentOrderId,
    productInterest,
    productInterestNeeded,
    resolvedUser,
    userId,
  ]);

  const retry = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetchUnavailableQueries([
        userQuery,
        bankQuery,
        ...(ordersEnabled ? [ordersQuery] : []),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [bankQuery, ordersEnabled, ordersQuery, userQuery]);

  // Log each failure combination once, not once per render.
  const loggedFailure = useRef('');
  useEffect(() => {
    const hasFailure = blockingError || isQueryUnavailable(leadQuery);
    if (!hasFailure) {
      loggedFailure.current = '';
      return;
    }
    const failureKey = [
      userUnavailable ? 'user' : '',
      bankUnavailable ? 'bank' : '',
      isQueryUnavailable(leadQuery) ? 'lead' : '',
      ordersUnavailable ? 'orders' : '',
    ].join(':');
    if (loggedFailure.current === failureKey) return;
    loggedFailure.current = failureKey;
    logApiError(blockingErrorValue ?? leadQuery.error, {
      api: 'onboarding_gate',
      flow: FLOW,
      action: 'resolve_step',
      safePayload: {
        user_failed: userUnavailable,
        bank_failed: bankUnavailable,
        lead_failed: isQueryUnavailable(leadQuery),
        orders_failed: ordersUnavailable,
      },
    });
  }, [
    bankQuery.error,
    bankUnavailable,
    blockingError,
    blockingErrorValue,
    leadQuery.error,
    leadQuery,
    ordersQuery.error,
    ordersUnavailable,
    userQuery.error,
    userQuery,
    userUnavailable,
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

  /**
   * Resolved with the caller's own fact folded in, and never from `step` — that
   * is computed from whatever the queries held at the last render, which is
   * exactly the stale answer this exists to avoid.
   */
  const contextWith = useCallback(
    (overrides: OnboardingRouteOverrides) => ({
      user: resolvedUser,
      bankAccountCount: bankQuery.data?.length ?? 0,
      productInterestNeeded,
      productInterest,
      investmentOrderId: resolvedInvestmentOrderId,
      ...overrides,
    }),
    [
      bankQuery.data?.length,
      productInterest,
      productInterestNeeded,
      resolvedInvestmentOrderId,
      resolvedUser,
    ],
  );

  const resolveStepWith = useCallback(
    (overrides: OnboardingRouteOverrides): OnboardingStep | null =>
      userId ? resolveOnboardingStep(contextWith(overrides)) : null,
    [contextWith, userId],
  );

  const resolveRouteWith = useCallback(
    (overrides: OnboardingRouteOverrides): Href | null => {
      if (!userId) return null;
      return resolveOnboardingRouteWith(contextWith(overrides), {});
    },
    [contextWith, userId],
  );

  return {
    resolveRouteWith,
    resolveStepWith,
    route: step
      ? stepToRoute(step, {
          investmentOrderId: resolvedInvestmentOrderId,
          productInterestNeeded,
        })
      : null,
    step,
    investmentOrderId: resolvedInvestmentOrderId,
    loading,
    error: blockingError
      ? errorCopy(blockingErrorValue, {
          api: 'onboarding_gate',
          fallback: GENERIC_ERROR_COPY,
        })
      : undefined,
    errorCause: blockingError ? blockingErrorValue : undefined,
    refreshing,
    retry,
    productInterest,
    productInterestNeeded,
    bankAccountCount: bankQuery.data?.length ?? 0,
  };
}
