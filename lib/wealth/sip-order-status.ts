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
]);

/** Order is done (won't count as active or pending). */
const TERMINAL_STATUSES = new Set(['order_cancelled', 'order_failed']);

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

/** Live SIP: neither pending nor terminal. */
export function isActiveSipStatus(status: string | null | undefined): boolean {
  const value = (status ?? '').toLowerCase();
  return !PENDING_STATUSES.has(value) && !TERMINAL_STATUSES.has(value);
}

/**
 * Setup started but never reached a live SIP — pending, or failed outright.
 *
 * A failed order is still returned by the list endpoint (core-server filters
 * only `order_cancelled`), but counts as neither pending nor active, so it
 * used to disappear from the dashboard with no explanation. It belongs with
 * the orders that still need the user's attention.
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
 * Two deliberate ties:
 *
 * - `order_active` and `order_paused` share a rank. Either may follow the other
 *   for the lifetime of one order, so neither can be called the later state.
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
  order_placed: 5,
  order_active: 6,
  order_paused: 6,
  order_failed: 7,
  order_cancelled: 7,
};

export function sipOrderStatusRank(
  status: string | null | undefined,
): number | null {
  const value = (status ?? '').trim().toLowerCase();
  if (!value) return null;
  return ORDER_STATUS_RANKS[value] ?? null;
}
