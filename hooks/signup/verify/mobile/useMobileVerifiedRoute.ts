import type { LoginUserDto } from '@/api/types/auth.types';
import { AppRoute, href } from '@/lib/routes';
import {
  acceptOnboardingOwnerAttempt,
  isOnboardingOwnerGuardCurrentForUser,
  type OnboardingBootstrapResult,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { bootstrapOnboarding } from '@/lib/signup/onboarding-bootstrap-runtime';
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

interface MobileVerifiedResolution {
  ownerUserId: string;
  route: Href | null;
  loading: boolean;
  errorCause: unknown | undefined;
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
    return {
      ownerUserId,
      route: result.status === 'unavailable' ? null : result.route,
      loading: false,
      errorCause: result.status === 'unavailable' ? result.error : undefined,
    };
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

  return {
    ownerUserId,
    route: href(AppRoute.SignupWelcome),
    loading: false,
    errorCause: undefined,
  };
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
  const [resolution, setResolution] = useState<MobileVerifiedResolution>();
  const [retrying, setRetrying] = useState(false);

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
    setRetrying(false);
    setResolution({
      ownerUserId: userId,
      route: null,
      loading: true,
      errorCause: undefined,
    });
    void (async () => {
      let ownerGuard: OnboardingOwnerGuard | null = null;
      try {
        const pending = bootstrapOnboarding({ userId, reason: 'login' });
        ownerGuard = useOnboardingBootstrapStore.getState().captureOwnerGuard();
        const result = await acceptOnboardingOwnerAttempt(
          ownerGuard,
          pending,
          (guard) => attemptIsCurrent(guard, userId),
        );
        if (current && result) {
          setResolution(resolutionFromResult(userId, result, loginUser));
        }
      } catch (error) {
        if (current && attemptIsCurrent(ownerGuard, userId)) {
          setResolution({
            ownerUserId: userId,
            route: null,
            loading: false,
            errorCause: error,
          });
        }
      }
    })();
    return () => {
      current = false;
    };
  }, [attemptIsCurrent, enabled, loginUser, ownerGeneration, userId]);

  const retry = useCallback(async () => {
    if (!enabled || !userId) return;
    const requiredResource =
      useOnboardingBootstrapStore.getState().failedResource;
    if (!requiredResource) return;
    const ownerGuard = useOnboardingBootstrapStore
      .getState()
      .captureOwnerGuard();
    if (!attemptIsCurrent(ownerGuard, userId)) return;
    setRetrying(true);
    try {
      const result = await bootstrapOnboarding({
        userId,
        reason: 'retry',
        requiredResource,
      });
      if (attemptIsCurrent(ownerGuard, userId)) {
        setResolution(resolutionFromResult(userId, result, loginUser));
      }
    } catch (error) {
      if (attemptIsCurrent(ownerGuard, userId)) {
        setResolution({
          ownerUserId: userId,
          route: null,
          loading: false,
          errorCause: error,
        });
      }
    } finally {
      if (attemptIsCurrent(ownerGuard, userId)) setRetrying(false);
    }
  }, [attemptIsCurrent, enabled, loginUser, userId]);

  const currentResolution =
    resolution?.ownerUserId === userId ? resolution : undefined;

  return {
    route: enabled ? (currentResolution?.route ?? null) : null,
    loading: enabled && Boolean(userId) && (currentResolution?.loading ?? true),
    errorCause: enabled
      ? userId
        ? currentResolution?.errorCause
        : MISSING_AUTHENTICATED_USER_ERROR
      : undefined,
    retrying,
    retry,
  };
}
