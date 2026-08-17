import { LAMF_QUERY_KEYS } from '@/api/queries/lamf/lamf-query-keys';
import { getOffersApi } from '@/api/services/lamf/offer.service';
import { useQuery } from '@tanstack/react-query';

/** @deprecated Read `LAMF_QUERY_KEYS` instead — one key module per domain. */
export const OFFER_QUERY_KEYS = {
  all: ['lamf', 'offer'] as const,
  list: LAMF_QUERY_KEYS.offers,
};

export function useOffersQuery(options?: {
  enabled?: boolean;
  refetchOnMount?: boolean | 'always';
}) {
  return useQuery({
    queryKey: LAMF_QUERY_KEYS.offers,
    queryFn: ({ signal }) => getOffersApi({ signal }),
    enabled: options?.enabled ?? true,
    refetchOnMount: options?.refetchOnMount,
  });
}
