import type { SignupProductInterest } from '@/lib/signup/intent';
import { useLeadStore, useOnboardingStore } from '@/store/onboarding';

/**
 * Which product this user is here for, from the two places that can say.
 *
 * The lead is the server's answer and the onboarding store is the one the user
 * just gave; either naming `lamf` is enough, because nothing else writes it and
 * a user who picked borrow has no SIP to be routed into. Anything else — no
 * answer yet, an unreadable lead — reads as `invest`, which is the flow that
 * carries its own order id and therefore needs no assumption made for it.
 */
export function useSignupProductInterest(): SignupProductInterest {
  const leadProductInterest = useLeadStore(
    (state) => state.currentLead?.productInterest,
  );
  const localProductInterest = useOnboardingStore(
    (state) => state.productInterest,
  );
  return leadProductInterest === 'lamf' || localProductInterest === 'lamf'
    ? 'lamf'
    : 'invest';
}
