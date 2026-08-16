import type { SignupProductInterest } from '@/lib/signup/intent';
import {
  selectOnboardingProductInterest,
  useOnboardingBootstrapStore,
} from '@/store/onboarding';
import { useUserStore } from '@/store/user';

/**
 * The matching authenticated owner's normalized checkpoint answer. Missing or
 * owner-mismatched truth stays undefined; this helper never adopts the raw lead
 * store or fabricates an `invest` default.
 */
export function useSignupProductInterest(): SignupProductInterest | undefined {
  const ownerUserId = useUserStore((state) => state.user?.id);
  return useOnboardingBootstrapStore((state) =>
    selectOnboardingProductInterest(state, ownerUserId),
  );
}
