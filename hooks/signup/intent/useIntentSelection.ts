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
import {
  amountRouteFromIntent,
  parseSignupEntryParam,
  SIGNUP_ENTRY_PARAM,
} from '@/lib/signup/onboarding-flow';
import { useLeadStore, useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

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
  savedProductInterest: SignupProductInterest | null | undefined = null,
): UseIntentSelection {
  const [intent, setIntentState] = useState<IntentFlow>(() =>
    savedProductInterest
      ? productInterestToIntent(savedProductInterest)
      : 'save',
  );
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [retrying, setRetrying] = useState(false);

  const onboardingHydrated = useOnboardingBootstrapStore((s) => s._hasHydrated);
  const userHydrated = useUserStore((s) => s._hasHydrated);
  const userId = useUserStore((s) => s.user?.id ?? null);
  const updateProductInterest = useUpdateLeadProductInterest();
  const gate = useOnboardingGate();
  const navigated = useRef(false);
  const routeParams = useLocalSearchParams();
  // Back from the amount screen. The interest is answered by then, so the gate
  // resolves to `amount` — without this the redirect below would bounce the
  // user straight back and Back would look broken.
  const revisiting =
    parseSignupEntryParam(
      routeParams[SIGNUP_ENTRY_PARAM] as string | string[] | undefined,
    ) === 'amount';

  const hydrating = !onboardingHydrated || !userHydrated || gate.loading;

  useEffect(() => {
    if (hydrating || userId || navigated.current) return;
    navigated.current = true;
    router.replace(href(AppRoute.SignupVerifyMobile));
  }, [hydrating, userId]);

  useEffect(() => {
    if (hydrating || gate.error || !userId || navigated.current) return;
    if (!gate.step || !gate.route || revisiting) return;
    // This *is* the step the gate is asking for — staying put is the whole
    // point. Redirecting unconditionally is what sent new users past intent.
    if (gate.step === 'intent') return;
    navigated.current = true;
    router.replace(gate.route);
  }, [gate.error, gate.route, gate.step, hydrating, revisiting, userId]);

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
    const expectedOwnerGuard = useOnboardingBootstrapStore
      .getState()
      .ensureOwnerGuard(userId);
    if (!expectedOwnerGuard || expectedOwnerGuard.ownerUserId !== userId) {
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

    // The request may have completed after logout or another user signed in.
    // The generation also catches the same user clearing and reclaiming the
    // snapshot while the request is in flight. A rejected write never navigates.
    const currentOwnerGuard = useOnboardingBootstrapStore
      .getState()
      .captureOwnerGuard();
    if (
      useUserStore.getState().user?.id !== expectedOwnerGuard.ownerUserId ||
      currentOwnerGuard?.ownerUserId !== expectedOwnerGuard.ownerUserId ||
      currentOwnerGuard.ownerGeneration !== expectedOwnerGuard.ownerGeneration
    ) {
      return;
    }
    navigated.current = true;
    const next = getIntentNextRoute(productInterest);
    router.replace(
      // Invest continues to the amount screen, which is still part of the
      // required run — carry the requirement so a refresh there cannot drop it,
      // and the entry marker so that screen's Back returns here.
      productInterest === 'invest' ? amountRouteFromIntent() : next,
    );
  }, [gate.error, hydrating, intent, updateProductInterest, userId]);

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
