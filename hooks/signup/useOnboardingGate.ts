import { errorCopy, GENERIC_ERROR_COPY } from '@/lib/errors';
import type {
  OnboardingProfileFacts,
  RuntimeOnboardingOrderEvidence,
} from '@/lib/signup/onboarding-bootstrap';
import { resolveBankAccountEvidence } from '@/lib/signup/onboarding-bootstrap';
import { bootstrapOnboarding } from '@/lib/signup/onboarding-bootstrap-runtime';
import {
  resolveOnboardingRouteWith,
  resolveOnboardingStep,
  stepToRoute,
  type OnboardingContext,
  type OnboardingStep,
} from '@/lib/signup/onboarding-flow';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

export interface OnboardingRouteOverrides {
  investmentOrderId?: string | null;
  profile?: OnboardingProfileFacts;
}

export interface UseOnboardingGate {
  route: Href | null;
  step: OnboardingStep | null;
  loading: boolean;
  stale: boolean;
  error: string | undefined;
  errorCause: unknown | undefined;
  diagnosticError: unknown | undefined;
  refreshing: boolean;
  retry: () => Promise<void>;
  bankAccountCount: number | undefined;
  investmentOrderId: string | null;
  resolveRouteWith: (overrides: OnboardingRouteOverrides) => Href | null;
  resolveStepWith: (
    overrides: OnboardingRouteOverrides,
  ) => OnboardingStep | null;
}

function orderContext(
  evidence: RuntimeOnboardingOrderEvidence,
): Pick<OnboardingContext, 'investmentOrderId' | 'investmentOrdersUnknown'> {
  return {
    investmentOrderId: typeof evidence === 'string' ? evidence : null,
    investmentOrdersUnknown: evidence === undefined,
  };
}

/** Read-only checkpoint selector. Network and persistence ownership live above it. */
export function useOnboardingGate(enabled = true): UseOnboardingGate {
  const userId = useUserStore((state) => state.user?.id);
  const checkpoint = useOnboardingBootstrapStore();
  const [refreshing, setRefreshing] = useState(false);

  const ownerMatches = Boolean(userId && checkpoint.ownerUserId === userId);
  const snapshot = ownerMatches ? checkpoint : null;
  const runtimeOrderEvidence = ownerMatches
    ? checkpoint.runtimeOrderEvidence
    : undefined;
  const investmentOrder = orderContext(runtimeOrderEvidence);
  const bankEvidence = resolveBankAccountEvidence(snapshot?.banks.data);
  const routingProfile = snapshot?.profile.data;
  const context = useMemo<OnboardingContext>(
    () => ({
      profile: routingProfile,
      bankAccountCount: bankEvidence.routingCount,
      ...investmentOrder,
    }),
    [investmentOrder, bankEvidence.routingCount, routingProfile],
  );

  const terminal =
    ownerMatches &&
    (checkpoint.syncState === 'ready' ||
      checkpoint.syncState === 'stale' ||
      checkpoint.syncState === 'error');
  const loading = enabled && Boolean(userId) && !terminal;
  const blockingError =
    enabled && ownerMatches && checkpoint.syncState === 'error'
      ? checkpoint.syncError
      : undefined;
  const step = useMemo(
    () =>
      enabled && terminal && blockingError === undefined
        ? resolveOnboardingStep(context)
        : null,
    [blockingError, context, enabled, terminal],
  );

  const retry = useCallback(async () => {
    if (!userId || !checkpoint.failedResource) return;
    setRefreshing(true);
    try {
      await bootstrapOnboarding({
        userId,
        reason: 'retry',
        requiredResource: checkpoint.failedResource,
      });
    } finally {
      setRefreshing(false);
    }
  }, [checkpoint.failedResource, userId]);

  const contextWith = useCallback(
    (overrides: OnboardingRouteOverrides): OnboardingContext => ({
      ...context,
      ...overrides,
    }),
    [context],
  );
  const resolveStepWith = useCallback(
    (overrides: OnboardingRouteOverrides) =>
      userId ? resolveOnboardingStep(contextWith(overrides)) : null,
    [contextWith, userId],
  );
  const resolveRouteWith = useCallback(
    (overrides: OnboardingRouteOverrides) =>
      userId ? resolveOnboardingRouteWith(contextWith(overrides), {}) : null,
    [contextWith, userId],
  );

  return {
    route: step
      ? stepToRoute(step, {
          investmentOrderId: investmentOrder.investmentOrderId,
        })
      : null,
    step,
    loading,
    stale: checkpoint.syncState === 'stale',
    error:
      blockingError === undefined
        ? undefined
        : errorCopy(blockingError, {
            api: 'onboarding_bootstrap',
            fallback: GENERIC_ERROR_COPY,
          }),
    errorCause: blockingError,
    diagnosticError:
      checkpoint.syncState === 'stale' ? checkpoint.syncError : undefined,
    refreshing,
    retry,
    bankAccountCount: bankEvidence.exactCount,
    investmentOrderId: investmentOrder.investmentOrderId ?? null,
    resolveRouteWith,
    resolveStepWith,
  };
}
