import { useCallback, useEffect, useRef, useState } from 'react';

import { router } from 'expo-router';

import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { useUpdateLeadProductInterest } from '@/api/queries/lead/useUpdateLeadProductInterest';
import type { IntentFlow } from '@/components/app/signup/intent/intent-card';
import { useSubmitGuard } from '@/hooks/shared';
import { useOnboardingGate } from '@/hooks/signup/useOnboardingGate';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { AppRoute, href } from '@/lib/routes';
import {
  getIntentNextRoute,
  intentToProductInterest,
  productInterestToIntent,
  type SignupProductInterest,
} from '@/lib/signup/intent';
import { useLeadStore, useOnboardingStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';

const FLOW = 'signup_intent';
const SESSION_EXPIRED_COPY = 'Session expired. Please sign in again.';
const SAVE_FAILED_COPY = "We couldn't save your choice. Please try again.";

export interface UseIntentSelection {
  intent: IntentFlow;
  setIntent: (flow: IntentFlow) => void;
  error: string | undefined;
  hydrating: boolean;
  canContinue: boolean;
  /** True while persisting the choice; keeps the CTA in a single loading state. */
  loading: boolean;
  continue: () => Promise<void>;
  retry: () => Promise<void>;
}

/**
 * Signup intent step. Owns the selected intent, product-interest persistence,
 * analytics, and routing to the first step of the selected flow.
 */
export function useIntentSelection(
  savedProductInterest: SignupProductInterest | null = null,
): UseIntentSelection {
  const [intent, setIntentState] = useState<IntentFlow>(() =>
    savedProductInterest
      ? productInterestToIntent(savedProductInterest)
      : 'save',
  );
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [retrying, setRetrying] = useState(false);

  const persistProductInterest = useOnboardingStore(
    (s) => s.setProductInterest,
  );
  const onboardingHydrated = useOnboardingStore((s) => s._hasHydrated);
  const userHydrated = useUserStore((s) => s._hasHydrated);
  const userId = useUserStore((s) => s.user?.id ?? null);
  const updateProductInterest = useUpdateLeadProductInterest();
  const gate = useOnboardingGate();
  const navigated = useRef(false);

  const hydrating = !onboardingHydrated || !userHydrated || gate.loading;

  useEffect(() => {
    if (hydrating || userId || navigated.current) return;
    navigated.current = true;
    router.replace(href(AppRoute.SignupVerifyMobile));
  }, [hydrating, userId]);

  useEffect(() => {
    if (hydrating || gate.error || !userId || navigated.current) return;
    if (!gate.step || gate.step === 'intent' || !gate.route) return;
    navigated.current = true;
    router.replace(gate.route);
  }, [gate.error, gate.route, gate.step, hydrating, userId]);

  const setIntent = useCallback(
    (flow: IntentFlow) => {
      if (updateProductInterest.isPending) return;
      setSubmitError(undefined);
      setIntentState(flow);
      logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INTENT_OPTION_SELECTED, {
        is_borrow: flow === 'borrow',
      });
    },
    [updateProductInterest.isPending],
  );

  const runSubmit = useCallback(async () => {
    setSubmitError(undefined);
    if (gate.error || hydrating) return;

    if (!userId) {
      setSubmitError(SESSION_EXPIRED_COPY);
      return;
    }

    const productInterest = intentToProductInterest(intent);
    const lead = useLeadStore.getState().currentLead;
    const mobile = lead?.mobile || useUserStore.getState().user?.mobile;

    if (!mobile) {
      setSubmitError(SESSION_EXPIRED_COPY);
      return;
    }

    logEvent(ANALYTICS_EVENT_NAMES.SIGNUP_INTENT_CONTINUE, {
      is_borrow: intent === 'borrow',
    });

    try {
      await updateProductInterest.mutateAsync({
        mobile,
        productInterest,
      });
    } catch (err) {
      logApiError(err, {
        api: 'leads/product-interest',
        flow: FLOW,
        screen: 'intent',
        action: 'update_product_interest',
        safePayload: {
          has_lead: Boolean(lead),
        },
      });
      setSubmitError(
        errorCopy(err, {
          api: 'leads/product-interest',
          fallback: SAVE_FAILED_COPY,
        }),
      );
      return;
    }

    navigated.current = true;
    persistProductInterest(productInterest);
    router.replace(getIntentNextRoute(productInterest));
  }, [
    gate.error,
    hydrating,
    intent,
    persistProductInterest,
    updateProductInterest,
    userId,
  ]);

  const guardedSubmit = useSubmitGuard(runSubmit);
  const guardedGateRetry = useSubmitGuard(gate.retry);

  const retryGate = useCallback(async () => {
    setSubmitError(undefined);
    setRetrying(true);
    try {
      await guardedGateRetry();
    } finally {
      setRetrying(false);
    }
  }, [guardedGateRetry]);

  const runSafely = useCallback(
    async (action: () => Promise<unknown>, actionName: string) => {
      try {
        await action();
      } catch (err) {
        logApiError(err, {
          api:
            actionName === 'retry_gate'
              ? 'onboarding_gate'
              : 'leads/product-interest',
          flow: FLOW,
          screen: 'intent',
          action: actionName,
          safePayload: { unexpected: true },
        });
        setSubmitError(SAVE_FAILED_COPY);
      }
    },
    [],
  );

  const submit = useCallback(
    () => runSafely(() => guardedSubmit(), 'update_product_interest'),
    [guardedSubmit, runSafely],
  );

  const retry = useCallback(
    () => (gate.error ? runSafely(retryGate, 'retry_gate') : submit()),
    [gate.error, retryGate, runSafely, submit],
  );

  const loading = gate.loading || retrying || updateProductInterest.isPending;

  return {
    intent,
    setIntent,
    error: submitError ?? gate.error,
    hydrating,
    canContinue: Boolean(userId) && !loading && !gate.error,
    loading,
    continue: submit,
    retry,
  };
}
