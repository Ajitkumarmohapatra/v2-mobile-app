import { useInvestmentOrderQuery } from './useWealthQueries';

export function useSipDetails(sipId: string, options?: { enabled?: boolean }) {
  return useInvestmentOrderQuery(sipId, options);
}
