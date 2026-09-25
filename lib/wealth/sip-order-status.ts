const PENDING_STATUSES = new Set([
  'amount_selected',
  'bank_linked',
  'mandate_pending',
  'consent_pending',
  'consent_verified',
  'awaiting_kyc_approval',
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

const ORDER_STATUS_RANKS: Record<string, number> = {
  amount_selected: 0,
  bank_linked: 1,
  mandate_pending: 2,
  consent_pending: 3,
  consent_verified: 4,
  awaiting_kyc_approval: 4,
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
