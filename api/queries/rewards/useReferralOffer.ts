import { getReferralOfferApi } from '@/api/services/rewards';
import { useQuery } from '@tanstack/react-query';

/**
 * Fetch the offer tied to a referral code.
 * ⚠️ Backed by a MOCK until `GET /rewards/offer` ships (see api/mocks/).
 *
 * @param enabled Gate the fetch until the code is validated as a real referrer.
 */
export const useReferralOffer = (
  referralCode: string | null | undefined,
  enabled: boolean,
) => {
  const code = referralCode?.trim() ?? '';
  return useQuery({
    queryKey: ['rewards', 'offer', code.toUpperCase()],
    queryFn: () => getReferralOfferApi(code),
    enabled: enabled && code.length > 0,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
};
