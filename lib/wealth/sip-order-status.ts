/**
 * Shared classification of investment-order statuses for the dashboard.
 * One source of truth so the SIP list, counts and daily total agree.
 */

/** Order is set up but not yet live (awaiting bank / mandate / consent). */
const PENDING_STATUSES = new Set([
  'amount_selected',
  'bank_linked',
  'mandate_pending',
  'consent_pending',
  'consent_verified',
  'payment_pending',
]);

/** Order is done (won't count as active or pending). */
const TERMINAL_STATUSES = new Set([
  'payment_expired',
  'order_cancelled',
  'order_failed',
]);

/**
 * The SIP is live: the user owns it, it debits on schedule, it has holdings.
 *
 * `order_placed` is the steady state of a running SIP, not a transient one.
 * Core-server computes the status it returns from the purchase plans at read
 * time and collapses every running plan state — created, submitted, confirmed,
 * active, successful, completed — onto `order_placed`. `order_active` and
 * `order_paused` survive only as the read-time fallback for legacy rows that
 * have no plan rows, so they are presentation aliases of the same live state
 * and never a distinct one.
 */
const LIVE_STATUSES = new Set(['order_placed', 'order_active', 'order_paused']);

export function isLiveSipStatus(status: string | null | undefined): boolean {
  return LIVE_STATUSES.has((status ?? '').trim().toLowerCase());
}

export function isPendingSipStatus(status: string | null | undefined): boolean {
  return PENDING_STATUSES.has((status ?? '').toLowerCase());
}

export function isTerminalSipStatus(
  status: string | null | undefined,
): boolean {
  return TERMINAL_STATUSES.has((status ?? '').toLowerCase());
}

/**
 * Cancelled specifically, not merely terminal.
 *
 * The list endpoint filters `order_cancelled` and nothing else, so this is the
 * one status whose arrival means a cached list row should disappear rather than
 * be updated. `order_failed` stays: the list still returns it, and the user has
 * a failed SIP to see.
 */
export function isCancelledSipStatus(
  status: string | null | undefined,
): boolean {
  return (status ?? '').toLowerCase() === 'order_cancelled';
}

/**
 * Setup started but never reached a live SIP — pending, or failed outright.
 *
 * The scope of the *setup run*, not a to-do list: `order_failed` is in it
 * because the screens that own an unfinished order — the route's remembered
 * order context, the step resolver, the order-failed screen it hands off to —
 * still have to recognise a run that ended in failure as theirs. What the user
 * is asked to resume is a narrower question, and `isTerminalSipStatus` answers
 * it: the Invest dashboard keeps a failed order out of its pending bucket
 * entirely, because a dead order has no next step to offer.
 */
export function isSetupIncompleteSipStatus(
  status: string | null | undefined,
): boolean {
  const value = (status ?? '').toLowerCase();
  return PENDING_STATUSES.has(value) || value === 'order_failed';
}

export function isDailyFrequency(
  frequency: string | null | undefined,
): boolean {
  return (frequency ?? '').toLowerCase() === 'daily';
}

/**
 * How far along its lifecycle an order status sits.
 *
 * The ordering the cache seam uses to refuse a stale write. An investment order
 * carries no `updatedAt`, so its own status ladder is the only server-issued
 * measure of which of two responses describes the later state — and it has to
 * be that rather than a client-side generation counter, which records the order
 * calls were *started* in, not the order the server settled them in.
 *
 * Three deliberate ties:
 *
 * - `order_placed`, `order_active` and `order_paused` share a rank. They are
 *   one state under three spellings (see `LIVE_STATUSES`), and the migration
 *   that retires `order_active` moves rows *down* the old ladder. Ranking
 *   `order_placed` below `order_active` would make the seam silently refuse
 *   every corrected read — no error, no log, just a status that never updates.
 * - `order_active` and `order_paused` shared a rank already: either may follow
 *   the other for the lifetime of one order, so neither is the later state.
 * - `order_failed` and `order_cancelled` share the top rank and are final. No
 *   response may move an order back out of them; a retry is a new order id.
 *
 * Returns null for a status this build does not know, which the seam treats as
 * "cannot place" and accepts — a status added server-side must not be refused
 * by an older client.
 */
const ORDER_STATUS_RANKS: Record<string, number> = {
  amount_selected: 0,
  bank_linked: 1,
  mandate_pending: 2,
  consent_pending: 3,
  consent_verified: 4,
  payment_pending: 5,
  order_placed: 6,
  order_active: 6,
  order_paused: 6,
  order_failed: 7,
  order_cancelled: 7,
  payment_expired: 7,
};

export function sipOrderStatusRank(
  status: string | null | undefined,
): number | null {
  const value = (status ?? '').trim().toLowerCase();
  if (!value) return null;
  return ORDER_STATUS_RANKS[value] ?? null;
}
