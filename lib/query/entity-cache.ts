/**
 * One write seam per server entity.
 *
 * The bug this exists to make impossible: a record is read through more than
 * one key — a detail and a list, a status endpoint and the row it describes —
 * and whichever reader happens to observe a transition updates only its own
 * key. The SIP outcome poll watched an order reach its live status through
 * `wealth/orders/:id` and said nothing to `wealth/orders`, so Home went on
 * rendering "Activating" for a live SIP.
 *
 * The seam is keyed on the *entity*, not on the API that produced it. Readers
 * do not care which endpoint answered; they care that the order, the user, the
 * bank account they render is current. So every producer of a record — a query,
 * a mutation, a poll, a deep-link return, a push handler — hands it to the same
 * `apply*` function, and that function owns every key the record reaches. A new
 * reader is one edit to one function rather than one edit per producer.
 *
 * Two rules the helpers here enforce for every entity:
 *
 * 1. **A write is ordered by the server's own record, never by a client
 *    counter.** {@link publishRecord} takes an `isFresher` predicate built from
 *    `updatedAt` or from a status the server moves monotonically. A generation
 *    number minted on the device says only which call the client started last,
 *    which is not the same question and is what the owner/revision guards were
 *    built to answer.
 * 2. **A late response never overwrites a newer one.** Rejecting the write is
 *    not enough on its own — React Query stores whatever the `queryFn` returns
 *    — so `publishRecord` returns the record that *won*, and callers return
 *    that. The cache and the caller therefore cannot disagree.
 */
import { logApiError } from '@/lib/observability';
import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Whether `incoming` describes a state at least as recent as `cached`.
 *
 * Returning true on a tie is deliberate: two reads of the same version carry
 * the same facts, and the later one may have fields the earlier response
 * omitted. Only a strictly *older* record is refused.
 */
export type RecordOrdering<T> = (incoming: T, cached: T) => boolean;

/**
 * Write a record to its own key, refusing anything older than what is cached.
 *
 * @returns the record now in the cache — `incoming` when it was accepted, the
 * cached one when it was refused. Callers must return this rather than their
 * own response, or React Query will write the loser straight back.
 */
export function publishRecord<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  incoming: T,
  isFresher?: RecordOrdering<T>,
): T {
  const cached = queryClient.getQueryData<T>(queryKey);
  if (cached !== undefined && isFresher && !isFresher(incoming, cached)) {
    return cached;
  }
  queryClient.setQueryData<T>(queryKey, incoming);
  return incoming;
}

/** What to do when the list a row belongs to has no entry for it. */
export type MissingRowPolicy =
  /** Ask the server for the list. For rows the client cannot synthesise. */
  | 'invalidate'
  /** Leave the list alone. For rows the list is not expected to carry yet. */
  | 'ignore';

export interface ListRowUpdate<TRow> {
  /** Identity of the row being published. */
  id: string;
  /** Identity of a row already in the list. */
  identify: (row: TRow) => string | null | undefined;
  /**
   * The row to store in place of `existing`, or `null` to drop it — for the
   * case where the server itself stops reporting the row (a cancelled order is
   * filtered out of its list endpoint, so leaving it would show a record the
   * server no longer has).
   */
  update: (existing: TRow) => TRow | null;
  /** Row to append when the list has none. Omit to fall back to `onMissing`. */
  insert?: () => TRow;
  /** Default `invalidate` — a list that cannot be patched must be re-read. */
  onMissing?: MissingRowPolicy;
}

function nextRows<TRow>(
  rows: readonly TRow[],
  options: ListRowUpdate<TRow>,
): TRow[] | null {
  const index = rows.findIndex(
    (row) => normalizeId(options.identify(row)) === normalizeId(options.id),
  );

  if (index < 0) {
    if (options.insert) return [options.insert(), ...rows];
    return null;
  }

  const updated = options.update(rows[index]);
  if (updated === null) return rows.filter((_, at) => at !== index);
  if (updated === rows[index]) return rows as TRow[];
  return rows.map((row, at) => (at === index ? updated : row));
}

function normalizeId(value: string | null | undefined): string {
  return (value ?? '').trim();
}

/**
 * Ask the server for a list the seam could not patch.
 *
 * Skipped when the list is already stale or already in flight. Without that
 * check the repair repeats on every write: a 4s poll against an order whose row
 * is missing would invalidate the list 15 times a minute on top of its own 15
 * reads, and the two together exceed what the route allows in a minute — a
 * screen quietly waiting for a SIP to settle would start showing "Too many
 * requests" instead.
 */
function repairList(queryClient: QueryClient, listKey: QueryKey): void {
  const state = queryClient.getQueryState(listKey);
  if (state?.isInvalidated || state?.fetchStatus === 'fetching') return;
  void queryClient.invalidateQueries({ queryKey: listKey, exact: true });
}

/**
 * Merge one row into a bare-array list cache (`TRow[]`).
 *
 * A cache that was never populated is left alone: writing a one-row list would
 * claim the server has exactly this row and nothing else.
 */
export function mergeIntoArrayList<TRow>(
  queryClient: QueryClient,
  listKey: QueryKey,
  options: ListRowUpdate<TRow>,
): void {
  const rows = queryClient.getQueryData<TRow[]>(listKey);
  if (!rows) return;

  const next = nextRows(rows, options);
  if (next === null) {
    if ((options.onMissing ?? 'invalidate') === 'invalidate') {
      repairList(queryClient, listKey);
    }
    return;
  }
  if (next === rows) return;
  queryClient.setQueryData<TRow[]>(listKey, next);
}

