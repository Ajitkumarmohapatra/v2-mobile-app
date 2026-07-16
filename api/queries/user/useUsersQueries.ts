import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import {
  createBankAccountApi,
  getBankAccountVerificationStatusApi,
  getBankFetchStatusApi,
  getPanFromMobileApi,
  getUserApi,
  getUserBankAccountsApi,
  initiateBankFetchApi,
  populateUserDetailsApi,
  submitBasicDetailsApi,
  updateUserApi,
  verifyPanApi,
} from '@/api/services/users.service';
import type {
  BankVerificationStatusResponseDto,
  BasicDetailsDto,
  CreateBankAccountDto,
  UpdateUserDto,
} from '@/api/types/user.types';
import type { UseQueryResult } from '@tanstack/react-query';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const USERS_QUERY_KEYS = {
  all: ['users'] as const,
  detail: (id: string) => [...USERS_QUERY_KEYS.all, id] as const,
  bankAccounts: (userId: string) =>
    [...USERS_QUERY_KEYS.all, userId, 'bank-accounts'] as const,
  bankVerificationStatus: (bankAccountId: string | null | undefined) =>
    bankAccountId
      ? ([
          ...USERS_QUERY_KEYS.all,
          'bank-accounts',
          bankAccountId,
          'verification-status',
        ] as const)
      : ([
          ...USERS_QUERY_KEYS.all,
          'bank-accounts',
          'verification-status',
          'none',
        ] as const),
};

export interface BankVerificationStatusQueryOptions {
  enabled?: boolean;
  refetchInterval?: number | false;
  retry?: boolean | number;
  staleTime?: number;
}

// --- QUERIES ---

export function useGetUserQuery(id: string | undefined) {
  return useQuery({
    queryKey: USERS_QUERY_KEYS.detail(id!),
    queryFn: () => getUserApi(id!),
    enabled: !!id, // Only fetch if ID is provided
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });
}

export function useGetUserBankAccountsQuery(userId: string | undefined) {
  return useQuery({
    queryKey: userId
      ? USERS_QUERY_KEYS.bankAccounts(userId)
      : (['users', 'bank-accounts', 'none'] as const),
    queryFn: () => getUserBankAccountsApi(userId!),
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
  });
}

export function useBankFetchStatusQuery(options?: {
  enabled?: boolean;
  refetchInterval?: number | false;
}) {
  return useQuery({
    queryKey: [...USERS_QUERY_KEYS.all, 'bank-fetch-status'],
    queryFn: getBankFetchStatusApi,
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval,
    retry: false,
    staleTime: 0,
  });
}

export function useGetBankAccountVerificationStatusQuery(
  bankAccountId: string | undefined,
  options?: BankVerificationStatusQueryOptions,
): UseQueryResult<BankVerificationStatusResponseDto> {
  return useQuery<BankVerificationStatusResponseDto>({
    queryKey: USERS_QUERY_KEYS.bankVerificationStatus(bankAccountId),
    queryFn: () => getBankAccountVerificationStatusApi(bankAccountId!),
    enabled: (options?.enabled ?? true) && Boolean(bankAccountId),
    refetchInterval: options?.refetchInterval,
    retry: options?.retry ?? false,
    staleTime: options?.staleTime ?? 0,
  });
}

// --- MUTATIONS ---

export function useUpdateUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateUserDto }) =>
      updateUserApi(id, data),
    onSuccess: (updatedUser, { id, data }) => {
      logAnalyticsEvent('USER_PROFILE_UPDATED', {
        user_id_present: Boolean(id),
        fields_count: Object.keys(data).length,
      });
      if (
        data.houseNo ||
        data.addressLine1 ||
        data.pincode ||
        data.areaLocality ||
        data.landmark
      ) {
        logAnalyticsEvent('USER_ADDRESS_UPDATED', {
          user_id_present: Boolean(id),
        });
      }
      if (updatedUser) {
        queryClient.setQueryData(USERS_QUERY_KEYS.detail(id), updatedUser);
      }
    },
  });
}

export function useInitiateBankFetchMutation() {
  return useMutation({ mutationFn: initiateBankFetchApi });
}

export function useSubmitBasicDetailsMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: BasicDetailsDto) => submitBasicDetailsApi(data),
    onSuccess: () => {
      logAnalyticsEvent('USER_BASIC_DETAILS_SUBMITTED', {
        user_id_present: Boolean(userId),
      });
      if (userId) {
        queryClient.invalidateQueries({
          queryKey: USERS_QUERY_KEYS.detail(userId),
        });
      }
    },
  });
}

export function useGetPanFromMobileMutation() {
  return useMutation({
    mutationFn: (mobile: string) => getPanFromMobileApi(mobile),
  });
}

export function usePopulateUserDetailsMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: populateUserDetailsApi,
    onSuccess: () => {
      if (userId) {
        queryClient.invalidateQueries({
          queryKey: USERS_QUERY_KEYS.detail(userId),
        });
      }
    },
  });
}

export function useVerifyPanMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: verifyPanApi,
    onSuccess: () => {
      logAnalyticsEvent('USER_PAN_VERIFIED');
      if (userId) {
        queryClient.invalidateQueries({
          queryKey: USERS_QUERY_KEYS.detail(userId),
        });
      }
    },
  });
}

export function useCreateBankAccountMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreateBankAccountDto }) =>
      createBankAccountApi(id, data),
    onSuccess: (_data, { id }) => {
      logAnalyticsEvent('USER_BANK_ACCOUNT_CREATED', {
        user_id_present: Boolean(id),
      });
      queryClient.invalidateQueries({
        queryKey: USERS_QUERY_KEYS.bankAccounts(id),
      });
      if (userId) {
        queryClient.invalidateQueries({
          queryKey: USERS_QUERY_KEYS.detail(userId),
        });
      }
    },
  });
}
