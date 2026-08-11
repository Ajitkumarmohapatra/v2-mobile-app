import { getOffersApi } from '@/api/services/lamf/offer.service';
import { useQuery } from '@tanstack/react-query';

export const OFFER_QUERY_KEYS = {
  all: ['lamf', 'offer'] as const,
  list: ['lamf', 'offer', 'list'] as const,
};

export function useOffersQuery(options?: {
  enabled?: boolean;
  refetchOnMount?: boolean | 'always';
}) {
  return useQuery({
    queryKey: OFFER_QUERY_KEYS.list,
    queryFn: ({ signal }) => getOffersApi({ signal }),
    enabled: options?.enabled ?? true,
    refetchOnMount: options?.refetchOnMount,
  });
}
