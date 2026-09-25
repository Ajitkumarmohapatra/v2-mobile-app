import { getFaqsBySetApi } from '@/api/services/faq.service';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

export const FAQ_QUERY_KEYS = {
  set: (setKey: string | undefined) => ['faq', 'set', setKey ?? null] as const,
};
const FAQ_SESSION_CACHE_MS = Infinity;

export function useFaqsQuery(setKey: string | undefined, enabled = true) {
  const queryClient = useQueryClient();
  const queryKey = FAQ_QUERY_KEYS.set(setKey);
  const alreadyFailed = queryClient.getQueryState(queryKey)?.status === 'error';
  return useQuery({
    queryKey,
    queryFn: setKey
      ? ({ signal }) => getFaqsBySetApi(setKey, { signal })
      : skipToken,
    enabled: enabled && !!setKey && !alreadyFailed,
    retry: false,
    staleTime: FAQ_SESSION_CACHE_MS,
    gcTime: FAQ_SESSION_CACHE_MS,
    refetchOnReconnect: false,
  });
}
