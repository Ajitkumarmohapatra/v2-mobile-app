import { useCallback, useState } from 'react';

import { router } from 'expo-router';

import { logEvent } from '@/analytics/analytics';
import { useUpdateUserProductInterest } from '@/api/queries/user/useUpdateUserProductInterest';
import type { IntentFlow } from '@/components/app/signup/intent/intent-card';
import { logApiError } from '@/lib/observability';
import {
  getIntentNextRoute,
  intentToProductInterest,
} from '@/lib/signup/intent';
import { useOnboardingStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';

const FLOW = 'signup_intent';

export interface UseIntentSelection {
  intent: IntentFlow;
  setIntent: (flow: IntentFlow) => void;
  /** True while persisting the choice; keeps the CTA in a single loading state. */
  submitting: boolean;
  continue: () => Promise<void>;
}

/**
 * Signup intent step. Owns the selected intent, product-interest persistence,
 * analytics, and routing to the first step of the selected flow.
 */
export function useIntentSelection(
  initialIntent: IntentFlow = 'save',
): UseIntentSelection {
  const [intent, setIntent] = useState<IntentFlow>(initialIntent);

  const persistProductInterest = useOnboardingStore(
    (s) => s.setProductInterest,
  );
  const userId = useUserStore((s) => s.user?.id ?? null);
  const updateProductInterest = useUpdateUserProductInterest();

  const submit = useCallback(async () => {
    const productInterest = intentToProductInterest(intent);

    // Local persistence + analytics first — always reliable, never blocks.
    persistProductInterest(productInterest);
    logEvent('SIGNUP_INTENT_SELECTED', {
      intent,
      product_interest: productInterest,
    });

    // Best-effort: persist as the user's productInterest (mocked backend).
    if (userId) {
      try {
        await updateProductInterest.mutateAsync({
          userId,
          productInterest,
        });
      } catch (err) {
        logApiError(err, {
          api: 'users/product-interest',
          flow: FLOW,
          screen: 'intent',
          action: 'update_product_interest',
          safePayload: { product_interest: productInterest, mocked: true },
        });
      }
    }

    // Replace, not push: the intent is persisted, so going back here would
    // land the user on a step the redirect immediately bounces them off.
    router.replace(getIntentNextRoute(productInterest));
  }, [intent, persistProductInterest, updateProductInterest, userId]);

  return {
    intent,
    setIntent,
    submitting: updateProductInterest.isPending,
    continue: submit,
  };
}
