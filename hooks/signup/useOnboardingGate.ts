import { errorCopy, GENERIC_ERROR_COPY } from '@/lib/errors';
import type { SignupProductInterest } from '@/lib/signup/intent';
import type {
  OnboardingProfileFacts,
  RuntimeOnboardingOrderEvidence,
} from '@/lib/signup/onboarding-bootstrap';
import { resolveBankAccountEvidence } from '@/lib/signup/onboarding-bootstrap';
import { bootstrapOnboarding } from '@/lib/signup/onboarding-bootstrap-runtime';
import {
  parseProductInterestNeededParam,
  PRODUCT_INTEREST_NEEDED_PARAM,
  resolveOnboardingRouteWith,
  resolveOnboardingStep,
  stepToRoute,
  type OnboardingContext,
  type OnboardingStep,
} from '@/lib/signup/onboarding-flow';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useLocalSearchParams, type Href } from 'expo-router';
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
  productInterest: SignupProductInterest | null | undefined;
  productInterestNeeded: boolean | undefined;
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
  const routeParams = useLocalSearchParams();
  const [refreshing, setRefreshing] = useState(false);

  const ownerMatches = Boolean(userId && checkpoint.ownerUserId === userId);
  const snapshot = ownerMatches ? checkpoint : null;
  const lead = snapshot?.lead.data;
  const routeInterestNeeded = parseProductInterestNeededParam(
    routeParams[PRODUCT_INTEREST_NEEDED_PARAM] as string | string[] | undefined,
  );
  const productInterestNeeded =
    routeInterestNeeded ??
    (lead?.interestRequirement === 'needed'
      ? true
      : lead?.interestRequirement === 'answered'
        ? false
        : undefined);
  const productInterest = lead?.productInterest;
  const runtimeOrderEvidence = ownerMatches
    ? checkpoint.runtimeOrderEvidence
    : undefined;
  const investmentOrder = orderContext(runtimeOrderEvidence);
  const bankEvidence = resolveBankAccountEvidence(snapshot?.banks.data);
  const routingProfile =
    ownerMatches && checkpoint.otpFacts?.hasFirstName === false
      ? checkpoint.otpFacts
      : snapshot?.profile.data;
  const context = useMemo<OnboardingContext>(
    () => ({
      profile: routingProfile,
      bankAccountCount: bankEvidence.routingCount,
      productInterest,
      productInterestNeeded,
      ...investmentOrder,
    }),
    [
      investmentOrder,
      productInterest,
      productInterestNeeded,
      bankEvidence.routingCount,
      routingProfile,
    ],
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
          productInterestNeeded,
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
    productInterest,
    productInterestNeeded,
    bankAccountCount: bankEvidence.exactCount,
    investmentOrderId: investmentOrder.investmentOrderId ?? null,
    resolveRouteWith,
    resolveStepWith,
  };
}
