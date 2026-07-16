import { getFundInDepthApi } from '@/api/services/wealth/fund-details.service';
import { useQuery } from '@tanstack/react-query';

/**
 * In-depth details for a single fund by ISIN.
 * ⚠️ Backed by a MOCK until the backend ships it (see api/mocks/).
 */
export const useFundInDepth = (isin: string | null | undefined) => {
  const code = isin?.trim() ?? '';
  return useQuery({
    queryKey: ['wealth', 'fund-in-depth', code],
    queryFn: () => getFundInDepthApi(code),
    enabled: code.length > 0,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
};
