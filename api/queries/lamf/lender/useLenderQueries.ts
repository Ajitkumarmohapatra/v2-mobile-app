import { LAMF_QUERY_KEYS } from '@/api/queries/lamf/lamf-query-keys';
import { USERS_QUERY_KEYS } from '@/api/queries/user/useUsersQueries';
import {
  assignLenderToUserApi,
  getLenderRedirectionUrlApi,
  getLenderServiceabilityApi,
} from '@/api/services/lamf/lender.service';
import type { AssignLenderDto } from '@/api/types/lamf/lender.types';
import { LenderEnum } from '@/api/types/lamf/lender.types';
import { markStaleThenRecoverActive } from '@/lib/query';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** @deprecated Read `LAMF_QUERY_KEYS` instead — one key module per domain. */
export const LENDER_QUERY_KEYS = {
  all: LAMF_QUERY_KEYS.lender,
  serviceability: LAMF_QUERY_KEYS.lenderServiceability,
  redirection: LAMF_QUERY_KEYS.lenderRedirection,
};

export function useAssignLenderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, ...body }: { userId: string } & AssignLenderDto) =>
      assignLenderToUserApi(userId, body),
    // Assigning a lender writes the user's own record server-side, so the
    // profile and the serviceability verdict are both now stale — and neither
    // is read by the screen that made this call.
    onSuccess: (_data, { userId }) => {
      markStaleThenRecoverActive(
        queryClient,
        [
          USERS_QUERY_KEYS.detail(userId),
          LAMF_QUERY_KEYS.lenderServiceability(userId),
        ],
        {
          context: {
            api: 'lender/assign',
            flow: 'lamf',
            action: 'refresh_after_lender_assign',
          },
        },
      );
    },
  });
}

export function useLenderServiceabilityQuery(userId: string | undefined) {
  return useQuery({
    queryKey: userId
      ? LAMF_QUERY_KEYS.lenderServiceability(userId)
      : (['lender', 'serviceability', 'none'] as const),
    queryFn: ({ signal }) => getLenderServiceabilityApi(userId!, { signal }),
    enabled: !!userId,
    staleTime: 1000 * 60 * 2,
  });
}

export function useLenderRedirectionUrlQuery(
  userId: string | undefined,
  lender: LenderEnum | undefined,
) {
  return useQuery({
    queryKey:
      userId && lender
        ? LAMF_QUERY_KEYS.lenderRedirection(userId, lender)
        : (['lender', 'redirection', 'none'] as const),
    queryFn: ({ signal }) =>
      getLenderRedirectionUrlApi(userId!, lender!, { signal }),
    enabled: !!userId && !!lender,
    retry: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });
}
