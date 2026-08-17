/**
 * Cache keys for every `/api/v1/users` and `/api/v1/bank` read.
 *
 * Their own module so the write seam (`users-cache.ts`) and the hooks that read
 * them (`useUsersQueries.ts`) can share the keys without depending on each
 * other.
 */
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
  bankFetchStatus: (transactionId: string | null | undefined) =>
    [
      ...USERS_QUERY_KEYS.all,
      'bank-fetch-status',
      transactionId || 'none',
    ] as const,
};
