import type { LoginUserDto } from '@/api/types/auth.types';
import { AppRoute, href } from '@/lib/routes';
import {
  acceptOnboardingOwnerAttempt,
  isOnboardingOwnerGuardCurrentForUser,
  resolveBankAccountEvidence,
  type OnboardingBootstrapResult,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { bootstrapOnboarding } from '@/lib/signup/onboarding-bootstrap-runtime';
import { resolveOnboardingRouteWith } from '@/lib/signup/onboarding-flow';
import { shouldShowWelcomeStory } from '@/lib/signup/welcome-story';
import {
  useOnboardingBootstrapStore,
  useWelcomeStoryStore,
} from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

const MISSING_AUTHENTICATED_USER_ERROR = new Error(
  'Authenticated user is unavailable after mobile verification',
);

const SUPERSEDED_ATTEMPT_ERROR = new Error(
  'Mobile verification routing was superseded before it resolved',
);

const STALLED_ATTEMPT_ERROR = new Error(
  'Mobile verification routing did not resolve in time',
);

const STALLED_ATTEMPT_MS = 20_000;

const HOME_ROUTE = href(AppRoute.Home);

interface MobileVerifiedResolution {
  ownerUserId: string;
  route: Href | null;
  loading: boolean;
  errorCause: unknown | undefined;
}

const pendingResolution = (ownerUserId: string): MobileVerifiedResolution => ({
  ownerUserId,
  route: null,
  loading: true,
  errorCause: undefined,
});

const routedResolution = (
  ownerUserId: string,
  route: Href,
): MobileVerifiedResolution => ({
  ownerUserId,
  route,
  loading: false,
  errorCause: undefined,
});

const failedResolution = (
  ownerUserId: string,
  errorCause: unknown,
): MobileVerifiedResolution => ({
  ownerUserId,
  route: null,
  loading: false,
  errorCause,
});

function markCheckpointMobileVerified(): void {
  const checkpoint = useOnboardingBootstrapStore.getState();
  checkpoint.markMobileVerified(checkpoint.captureOwnerGuard());
}

function routeFromCheckpointWithVerifiedMobile(): Href | null {
  const checkpoint = useOnboardingBootstrapStore.getState();
  const profile = checkpoint.profile.data;
  if (!profile) return null;

  const orderEvidence = checkpoint.runtimeOrderEvidence;
  return resolveOnboardingRouteWith(
    {
      profile,
      bankAccountCount: resolveBankAccountEvidence(checkpoint.banks.data)
        .routingCount,
      investmentOrderId:
        typeof orderEvidence === 'string' ? orderEvidence : null,
      investmentOrdersUnknown: orderEvidence === undefined,
    },
    { profile: { ...profile, mobileVerified: true } },
  );
}

/**
 * The `mobile` step routes this screen to itself, and the launch gate straight
 * back to it, so a profile read that has not caught up with the OTP would park
 * the user on the success splash. The OTP is the authority on that one fact.
 */
function nextRouteAfterMobileVerified(result: OnboardingBootstrapResult): Href {
  if (result.step !== 'mobile') return result.route ?? HOME_ROUTE;
  markCheckpointMobileVerified();
  return routeFromCheckpointWithVerifiedMobile() ?? HOME_ROUTE;
}

function resolutionFromResult(
  ownerUserId: string,
  result: OnboardingBootstrapResult,
  loginUser: LoginUserDto | null,
): MobileVerifiedResolution {
  const welcomeStory = useWelcomeStoryStore.getState();
  const shouldShowStory = shouldShowWelcomeStory({
    loginUser,
    fetchedProfilePanVerified: result.fetchedProfilePanVerified,
    orderListReadOutcome: result.orderListReadOutcome,
  });

  if (!shouldShowStory || !welcomeStory.beginWelcomeStory(ownerUserId)) {
    if (result.status === 'unavailable') {
      return failedResolution(ownerUserId, result.error);
    }
    return routedResolution(ownerUserId, nextRouteAfterMobileVerified(result));
  }

  if (
    result.orderListReadOutcome === 'error' &&
    result.orderListReadError !== undefined
  ) {
    const onboarding = useOnboardingBootstrapStore.getState();
    onboarding.failSynchronization(
      onboarding.captureOwnerGuard(),
      'orders',
      result.orderListReadError,
    );
  }

  return routedResolution(ownerUserId, href(AppRoute.SignupWelcome));
}

export interface UseMobileVerifiedRoute {
  route: Href | null;
  loading: boolean;
  errorCause: unknown | undefined;
  retrying: boolean;
  retry: () => Promise<void>;
}

/** Successful mobile login owns one forced authoritative bootstrap request. */
export function useMobileVerifiedRoute(
  enabled: boolean,
  loginUser: LoginUserDto | null = null,
): UseMobileVerifiedRoute {
  const userId = useUserStore((state) => state.user?.id);
  const ownerGeneration = useOnboardingBootstrapStore(
    (state) => state.ownerGeneration,
  );
  const [resolution, setResolution] = useState<
    MobileVerifiedResolution | undefined
  >(() => (enabled && userId ? pendingResolution(userId) : undefined));
  const [retrying, setRetrying] = useState(false);

  // Every change to the attempt's inputs starts a fresh one. The pending state
  // is written during render so the frame that starts the attempt already
  // shows it as loading; the effect below only does the asynchronous work.
  const [attemptInputs, setAttemptInputs] = useState({
    enabled,
    userId,
    loginUser,
    ownerGeneration,
  });
  if (
    attemptInputs.enabled !== enabled ||
    attemptInputs.userId !== userId ||
    attemptInputs.loginUser !== loginUser ||
    attemptInputs.ownerGeneration !== ownerGeneration
  ) {
    setAttemptInputs({ enabled, userId, loginUser, ownerGeneration });
    if (enabled && userId) {
      setRetrying(false);
      setResolution(pendingResolution(userId));
    }
  }

  const attemptIsCurrent = useCallback(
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

  useEffect(() => {
    if (!enabled || !userId) return;
    let current = true;
    void (async () => {
      try {
        const pending = bootstrapOnboarding({ userId, reason: 'login' });
        const ownerGuard = useOnboardingBootstrapStore
          .getState()
          .captureOwnerGuard();
        const result = await acceptOnboardingOwnerAttempt(
          ownerGuard,
          pending,
          (guard) => attemptIsCurrent(guard, userId),
        );
        if (!current) return;
        setResolution(
          result
            ? resolutionFromResult(userId, result, loginUser)
            : failedResolution(userId, SUPERSEDED_ATTEMPT_ERROR),
        );
      } catch (error) {
        if (current) setResolution(failedResolution(userId, error));
      }
    })();
    return () => {
      current = false;
    };
  }, [attemptIsCurrent, enabled, loginUser, ownerGeneration, userId]);

  const currentResolution =
    resolution?.ownerUserId === userId ? resolution : undefined;
  const loading =
    enabled && Boolean(userId) && (currentResolution?.loading ?? true);

  useEffect(() => {
    if (!loading || !userId) return;
    const timer = setTimeout(() => {
      setResolution((existing) =>
        existing?.ownerUserId === userId && !existing.loading
          ? existing
          : failedResolution(userId, STALLED_ATTEMPT_ERROR),
      );
    }, STALLED_ATTEMPT_MS);
    return () => clearTimeout(timer);
  }, [loading, userId]);

  const retry = useCallback(async () => {
    if (!enabled || !userId) return;
    const { failedResource } = useOnboardingBootstrapStore.getState();
    setRetrying(true);
    try {
      const pending = bootstrapOnboarding(
        failedResource
          ? { userId, reason: 'retry', requiredResource: failedResource }
          : { userId, reason: 'login' },
      );
      const ownerGuard = useOnboardingBootstrapStore
        .getState()
        .captureOwnerGuard();
      const result = await pending;
      if (attemptIsCurrent(ownerGuard, userId)) {
        setResolution(resolutionFromResult(userId, result, loginUser));
      }
    } catch (error) {
      if (useUserStore.getState().user?.id !== userId) return;
      setResolution(failedResolution(userId, error));
    } finally {
      setRetrying(false);
    }
  }, [attemptIsCurrent, enabled, loginUser, userId]);

  return {
    route: enabled ? (currentResolution?.route ?? null) : null,
    loading,
    errorCause: enabled
      ? userId
        ? currentResolution?.errorCause
        : MISSING_AUTHENTICATED_USER_ERROR
      : undefined,
    retrying,
    retry,
  };
}
