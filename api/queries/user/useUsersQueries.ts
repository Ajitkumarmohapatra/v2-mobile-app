import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { DomainEventName } from '@/analytics/domain-events';
import {
  applyBankAccounts,
  applyBankVerificationStatus,
  applyUser,
} from '@/api/queries/user/users-cache';
import { USERS_QUERY_KEYS } from '@/api/queries/user/users-query-keys';
import {
  createBankAccountApi,
  getBankAccountVerificationStatusApi,
  getBankFetchStatusApi,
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
import { markStaleThenRecoverActive } from '@/lib/query';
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

export {
  applyBankVerificationStatus,
  applyUser,
  applyUserPatch,
} from '@/api/queries/user/users-cache';
export { USERS_QUERY_KEYS } from '@/api/queries/user/users-query-keys';

export interface BankVerificationStatusQueryOptions {
  enabled?: boolean;
  refetchInterval?: number | false;
  retry?: boolean | number;
  staleTime?: number;
  /** Owner of the account, so a verdict can reach their bank-list row. */
  ownerUserId?: string | null;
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
  queryClient: QueryClient,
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
  // The checkpoint above decides whether this response may be accepted at all
  // — an ownership question. Once it says yes, the seam is the only thing that
  // writes it, to the query cache and the persisted store together.
  return applyUser(queryClient, user);
}

/** The one definition of `USERS_QUERY_KEYS.detail(id)`. */
export function userProfileQueryOptions(
  queryClient: QueryClient,
  id: string,
  expectedGuard?: OnboardingOwnerGuard,
) {
  return {
    queryKey: USERS_QUERY_KEYS.detail(id),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      getAndApplyUserProfile(queryClient, id, signal, expectedGuard),
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  };
}

export function useGetUserQuery(
  id: string | undefined,
  options?: UserProfileQueryOptions,
) {
  const queryClient = useQueryClient();
  return useQuery({
    ...userProfileQueryOptions(queryClient, id!),
    enabled: resolveUserProfileQueryEnabled(id, options?.enabled ?? true),
    retry: options?.retry,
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
    ...userProfileQueryOptions(queryClient, userId, ownerGuard),
    retry: false,
    staleTime: 0,
  });
}

export function bankAccountsQueryOptions(
  queryClient: QueryClient,
  userId: string,
  expectedGuard?: OnboardingOwnerGuard,
) {
  return {
    queryKey: USERS_QUERY_KEYS.bankAccounts(userId),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const store = useOnboardingBootstrapStore.getState();
      const ownerGuard = expectedGuard ?? store.captureOwnerGuard();
      const fetchGuard = store.captureFetchGuard('banks');
      const ownerGeneration = store.ownerGeneration;
      if (ownerGuard && ownerGuard.ownerUserId !== userId) {
        throw supersededResponse();
      }
      const banks = await getUserBankAccountsApi(userId, { signal });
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
      return applyBankAccounts(queryClient, userId, banks);
    },
    staleTime: 1000 * 60 * 5,
  };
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
  const queryClient = useQueryClient();
  const shared = bankAccountsQueryOptions(queryClient, userId ?? '');
  return useQuery({
    ...shared,
    queryKey: userId
      ? shared.queryKey
      : (['users', 'bank-accounts', 'none'] as const),
    enabled: !!userId,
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
  // The hook's own options, so the reconciliation caches under the same key and
  // publishes through the same seam rather than defining a second reader.
  return queryClient.fetchQuery({
    ...bankAccountsQueryOptions(queryClient, userId, ownerGuard),
    retry: false,
    staleTime: 0,
  });
}

export function useBankFetchStatusQuery(options?: {
  enabled?: boolean;
  refetchInterval?: number | false | (() => number | false);
  transactionId?: string | null;
}) {
  return useQuery({
    queryKey: USERS_QUERY_KEYS.bankFetchStatus(options?.transactionId),
    queryFn: ({ signal }) => getBankFetchStatusApi({ signal }),
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval,
    retry: false,
    staleTime: 0,
  });
}

/**
 * The one definition of `bank-accounts/:id/verification-status`.
 *
 * `ownerUserId` is required because a verdict is not only a status — it is the
 * authority for the `isVerified` column on that account's row in
 * `users/:id/bank-accounts`, which is a different key rendered by different
 * screens. Without it this poll stays what it was: a reader that watches an
 * account become verified and tells nobody.
 */
export function bankVerificationStatusQueryOptions(
  queryClient: QueryClient,
  bankAccountId: string,
  ownerUserId: string | null | undefined,
) {
  return {
    queryKey: USERS_QUERY_KEYS.bankVerificationStatus(bankAccountId),
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      applyBankVerificationStatus(
        queryClient,
        ownerUserId,
        await getBankAccountVerificationStatusApi(bankAccountId, { signal }),
      ),
    staleTime: 0,
  };
}

export function useGetBankAccountVerificationStatusQuery(
  bankAccountId: string | undefined,
  options?: BankVerificationStatusQueryOptions,
): UseQueryResult<BankVerificationStatusResponseDto> {
  const queryClient = useQueryClient();
  const ownerUserId =
    options?.ownerUserId ?? useUserStore.getState().user?.id ?? null;
  const shared = bankVerificationStatusQueryOptions(
    queryClient,
    bankAccountId ?? '',
    ownerUserId,
  );
  return useQuery<BankVerificationStatusResponseDto>({
    ...shared,
    queryKey: USERS_QUERY_KEYS.bankVerificationStatus(bankAccountId),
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
    /** Owner of the accounts, so a verdict can reach their list row. */
    ownerUserId?: string | null;
  },
): Record<string, BankVerificationStatusEntry> {
  const queryClient = useQueryClient();
  const ids = useMemo(
    () => Array.from(new Set(bankAccountIds.filter(Boolean))).sort(),
    [bankAccountIds],
  );

  const interval = options?.refetchInterval ?? false;
  const ownerUserId = options?.ownerUserId ?? null;

  const results = useQueries({
    queries: ids.map((bankAccountId) => ({
      ...bankVerificationStatusQueryOptions(
        queryClient,
        bankAccountId,
        ownerUserId,
      ),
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
      logAnalyticsEvent(DomainEventName.USER_PROFILE_UPDATED, {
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
        logAnalyticsEvent(DomainEventName.USER_ADDRESS_UPDATED, {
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
            // One writer for the profile. `setExactQuery` and `setUser` are
            // the checkpoint's two hooks for the two copies; both now land in
            // the seam, which writes them together and refuses a record older
            // than what is cached — so a slow response cannot undo a newer one.
            setExactQuery: () => {},
            setUser: (user) => {
              applyUser(queryClient, user);
            },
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
      logAnalyticsEvent(DomainEventName.USER_BASIC_DETAILS_SUBMITTED, {
        user_id_present: Boolean(userId),
      });
      if (userId) {
        // No profile in the response — only a reason to re-read one.
        markStaleThenRecoverActive(
          queryClient,
          [USERS_QUERY_KEYS.detail(userId)],
          {
            context: {
              api: 'users/basic-details',
              flow: 'signup_basic_details',
              action: 'refresh_profile',
            },
          },
        );
      }
    },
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
      logAnalyticsEvent(DomainEventName.USER_PAN_VERIFIED);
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
      // Editing an account restarts its ₹1 check server-side, so the previous
      // verdict is no longer about this account number.
      markStaleThenRecoverActive(
        queryClient,
        [USERS_QUERY_KEYS.bankVerificationStatus(bankAccountId)],
        {
          context: {
            api: 'users/bank-accounts/:id/verification-status',
            flow: 'wealth_bank_setup',
            action: 'refresh_verification_status',
          },
        },
      );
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
              applyBankAccounts(queryClient, id, banks),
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
      logAnalyticsEvent(DomainEventName.USER_BANK_ACCOUNT_CREATED, {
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
              applyBankAccounts(queryClient, ownerUserId, banks),
          },
        );
        if (!accepted) throw supersededResponse();
      }
    },
  });
}
