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
  BankAccountResponseDto,
  BankVerificationStatus,
  BankVerificationStatusResponseDto,
  BasicDetailsDto,
  CreateBankAccountDto,
  UpdateBankAccountDto,
  UpdateUserDto,
  User,
} from '@/api/types/user.types';
import {
  commitGuardedBankRowResponse,
  commitGuardedFullUserResponse,
  resolveUserProfileQueryEnabled,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import {
  isTerminalBankVerification,
  shouldPollBankVerification,
} from '@/lib/wealth/bank-verification-status';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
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

export interface UserProfileQueryOptions {
  enabled?: boolean;
  retry?: boolean | number;
}

export interface UserBankAccountsQueryOptions {
  refetchInterval?: number | false;
  retry?: boolean | number;
}

const currentOwnerMatches = (guard: OnboardingOwnerGuard): boolean => {
  const current = useOnboardingBootstrapStore.getState().captureOwnerGuard();
  return Boolean(
    current &&
    current.ownerUserId === guard.ownerUserId &&
    current.ownerGeneration === guard.ownerGeneration,
  );
};

const supersededResponse = (): Error => {
  const error = new Error('Onboarding response owner was superseded');
  error.name = 'OnboardingResponseSupersededError';
  return error;
};

async function getAndApplyUserProfile(
  id: string,
  signal: AbortSignal,
  expectedGuard?: OnboardingOwnerGuard,
): Promise<User> {
  const store = useOnboardingBootstrapStore.getState();
  const ownerGuard = store.captureOwnerGuard();
  const ownerGeneration = store.ownerGeneration;
  const fetchGuard = store.captureFetchGuard('profile');
  if (
    (ownerGuard && ownerGuard.ownerUserId !== id) ||
    (expectedGuard &&
      (!ownerGuard ||
        ownerGuard.ownerUserId !== expectedGuard.ownerUserId ||
        ownerGuard.ownerGeneration !== expectedGuard.ownerGeneration))
  ) {
    throw supersededResponse();
  }
  const user = await getUserApi(id, { signal });
  if (ownerGuard) {
    if (
      !currentOwnerMatches(ownerGuard) ||
      !useOnboardingBootstrapStore
        .getState()
        .applyProfileFetch(fetchGuard, user)
    ) {
      throw supersededResponse();
    }
  } else {
    const currentStore = useOnboardingBootstrapStore.getState();
    const currentGuard = currentStore.captureOwnerGuard();
    if (
      useUserStore.getState().user?.id !== id ||
      (currentStore.ownerGeneration !== ownerGeneration &&
        currentGuard?.ownerUserId !== id)
    ) {
      throw supersededResponse();
    }
    if (
      currentGuard?.ownerUserId === id &&
      !currentStore.applyProfileMutation(currentGuard, user)
    ) {
      throw supersededResponse();
    }
  }
  useUserStore.getState().setUser(user);
  return user;
}

export function useGetUserQuery(
  id: string | undefined,
  options?: UserProfileQueryOptions,
) {
  return useQuery({
    queryKey: USERS_QUERY_KEYS.detail(id!),
    queryFn: ({ signal }) => getAndApplyUserProfile(id!, signal),
    enabled: resolveUserProfileQueryEnabled(id, options?.enabled ?? true),
    retry: options?.retry,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });
}

export async function reconcileUserProfile(
  queryClient: QueryClient,
  userId: string,
  ownerGuard: OnboardingOwnerGuard,
): Promise<User> {
  if (!currentOwnerMatches(ownerGuard) || ownerGuard.ownerUserId !== userId) {
    throw supersededResponse();
  }
  await queryClient.cancelQueries({
    queryKey: USERS_QUERY_KEYS.detail(userId),
    exact: true,
  });
  return queryClient.fetchQuery({
    queryKey: USERS_QUERY_KEYS.detail(userId),
    queryFn: ({ signal }) => getAndApplyUserProfile(userId, signal, ownerGuard),
    retry: false,
    staleTime: 0,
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
  options?: UserBankAccountsQueryOptions,
) {
  return useQuery({
    queryKey: userId
      ? USERS_QUERY_KEYS.bankAccounts(userId)
      : (['users', 'bank-accounts', 'none'] as const),
    queryFn: async ({ signal }) => {
      const store = useOnboardingBootstrapStore.getState();
      const ownerGuard = store.captureOwnerGuard();
      const fetchGuard = store.captureFetchGuard('banks');
      const ownerGeneration = store.ownerGeneration;
      if (ownerGuard && ownerGuard.ownerUserId !== userId) {
        throw supersededResponse();
      }
      const banks = await getUserBankAccountsApi(userId!, { signal });
      if (ownerGuard) {
        if (
          !currentOwnerMatches(ownerGuard) ||
          !useOnboardingBootstrapStore
            .getState()
            .applyBanksFetch(fetchGuard, banks)
        ) {
          throw supersededResponse();
        }
      } else {
        const currentStore = useOnboardingBootstrapStore.getState();
        const currentGuard = currentStore.captureOwnerGuard();
        if (
          useUserStore.getState().user?.id !== userId ||
          (currentStore.ownerGeneration !== ownerGeneration &&
            currentGuard?.ownerUserId !== userId)
        ) {
          throw supersededResponse();
        }
        if (
          currentGuard?.ownerUserId === userId &&
          !currentStore.applyBanksMutation(currentGuard, banks)
        ) {
          throw supersededResponse();
        }
      }
      return banks;
    },
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
    refetchInterval: options?.refetchInterval ?? false,
    retry: options?.retry,
  });
}

export async function reconcileUserBankAccounts(
  queryClient: QueryClient,
  userId: string,
  ownerGuard: OnboardingOwnerGuard,
): Promise<BankAccountResponseDto[]> {
  if (!currentOwnerMatches(ownerGuard) || ownerGuard.ownerUserId !== userId) {
    throw supersededResponse();
  }
  await queryClient.cancelQueries({
    queryKey: USERS_QUERY_KEYS.bankAccounts(userId),
    exact: true,
  });
  return queryClient.fetchQuery({
    queryKey: USERS_QUERY_KEYS.bankAccounts(userId),
    queryFn: async ({ signal }) => {
      const store = useOnboardingBootstrapStore.getState();
      const fetchGuard = store.captureFetchGuard('banks');
      if (!currentOwnerMatches(ownerGuard)) throw supersededResponse();
      const banks = await getUserBankAccountsApi(userId, { signal });
      if (
        !currentOwnerMatches(ownerGuard) ||
        !useOnboardingBootstrapStore
          .getState()
          .applyBanksFetch(fetchGuard, banks)
      ) {
        throw supersededResponse();
      }
      return banks;
    },
    retry: false,
    staleTime: 0,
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

const captureMutationOwner = (userId: string): OnboardingOwnerGuard => {
  const guard = useOnboardingBootstrapStore.getState().captureOwnerGuard();
  if (!guard || guard.ownerUserId !== userId) throw supersededResponse();
  return guard;
};

export function useUpdateUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateUserDto }) =>
      updateUserApi(id, data),
    onMutate: async ({ id }) => {
      const guard = captureMutationOwner(id);
      await queryClient.cancelQueries({
        queryKey: USERS_QUERY_KEYS.detail(id),
        exact: true,
      });
      if (!currentOwnerMatches(guard)) throw supersededResponse();
      return { guard };
    },
    onSuccess: (updatedUser, { id, data }, context) => {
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
      if (updatedUser && context?.guard) {
        const accepted = commitGuardedFullUserResponse(
          { guard: context.guard, user: updatedUser },
          {
            isOwnerCurrent: currentOwnerMatches,
            applyCheckpoint: (guard, user) =>
              useOnboardingBootstrapStore
                .getState()
                .applyProfileMutation(guard, user),
            setExactQuery: (userId, user) =>
              queryClient.setQueryData(USERS_QUERY_KEYS.detail(userId), user),
            setUser: (user) => useUserStore.getState().setUser(user),
          },
        );
        if (!accepted) throw supersededResponse();
      }
    },
  });
}

export function useInitiateBankFetchMutation(userId?: string) {
  return useMutation({
    mutationFn: initiateBankFetchApi,
    onMutate: () => {
      if (!userId) throw supersededResponse();
      return { guard: captureMutationOwner(userId) };
    },
    onSuccess: (_result, _variables, context) => {
      if (!context?.guard || !currentOwnerMatches(context.guard)) {
        throw supersededResponse();
      }
    },
  });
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
    onMutate: async () => {
      if (!userId) throw supersededResponse();
      const guard = captureMutationOwner(userId);
      await queryClient.cancelQueries({
        queryKey: USERS_QUERY_KEYS.detail(userId),
        exact: true,
      });
      if (!currentOwnerMatches(guard)) throw supersededResponse();
      return { guard };
    },
    onSuccess: (_result, _variables, context) => {
      if (!context?.guard || !currentOwnerMatches(context.guard)) {
        throw supersededResponse();
      }
    },
  });
}

