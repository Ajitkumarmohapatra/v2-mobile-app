export interface QueryAvailability<TData = unknown> {
  data: TData | undefined;
  isError: boolean;
}

export interface UnavailableQueryRefetch<
  TData = unknown,
> extends QueryAvailability<TData> {
  refetch: (options: { throwOnError: true }) => Promise<unknown>;
}

/**
 * Whether a read has failed without leaving any truthful value to render.
 *
 * TanStack deliberately keeps cached data when a background refresh rejects.
 * Treating `isError` alone as fatal throws that usable value away and replaces
 * a settled screen with an error. `undefined` is the only absence marker here:
 * empty arrays, zero and null may all be valid API answers.
 */
export function isQueryUnavailable<TData>(
  query: QueryAvailability<TData>,
): boolean {
  return query.isError && query.data === undefined;
}

export function isQueryInitialLoading<TData>(query: {
  data: TData | undefined;
  isPending: boolean;
}): boolean {
  return query.data === undefined && query.isPending;
}

/**
 * Retry only cold failed reads, one request at a time.
 *
 * A retry action must not re-read successful siblings or turn a screen-level
 * error into a same-tick request burst. `throwOnError` keeps the first failure
 * observable to the caller and prevents later retries from piling onto a route
 * whose circuit just reopened.
 */
export async function refetchUnavailableQueries(
  queries: readonly UnavailableQueryRefetch[],
): Promise<void> {
  for (const query of queries) {
    if (!isQueryUnavailable(query)) continue;
    await query.refetch({ throwOnError: true });
  }
}
