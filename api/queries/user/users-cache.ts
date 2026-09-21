/**
 * The write seam for the user profile and their bank accounts.
 *
 * Two entities, each read through more than one key:
 *
 * - **User** — `users/:id` plus the copy in `useUserStore`, which survives a
 *   cold start and is what routing reads before any query has run.
 * - **Bank account** — the row in `users/:id/bank-accounts`, whose `isVerified`
 *   column is answered authoritatively by a *different* endpoint
 *   (`bank-accounts/:id/verification-status`) that only the bank screen polls.
 *   That poll was a reader and not a writer, so an account could be verified on
 *   the screen watching it and unverified everywhere the list was rendered.
 *
 * The store write lives here rather than at each call site on purpose: one
 * writer per entity is what makes "which copy is right?" answerable. The
 * onboarding checkpoint still decides whether a *response* may be accepted at
 * all — that is an ownership question, not a cache question — and calls this
 * only once it has said yes.
 */
import { USERS_QUERY_KEYS } from '@/api/queries/user/users-query-keys';
import type {
  BankAccountResponseDto,
  BankVerificationStatusResponseDto,
  User,
} from '@/api/types/user.types';
import { BankVerificationStatusEnum } from '@/api/types/user.types';
import {
  markStaleThenRecoverActive,
  mergeIntoArrayList,
  orderByTimestamp,
  publishRecord,
} from '@/lib/query';
import { useUserStore } from '@/store/user';
import type { QueryClient } from '@tanstack/react-query';

const RECOVERY_CONTEXT = {
  api: 'users/query-refresh',
  flow: 'user_profile',
  action: 'refresh_active_query',
};

/**
 * The server stamps every profile write, so ordering is by its clock and never
 * by a client-side generation counter.
 */
const userIsFresher = orderByTimestamp<User>((user) => user.updatedAt);

/**
 * Publish the user profile.
 *
 * @param options.persist write the profile to the persisted store as well.
 * Default true. The one caller that passes false is the email-verification
 * merge, which owns a narrower patch than a whole profile.
 */
export function applyUser(
  queryClient: QueryClient,
  user: User,
  options?: { persist?: boolean },
): User {
  const id = user.id?.trim();
  if (!id) return user;

  const effective = publishRecord(
    queryClient,
    USERS_QUERY_KEYS.detail(id),
    user,
    userIsFresher,
  );
  if (effective !== user) return effective;

  if (options?.persist ?? true) useUserStore.getState().setUser(user);
  return effective;
}

/** Publish a partial profile update — the fields a mutation echoed back. */
export function applyUserPatch(
  queryClient: QueryClient,
  userId: string,
  patch: Partial<User>,
): User | undefined {
  const id = userId?.trim();
  if (!id) return undefined;

  const cached = queryClient.getQueryData<User>(USERS_QUERY_KEYS.detail(id));
  if (!cached) {
    // Nothing to merge into. Re-read rather than caching a fragment that would
    // then look like a whole profile to the next reader.
    markStaleThenRecoverActive(queryClient, [USERS_QUERY_KEYS.detail(id)], {
      context: RECOVERY_CONTEXT,
    });
    useUserStore.getState().mergeUser(patch);
    return undefined;
  }

  const merged = { ...cached, ...patch };
  queryClient.setQueryData<User>(USERS_QUERY_KEYS.detail(id), merged);
  useUserStore.getState().mergeUser(patch);
  return merged;
}

/** Publish the whole bank-account list for one user. */
export function applyBankAccounts(
  queryClient: QueryClient,
  userId: string,
  banks: readonly BankAccountResponseDto[],
): BankAccountResponseDto[] {
  const rows = [...banks];
  const id = userId?.trim();
  if (!id) return rows;
  queryClient.setQueryData<BankAccountResponseDto[]>(
    USERS_QUERY_KEYS.bankAccounts(id),
    rows,
  );
  return rows;
}

/**
 * Publish one account's ₹1 verification verdict.
 *
 * The verdict belongs to two readers: the screen polling this endpoint and
 * every list that renders `isVerified` on the row. Only the first one used to
 * learn it.
 */
export function applyBankVerificationStatus(
  queryClient: QueryClient,
  userId: string | null | undefined,
  status: BankVerificationStatusResponseDto,
): BankVerificationStatusResponseDto {
  const bankAccountId = status.bankAccountId?.trim();
  if (!bankAccountId) return status;

  const effective = publishRecord(
    queryClient,
    USERS_QUERY_KEYS.bankVerificationStatus(bankAccountId),
    status,
    orderByTimestamp<BankVerificationStatusResponseDto>(
      (record) => record.updatedAt,
    ),
  );
  if (effective !== status) return effective;

  const owner = userId?.trim();
  if (!owner) return effective;

  // `isVerified` is the list endpoint's own column, so it is only ever set from
  // a verdict — never cleared from a pending one, which would flip a verified
  // row back while a re-verification is in flight.
  if (status.status === BankVerificationStatusEnum.VERIFIED) {
    mergeIntoArrayList<BankAccountResponseDto>(
      queryClient,
      USERS_QUERY_KEYS.bankAccounts(owner),
      {
        id: bankAccountId,
        identify: (row) => row.id,
        update: (row) =>
          row.isVerified && row.verification?.status === 'VERIFIED'
            ? row
            : {
                ...row,
                isVerified: true,
                verification: {
                  status: 'VERIFIED',
                  failureCode: null,
                  nameOnPan: row.verification?.nameOnPan ?? null,
                  nameAtBank: row.verification?.nameAtBank ?? null,
                  message: null,
                },
              },
        // The row this verdict describes may simply not have been created yet —
        // core-server's RPD listener writes it after the ₹1 pull settles.
        onMissing: 'invalidate',
      },
    );
  }

  // A failure's code and copy are written server-side; re-read the row rather
  // than guess them. Skipped when the cached row already carries the verdict:
  // every bootstrap of an already-failed account would otherwise refetch the list.
  if (status.status === BankVerificationStatusEnum.FAILED) {
    const cachedRow = queryClient
      .getQueryData<BankAccountResponseDto[]>(
        USERS_QUERY_KEYS.bankAccounts(owner),
      )
      ?.find((row) => row.id === bankAccountId);
    if (cachedRow?.verification?.status !== 'FAILED') {
      markStaleThenRecoverActive(
        queryClient,
        [USERS_QUERY_KEYS.bankAccounts(owner)],
        { context: RECOVERY_CONTEXT },
      );
    }
  }

  return effective;
}
