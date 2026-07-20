import { useCallback, useEffect, useRef, useState } from 'react';

import { router } from 'expo-router';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useSubmitGuard } from '@/hooks/shared';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { GENERIC_ERROR_COPY } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import { useUserStore } from '@/store/user';

const FLOW = 'borrow_unlock';

export interface UseBorrowUnlock {
  loading: boolean;
  error: string | undefined;
  retrying: boolean;
  retry: () => Promise<void>;
}

export function useBorrowUnlock(): UseBorrowUnlock {
  const gate = useOnboardingGate();
  const userHydrated = useUserStore((state) => state._hasHydrated);
  const userId = useUserStore((state) => state.user?.id);
  const navigated = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | undefined>();

  useEffect(() => {
    if (!userHydrated || gate.loading || gate.error || navigated.current)
      return;

    if (!userId) {
      navigated.current = true;
      router.replace(href(AppRoute.SignupVerifyMobile));
      return;
    }

    if (gate.step !== 'done' && gate.route) {
      navigated.current = true;
      router.replace(gate.route);
      return;
    }

    if (gate.step === 'done' && gate.productInterest !== 'lamf') {
      navigated.current = true;
      router.replace(href(AppRoute.Home));
    }
  }, [
    gate.error,
    gate.loading,
    gate.productInterest,
    gate.route,
    gate.step,
    userHydrated,
    userId,
  ]);

  const runRetry = useCallback(async () => {
    setRetryError(undefined);
    setRetrying(true);
    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_BORROW_UNLOCK_RETRY);
    try {
      await gate.retry();
    } catch (error) {
      logApiError(error, {
        api: 'onboarding_gate',
        flow: FLOW,
        screen: 'unlock',
        action: 'retry',
        safePayload: { unexpected: false },
      });
      setRetryError(GENERIC_ERROR_COPY);
    } finally {
      setRetrying(false);
    }
  }, [gate]);

  const guardedRetry = useSubmitGuard(runRetry);
  const retry = useCallback(async () => {
    try {
      await guardedRetry();
    } catch (error) {
      logApiError(error, {
        api: 'onboarding_gate',
        flow: FLOW,
        screen: 'unlock',
        action: 'retry_unexpected',
        safePayload: { unexpected: true },
      });
      setRetryError(GENERIC_ERROR_COPY);
    }
  }, [guardedRetry]);

  return {
    loading: !userHydrated || gate.loading,
    error: retryError ?? gate.error,
    retrying,
    retry,
  };
}