/** The `{ data, total }` envelope core-server returns for paginated lists. */
export interface PaginatedList<TRow> {
  data: TRow[];
  total: number;
}

/** Merge one row into a `{ data, total }` list cache. */
export function mergeIntoPaginatedList<TRow>(
  queryClient: QueryClient,
  listKey: QueryKey,
  options: ListRowUpdate<TRow>,
): void {
  const list = queryClient.getQueryData<PaginatedList<TRow>>(listKey);
  if (!list) return;

  const next = nextRows(list.data, options);
  if (next === null) {
    if ((options.onMissing ?? 'invalidate') === 'invalidate') {
      repairList(queryClient, listKey);
    }
    return;
  }
  if (next === list.data) return;
  queryClient.setQueryData<PaginatedList<TRow>>(listKey, {
    ...list,
    data: next,
    total: next.length,
  });
}

function uniqueQueryKeys(keys: readonly QueryKey[]): QueryKey[] {
  const seen = new Set<string>();
  return keys.filter((queryKey) => {
    const key = JSON.stringify(queryKey);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export interface StaleRecoveryContext {
  /** Logical API name for `api_error`, e.g. `wealth/query-refresh`. */
  api: string;
  flow: string;
  action?: string;
}

/**
 * Mark derived reads stale without starting a network burst, then let active
 * observers recover one at a time.
 *
 * For the keys a seam cannot compute — a portfolio total that depends on an
 * order, an eligibility verdict that depends on a KYC status. Every route in
 * core-server is rate-limited per minute, so invalidating a dozen keys at once
 * is how a screen that was quietly waiting ends up showing "Too many requests".
 * Inactive reads stay stale until their real owner mounts.
 */
export function markStaleThenRecoverActive(
  queryClient: QueryClient,
  staleKeys: readonly QueryKey[],
  options?: {
    /** Subset allowed to refetch immediately. Defaults to every stale key. */
    refetchKeys?: readonly QueryKey[];
    /**
     * Keys to treat as prefixes rather than whole keys — for a family whose
     * members are parameterised (one eligibility read per lender), where the
     * seam knows the family is stale but not which members exist.
     */
    prefixKeys?: readonly QueryKey[];
    context?: StaleRecoveryContext;
  },
): void {
  const stale = uniqueQueryKeys(staleKeys);
  const prefixes = uniqueQueryKeys(options?.prefixKeys ?? []);

  for (const queryKey of stale) {
    void queryClient.invalidateQueries({
      queryKey,
      exact: true,
      refetchType: 'none',
    });
  }
  for (const queryKey of prefixes) {
    void queryClient.invalidateQueries({ queryKey, refetchType: 'none' });
  }

  const allowed = new Set(
    (options?.refetchKeys ?? stale).map((queryKey) => JSON.stringify(queryKey)),
  );
  const exactTargets = stale
    .filter((queryKey) => allowed.has(JSON.stringify(queryKey)))
    .map((queryKey) => ({ queryKey, exact: true }));
  const prefixTargets = prefixes.map((queryKey) => ({
    queryKey,
    exact: false,
  }));

  void Promise.resolve().then(async () => {
    for (const { queryKey, exact } of [...exactTargets, ...prefixTargets]) {
      const pending = queryClient
        .getQueryCache()
        .findAll({ queryKey, exact, type: 'active' });
      if (!pending.length) continue;
      try {
        await queryClient.refetchQueries({ queryKey, exact, type: 'active' });
      } catch (error) {
        logApiError(error, {
          api: options?.context?.api ?? 'query/refresh',
          flow: options?.context?.flow ?? 'cache',
          action: options?.context?.action ?? 'refresh_active_query',
        });
      }
    }
  });
}

// ── Ordering predicates ──────────────────────────────────────────────────────

function timestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Order two records by a server-issued timestamp (`updatedAt` and friends).
 *
 * An unparseable or missing stamp on either side accepts the write: the server
 * is the only authority on its own record, and refusing a response we merely
 * cannot *order* would strand the cache on data we know is older.
 */
export function orderByTimestamp<T>(
  read: (record: T) => string | null | undefined,
): RecordOrdering<T> {
  return (incoming, cached) => {
    const next = timestamp(read(incoming));
    const previous = timestamp(read(cached));
    if (next === null || previous === null) return true;
    return next >= previous;
  };
}

/**
 * Order two records by how far along a lifecycle their status sits.
 *
 * For entities the server moves through named states and does not stamp with a
 * revision — an investment order is the app's main one. `rank` returns null for
 * a status the client does not know, which accepts the write: a status added
 * server-side must not be refused by an older build that cannot place it.
 */
export function orderByStatusRank<T>(
  rank: (record: T) => number | null,
): RecordOrdering<T> {
  return (incoming, cached) => {
    const next = rank(incoming);
    const previous = rank(cached);
    if (next === null || previous === null) return true;
    return next >= previous;
  };
}

/**
 * Compose orderings: a write is accepted only when none of them refuses it.
 *
 * For entities measurable two ways — a stamp the server sends only sometimes
 * plus a lifecycle status. Each ordering abstains (accepts) when it cannot
 * place the pair, so composing them means "refuse if anything we can read says
 * this record is older", which is the conservative reading and the one that
 * keeps a late poll from undoing a mutation.
 */
export function orderByEvery<T>(
  ...orderings: readonly RecordOrdering<T>[]
): RecordOrdering<T> {
  return (incoming, cached) =>
    orderings.every((ordering) => ordering(incoming, cached));
}
