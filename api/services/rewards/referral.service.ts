/**
 * Referral resolve + offer service.
 *
 * ⚠️ MOCKED: `GET /rewards/referrer` and `GET /rewards/offer` do not exist in
 * core-server yet. While `USE_MOCK` is true these return canned data from
 * referral.mock.ts. The real `apiRequest` calls are written below and kept in
 * sync with the proposed contract — to switch, set USE_MOCK to false (or remove
 * the guard) once the endpoints ship. See api/mocks/*.md.
 */
import { apiRequest } from '@/api/client';
import type {
  ReferralOfferResponse,
  ResolveReferrerResponse,
} from '@/api/types/rewards.types';
import { getReferralOfferMock, resolveReferrerMock } from './referral.mock';

/** Flip to false once the backend implements the referral endpoints. */
const USE_MOCK = true;

export function resolveReferrerApi(
  referralCode: string,
): Promise<ResolveReferrerResponse> {
  if (USE_MOCK) return resolveReferrerMock(referralCode);
  return apiRequest<ResolveReferrerResponse>(
    `/api/v1/rewards/referrer?referral-code=${encodeURIComponent(referralCode)}`,
    'GET',
    undefined,
    { requiresAuth: false },
  );
}

export function getReferralOfferApi(
  referralCode: string,
): Promise<ReferralOfferResponse> {
  if (USE_MOCK) return getReferralOfferMock(referralCode);
  return apiRequest<ReferralOfferResponse>(
    `/api/v1/rewards/offer?referral-code=${encodeURIComponent(referralCode)}`,
    'GET',
    undefined,
    { requiresAuth: false },
  );
}
