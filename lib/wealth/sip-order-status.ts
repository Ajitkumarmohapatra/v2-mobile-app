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
