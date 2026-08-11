import { apiRequest } from '@/api/client';
import { ApiError } from '@/api/errors';
import type { ResolveReferrerResponse } from '@/api/types/rewards.types';

const REFERRER_PATH = '/api/v1/referrals/referrer';

/** Referral codes are short alphanumeric strings. */
export const REFERRAL_CODE_MAX_LENGTH = 6;
export const REFERRAL_CODE_MIN_LENGTH = 3;

/** Strip anything a referral code can't contain and cap the length. */
export function canonicalReferralCode(
  referralCode: string | null | undefined,
): string {
  return (referralCode ?? '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, REFERRAL_CODE_MAX_LENGTH);
}

/** True when the code is long enough to be worth a lookup. */
export function isReferralCodeLookupReady(
  referralCode: string | null | undefined,
): boolean {
  return canonicalReferralCode(referralCode).length >= REFERRAL_CODE_MIN_LENGTH;
}

export function resolveReferrerApi(
  referralCode: string,
  signal?: AbortSignal,
): Promise<ResolveReferrerResponse> {
  const code = canonicalReferralCode(referralCode);

  if (!code) {
    return Promise.reject(
      new ApiError(
        'Referral code is required.',
        400,
        undefined,
        'INVALID_REFERRAL_CODE',
      ),
    );
  }

  return apiRequest<ResolveReferrerResponse>(
    `${REFERRER_PATH}?referral-code=${encodeURIComponent(code)}`,
    'GET',
    undefined,
    { requiresAuth: false, signal },
  );
}
