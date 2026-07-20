import { useMemo } from 'react';

import {
  resolveOnboardingRoute,
  type OnboardingContext,
} from '@/lib/signup/onboarding-flow';
import { useOnboardingStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import type { Href } from 'expo-router';

export interface UseOnboardingRoute {
  /** First step the user has not finished. Null until every store hydrates. */
  route: Href | null;
  /** True while the persisted stores are still loading. */
  hydrating: boolean;
}

/**
 * Resolves the next onboarding step from locally-known state.
 *
 * Every read is from a persisted store, so the answer is only meaningful once
 * all of them have hydrated — acting earlier would send a returning user back
 * to a step they finished weeks ago.
 */
export function useOnboardingRoute(): UseOnboardingRoute {
  const userHydrated = useUserStore((s) => s._hasHydrated);
  const user = useUserStore((s) => s.user);

  const onboardingHydrated = useOnboardingStore((s) => s._hasHydrated);
  const productInterest = useOnboardingStore((s) => s.productInterest);

  const draftHydrated = useInvestmentOrderFlowStore((s) => s._hasHydrated);
  const draft = useInvestmentOrderFlowStore((s) => s.draft);

  const hydrating = !userHydrated || !onboardingHydrated || !draftHydrated;

  // An amount alone is what the invest-amount step produces; the fund and
  // order id arrive with it, so amount is the honest completion signal.
  const hasInvestmentDraft = Boolean(draft && draft.amount > 0);

  const context: OnboardingContext = useMemo(
    () => ({ user, productInterest, hasInvestmentDraft }),
    [hasInvestmentDraft, productInterest, user],
  );

  return {
    route: hydrating ? null : resolveOnboardingRoute(context),
    hydrating,
  };
}