export function useVerifyPanMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: verifyPanApi,
    onMutate: async () => {
      if (!userId) throw supersededResponse();
      const guard = captureMutationOwner(userId);
      await queryClient.cancelQueries({
        queryKey: USERS_QUERY_KEYS.detail(userId),
        exact: true,
      });
      if (!currentOwnerMatches(guard)) throw supersededResponse();
      return { guard };
    },
    onSuccess: (_result, _variables, context) => {
      if (!context?.guard || !currentOwnerMatches(context.guard)) {
        throw supersededResponse();
      }
      logAnalyticsEvent('USER_PAN_VERIFIED');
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
    onMutate: async () => {
      if (!userId) throw supersededResponse();
      const guard = captureMutationOwner(userId);
      await queryClient.cancelQueries({
        queryKey: USERS_QUERY_KEYS.bankAccounts(userId),
        exact: true,
      });
      if (!currentOwnerMatches(guard)) throw supersededResponse();
      return {
        guard,
        existingList: queryClient.getQueryData<BankAccountResponseDto[]>(
          USERS_QUERY_KEYS.bankAccounts(userId),
        ),
      };
    },
    onSuccess: (row, { bankAccountId }, context) => {
      logAnalyticsEvent('USER_BANK_ACCOUNT_UPDATED', {
        bank_account_id_present: Boolean(bankAccountId),
      });
      queryClient.invalidateQueries({
        queryKey: USERS_QUERY_KEYS.bankVerificationStatus(bankAccountId),
        exact: true,
      });
      if (context?.guard) {
        const accepted = commitGuardedBankRowResponse(
          {
            guard: context.guard,
            row,
            existingList: context.existingList,
            mode: 'update',
          },
          {
            isOwnerCurrent: currentOwnerMatches,
            applyExactBanks: (guard, banks) =>
              useOnboardingBootstrapStore
                .getState()
                .applyBanksMutation(guard, banks),
            markKnownPositive: (guard) =>
              useOnboardingBootstrapStore
                .getState()
                .markBankAccountKnownPositive(guard),
            setExactQuery: (id, banks) =>
              queryClient.setQueryData(
                USERS_QUERY_KEYS.bankAccounts(id),
                banks,
              ),
          },
        );
        if (!accepted) throw supersededResponse();
      }
    },
  });
}

