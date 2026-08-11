import { USERS_QUERY_KEYS } from '@/api/queries/user/useUsersQueries';
import {
  assignLenderToUserApi,
  getLenderRedirectionUrlApi,
  getLenderServiceabilityApi,
} from '@/api/services/lamf/lender.service';
import type { AssignLenderDto } from '@/api/types/lamf/lender.types';
import { LenderEnum } from '@/api/types/lamf/lender.types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const LENDER_QUERY_KEYS = {
  all: ['lender'] as const,
  serviceability: (userId: string) =>
    [...LENDER_QUERY_KEYS.all, 'serviceability', userId] as const,
  redirection: (userId: string, lender: LenderEnum) =>
    [...LENDER_QUERY_KEYS.all, 'redirection', userId, lender] as const,
};

export function useAssignLenderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, ...body }: { userId: string } & AssignLenderDto) =>
      assignLenderToUserApi(userId, body),
    onSuccess: (_data, { userId }) => {
      queryClient.invalidateQueries({
        queryKey: USERS_QUERY_KEYS.detail(userId),
      });
      queryClient.invalidateQueries({
        queryKey: LENDER_QUERY_KEYS.serviceability(userId),
      });
    },
  });
}

export function useLenderServiceabilityQuery(userId: string | undefined) {
  return useQuery({
    queryKey: userId
      ? LENDER_QUERY_KEYS.serviceability(userId)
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
        ? LENDER_QUERY_KEYS.redirection(userId, lender)
        : (['lender', 'redirection', 'none'] as const),
    queryFn: ({ signal }) =>
      getLenderRedirectionUrlApi(userId!, lender!, { signal }),
    enabled: !!userId && !!lender,
    retry: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });
}
