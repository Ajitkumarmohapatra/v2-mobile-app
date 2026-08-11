import { getServiceabilityApi } from '@/api/services/lamf/serviceability.service';
import { useQuery } from '@tanstack/react-query';

export const SERVICEABILITY_QUERY_KEYS = {
  all: ['serviceability'] as const,
};

export function useServiceabilityQuery() {
  return useQuery({
    queryKey: SERVICEABILITY_QUERY_KEYS.all,
    queryFn: ({ signal }) => getServiceabilityApi({ signal }),
    // Serviceability status doesn't change rapidly, caching for 5 mins is usually safe
    staleTime: 1000 * 60 * 5,
    // You can add select to easily transform data if needed
    // select: (data) => {
    //   // For example, easily checking if ANY lender is serviceable
    //   const isAnyServiceable = data.dsp.isServiceable || data.bajaj.isServiceable || data.gromo.isServiceable;
    //   return { ...data, isAnyServiceable };
    // }
  });
}
