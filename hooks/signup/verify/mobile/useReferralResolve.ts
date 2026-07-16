import { useEffect, useState } from 'react';

import { useReferralOffer } from '@/api/queries/rewards/useReferralOffer';
import { useResolveReferrer } from '@/api/queries/rewards/useResolveReferrer';
import type { ReferralOffer } from '@/api/types/rewards.types';
import { logApiError } from '@/lib/observability';

const FLOW = 'signup_mobile_verify';
const DEBOUNCE_MS = 400;
/** Codes shorter than this are still being typed — don't resolve yet. */
const MIN_CODE_LENGTH = 4;

export interface UseReferralResolve {
  /** Referrer display name once the code resolves to a valid referrer. */
  referrerName: string | null;
  /** Whether the (debounced) code is a real, redeemable referral. */
  valid: boolean;
  /** Offer attached to the code, if any. */
  offer: ReferralOffer | null;
  /** True while resolving the referrer or fetching its offer. */
  resolving: boolean;
  /** Set when the code resolved but is not a valid referral. */
  invalidCode: boolean;
}

/**
 * Resolves a referral code → referrer name + offer, debounced so we don't fire
 * a request on every keystroke. Backed by MOCK APIs (see api/mocks/). Failures
 * are logged to PostHog and surface as "not resolved" rather than blocking the
 * user — the referral is optional to signup.
 */
export function useReferralResolve(
  referralCode: string | null | undefined,
): UseReferralResolve {
  const trimmed = referralCode?.trim() ?? '';
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const eligible = trimmed.length >= MIN_CODE_LENGTH ? trimmed : '';
    const timer = setTimeout(() => setDebounced(eligible), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const referrer = useResolveReferrer(debounced);
  const valid = referrer.data?.valid ?? false;
  const offerQuery = useReferralOffer(debounced, valid);

  useEffect(() => {
    if (referrer.error) {
      logApiError(referrer.error, {
        api: 'rewards/referrer',
        flow: FLOW,
        screen: 'mobile',
        action: 'resolve_referrer',
        safePayload: { mocked: true },
      });
    }
  }, [referrer.error]);

  useEffect(() => {
    if (offerQuery.error) {
      logApiError(offerQuery.error, {
        api: 'rewards/offer',
        flow: FLOW,
        screen: 'mobile',
        action: 'fetch_offer',
        safePayload: { mocked: true },
      });
    }
  }, [offerQuery.error]);

  const hasResult = debounced.length > 0 && !referrer.isFetching;

  return {
    referrerName: valid ? (referrer.data?.referrerName ?? null) : null,
    valid,
    offer: valid ? (offerQuery.data?.offer ?? null) : null,
    resolving: referrer.isFetching || (valid && offerQuery.isFetching),
    invalidCode: hasResult && referrer.data ? !valid : false,
  };
}
