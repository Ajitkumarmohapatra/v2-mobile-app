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
  updateBankAccountApi,
  updateUserApi,
  verifyPanApi,
} from '@/api/services/users.service';
import type {
  BankVerificationStatus,
  BankVerificationStatusResponseDto,
  BasicDetailsDto,
  CreateBankAccountDto,
  UpdateBankAccountDto,
  UpdateUserDto,
} from '@/api/types/user.types';
import {
  isTerminalBankVerification,
  shouldPollBankVerification,
} from '@/lib/wealth/bank-verification-status';
import type { UseQueryResult } from '@tanstack/react-query';
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';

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
    queryFn: ({ signal }) => getUserApi(id!, { signal }),
    enabled: !!id, // Only fetch if ID is provided
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });
}

/**
 * @param options.refetchInterval Poll cadence, for the one caller that needs the
 * list as a *signal* rather than as data: the bank row created by core-server's
 * RPD listener is the only proof a ₹1 verification succeeded that does not go
 * through the status endpoint. This route is on `UsersController` (5/min), so
 * anything passed here belongs at or above `USERS_STATUS_POLL_MS` — see
 * `api/poll-intervals.ts`.
 */
export function useGetUserBankAccountsQuery(
  userId: string | undefined,
  options?: { refetchInterval?: number | false },
) {
  return useQuery({
    queryKey: userId
      ? USERS_QUERY_KEYS.bankAccounts(userId)
      : (['users', 'bank-accounts', 'none'] as const),
    queryFn: ({ signal }) => getUserBankAccountsApi(userId!, { signal }),
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
    refetchInterval: options?.refetchInterval ?? false,
  });
}

export function useBankFetchStatusQuery(options?: {
  enabled?: boolean;
  refetchInterval?: number | false;
  transactionId?: string | null;
}) {
  return useQuery({
    queryKey: [
      ...USERS_QUERY_KEYS.all,
      'bank-fetch-status',
      options?.transactionId || 'none',
    ],
    queryFn: ({ signal }) => getBankFetchStatusApi({ signal }),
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
    queryFn: ({ signal }) =>
      getBankAccountVerificationStatusApi(bankAccountId!, { signal }),
    enabled: (options?.enabled ?? true) && Boolean(bankAccountId),
    refetchInterval: options?.refetchInterval,
    retry: options?.retry ?? false,
    staleTime: options?.staleTime ?? 0,
  });
}

export interface BankVerificationStatusEntry {
  status: BankVerificationStatus | null;
  remarks: string | null;
  /** True once a read failed and no status was ever obtained for this account. */
  unreadable: boolean;
}

/**
 * Verification status for several accounts at once, keyed exactly like the
 * single query so both share one cache entry per account.
 *
 * The list screen needs a verdict for *every* account, not only the selected
 * one: a card that cannot say whether an account is verified, still being
 * checked, or rejected is how a failed account ends up silently pre-selected.
 */
export function useBankVerificationStatuses(
  bankAccountIds: readonly string[],
  options?: {
    refetchInterval?: number | false;
    pollingBankAccountId?: string;
    screenFocused?: boolean;
    stalled?: boolean;
  },
): Record<string, BankVerificationStatusEntry> {
  const ids = useMemo(
    () => Array.from(new Set(bankAccountIds.filter(Boolean))).sort(),
    [bankAccountIds],
  );

  const interval = options?.refetchInterval ?? false;

  const results = useQueries({
    queries: ids.map((bankAccountId) => ({
      queryKey: USERS_QUERY_KEYS.bankVerificationStatus(bankAccountId),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getBankAccountVerificationStatusApi(bankAccountId, { signal }),
      // Stop the moment an account reaches a verdict. Polling every unverified
      // account is only affordable because the settled ones drop out — a list
      // with a couple of rejected accounts would otherwise re-ask about them
      // every 2.5s for as long as the screen is open.
      refetchInterval: (query: {
        state: { data?: BankVerificationStatusResponseDto };
      }) =>
        shouldPollBankVerification({
          bankAccountId,
          selectedBankAccountId: options?.pollingBankAccountId ?? '',
          screenFocused: options?.screenFocused ?? true,
          terminal: isTerminalBankVerification(query.state.data?.status),
          stalled: options?.stalled ?? false,
        })
          ? interval
          : false,
      retry: false,
      staleTime: 0,
    })),
  });

  // A joined string, not the results array: `useQueries` returns a new array
  // every render, and a spread dep list would change size as accounts load.
  const snapshot = results
    .map(
      (result) =>
        `${result.data?.status ?? ''}~${result.data?.remarks ?? ''}~${
          result.isError && !result.data ? '1' : ''
        }`,
    )
    .join('|');

  return useMemo(() => {
    const entries = snapshot.split('|');
    const map: Record<string, BankVerificationStatusEntry> = {};
    ids.forEach((id, index) => {
      const [status, remarks, unreadable] = (entries[index] ?? '').split('~');
      map[id] = {
        status: (status || null) as BankVerificationStatus | null,
        remarks: remarks || null,
        unreadable: unreadable === '1',
      };
    });
    return map;
  }, [ids, snapshot]);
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
        // Marked stale, not refetched: the PAN flow — the only caller — reads
        // the refreshed profile itself right after this resolves, and an
        // automatic refetch here just spends a second `/users/:id` call against
        // the same rate-limit bucket.
        queryClient.invalidateQueries({
          queryKey: USERS_QUERY_KEYS.detail(userId),
          refetchType: 'none',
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
        // Same as populate-details: the caller refetches the profile to read
        // `isPanVerified`, so refetching here too would only duplicate it.
        queryClient.invalidateQueries({
          queryKey: USERS_QUERY_KEYS.detail(userId),
          refetchType: 'none',
        });
      }
    },
  });
}

export function useUpdateBankAccountMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      bankAccountId,
      data,
    }: {
      bankAccountId: string;
      data: UpdateBankAccountDto;
    }) => updateBankAccountApi(bankAccountId, data),
    onSuccess: (_data, { bankAccountId }) => {
      logAnalyticsEvent('USER_BANK_ACCOUNT_UPDATED', {
        bank_account_id_present: Boolean(bankAccountId),
      });
      // An edit resets `isVerified` server-side and re-runs verification, so
      // both the list and this account's status are stale the moment it lands.
      queryClient.invalidateQueries({
        queryKey: USERS_QUERY_KEYS.bankVerificationStatus(bankAccountId),
      });
      if (userId) {
        queryClient.invalidateQueries({
          queryKey: USERS_QUERY_KEYS.bankAccounts(userId),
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
