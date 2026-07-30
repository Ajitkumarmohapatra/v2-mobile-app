/**
 * Single source of truth for what a mandate status means.
 *
 * `MandateStatus` in core-server (`fp_mandates.status`):
 *   CREATED | SUBMITTED | APPROVED | REJECTED | CANCELLED
 *
 * Two backend rules make the terminal cases more than cosmetic:
 *
 * 1. `assertBankCanBeChanged` refuses to move an order's bank while a
 *    CREATED / SUBMITTED / APPROVED mandate exists.
 * 2. On REJECTED / CANCELLED the mandate webhook **cancels or soft-deletes the
 *    investment order itself** (`expired_by_mandate_failure`). The order id is
 *    dead from that moment, so retrying the mandate on it can only 404.
 */

export const MANDATE_APPROVED = 'APPROVED';

const MANDATE_FAILED = new Set(['REJECTED', 'CANCELLED']);
/** Statuses that pin an order's bank account in place. */
const MANDATE_BANK_LOCKING = new Set(['CREATED', 'SUBMITTED', 'APPROVED']);

export function normalizeMandateStatus(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.toUpperCase() : null;
}

export function isMandateApproved(value: string | null | undefined): boolean {
  return normalizeMandateStatus(value) === MANDATE_APPROVED;
}

/** Rejected or cancelled — and therefore the end of this investment order. */
export function isMandateFailed(value: string | null | undefined): boolean {
  const status = normalizeMandateStatus(value);
  return status != null && MANDATE_FAILED.has(status);
}

export function isMandateTerminal(value: string | null | undefined): boolean {
  return isMandateApproved(value) || isMandateFailed(value);
}

/**
 * True when a mandate exists in a state that stops the order's bank from being
 * changed. The bank-account screen must not offer an edit that can only 400.
 */
export function isBankLockedByMandate(
  value: string | null | undefined,
): boolean {
  const status = normalizeMandateStatus(value);
  return status != null && MANDATE_BANK_LOCKING.has(status);
}

/** Longest backend `failureReason` we will surface verbatim. */
const MAX_REASON_LENGTH = 200;

/**
 * A bank's rejection reason is the most useful thing we can show, but it is
 * still untrusted text: only a short, single-line reason passes through.
 */
export function sanitizeMandateFailureReason(
  reason: string | null | undefined,
): string | undefined {
  const trimmed = reason?.trim();
  if (!trimmed || trimmed.length > MAX_REASON_LENGTH) return undefined;
  return trimmed.replace(/\s+/g, ' ');
}
