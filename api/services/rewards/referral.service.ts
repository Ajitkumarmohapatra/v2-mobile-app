import { apiRequest } from '@/api/client';
import { ApiError } from '@/api/errors';
import type { ResolveReferrerResponse } from '@/api/types/rewards.types';

const REFERRER_PATH = '/api/v1/referrals/referrer';

export function canonicalReferralCode(
  referralCode: string | null | undefined,
): string {
  return referralCode?.trim().toUpperCase() ?? '';
}

export function resolveReferrerApi(
  referralCode: string,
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
    { requiresAuth: false },
  );
}
