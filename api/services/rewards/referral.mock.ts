/**
 * MOCK data + resolver for the referral APIs.
 *
 * The real endpoints are NOT implemented (see the .md docs in api/mocks/).
 * This module returns deterministic responses so the signup UI can be built and
 * tested. Delete it — and the mock guard in referral.service.ts — once the
 * backend ships `GET /rewards/referrer` and `GET /rewards/offer`.
 */
import type {
  ReferralOfferResponse,
  ResolveReferrerResponse,
} from '@/api/types/rewards.types';

const NETWORK_DELAY_MS = 350;

/** Known demo codes → referrer + offer. Codes are matched case-insensitively. */
const MOCK_REFERRALS: Record<
  string,
  { referrerName: string; offer: ReferralOfferResponse['offer'] }
> = {
  ABC123: {
    referrerName: 'Rishabh Roy',
    offer: {
      id: 'offer_first_sip_100',
      title: '₹100 on your first SIP',
      description: 'Complete your first SIP and earn ₹100 in rewards.',
      amount: 100,
    },
  },
  BM500: {
    referrerName: 'Ananya Gupta',
    offer: {
      id: 'offer_welcome_500',
      title: '₹500 welcome bonus',
      description: 'Invest ₹5,000 within 30 days to unlock ₹500.',
      amount: 500,
    },
  },
};

const delay = <T>(value: T): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), NETWORK_DELAY_MS));

const normalize = (code: string): string => code.trim().toUpperCase();

export function resolveReferrerMock(
  code: string,
): Promise<ResolveReferrerResponse> {
  const entry = MOCK_REFERRALS[normalize(code)];
  return delay(
    entry
      ? { referrerName: entry.referrerName, valid: true }
      : { referrerName: null, valid: false },
  );
}

export function getReferralOfferMock(
  code: string,
): Promise<ReferralOfferResponse> {
  const entry = MOCK_REFERRALS[normalize(code)];
  return delay({ offer: entry?.offer ?? null });
}