export function useCreateBankAccountMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreateBankAccountDto }) =>
      createBankAccountApi(id, data),
    onMutate: async ({ id }) => {
      const guard = captureMutationOwner(id);
      await queryClient.cancelQueries({
        queryKey: USERS_QUERY_KEYS.bankAccounts(id),
        exact: true,
      });
      if (!currentOwnerMatches(guard)) throw supersededResponse();
      return {
        guard,
        existingList: queryClient.getQueryData<BankAccountResponseDto[]>(
          USERS_QUERY_KEYS.bankAccounts(id),
        ),
      };
    },
    onSuccess: (row, { id }, context) => {
      logAnalyticsEvent('USER_BANK_ACCOUNT_CREATED', {
        user_id_present: Boolean(id),
      });
      if (context?.guard) {
        const accepted = commitGuardedBankRowResponse(
          {
            guard: context.guard,
            row,
            existingList: context.existingList,
            mode: 'create',
          },
          {
            isOwnerCurrent: currentOwnerMatches,
            applyExactBanks: (guard, banks) =>
              useOnboardingBootstrapStore
                .getState()
                .applyBanksMutation(guard, banks),
            markKnownPositive: (guard) =>
              useOnboardingBootstrapStore
                .getState()
                .markBankAccountKnownPositive(guard),
            setExactQuery: (ownerUserId, banks) =>
              queryClient.setQueryData(
                USERS_QUERY_KEYS.bankAccounts(ownerUserId),
                banks,
              ),
          },
        );
        if (!accepted) throw supersededResponse();
      }
    },
  });
}
