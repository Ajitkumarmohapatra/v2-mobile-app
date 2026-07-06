import { useWealthFundQuery } from './useWealthQueries';

/** Default configured fund from `GET /wealth/funds` (no ISIN sent to the API). */
export function useFundDetails(options?: { enabled?: boolean }) {
  return useWealthFundQuery(undefined, options);
}
