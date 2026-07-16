import { resolveReferrerApi } from '@/api/services/rewards';
import { useQuery } from '@tanstack/react-query';

/**
 * Resolve a referrer name + validity for a referral code.
 * ⚠️ Backed by a MOCK until `GET /rewards/referrer` ships (see api/mocks/).
 */
export const useResolveReferrer = (referralCode: string | null | undefined) => {
  const code = referralCode?.trim() ?? '';
  return useQuery({
    queryKey: ['rewards', 'referrer', code.toUpperCase()],
    queryFn: () => resolveReferrerApi(code),
    enabled: code.length > 0,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
};
