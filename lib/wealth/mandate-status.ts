/**
 * Single source of truth for what a mandate status means.
 *
 * `MandateStatus` in core-server (`fp_mandates.status`):
 *   CREATED | SUBMITTED | APPROVED | REJECTED | CANCELLED
 *
 * Two backend rules make the terminal cases more than cosmetic:
 *
 * 1. `assertBankCanBeChanged` refuses to move an order's bank while a
 *    CREATED / SUBMITTED / APPROVED mandate exists. A REJECTED / CANCELLED one
 *    does not lock the bank, so switching banks is a valid way to retry.
 * 2. REJECTED / CANCELLED ends the **mandate**, not the investment order. The
 *    order stays workable until its own status reaches `order_cancelled` /
 *    `order_failed`, so a declined mandate is retried against the same order.
 *    Reading a mandate failure as the death of the order is what put "Start a
 *    new SIP" in front of users who only needed another mandate attempt — and
 *    every one who took it left an orphaned order behind.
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

/** Rejected or cancelled — the end of this *mandate*, not of the order. */
export function isMandateFailed(value: string | null | undefined): boolean {
  const status = normalizeMandateStatus(value);
  return status != null && MANDATE_FAILED.has(status);
}

export function isMandateTerminal(value: string | null | undefined): boolean {
  return isMandateApproved(value) || isMandateFailed(value);
}

export interface MandateAuthorizationReturnDecision {
  status: string | null;
  shouldClose: boolean;
}

/**
 * Returning from a UPI app proves only that BlinkMoney regained foreground.
 * The provider/backend status alone decides whether authorization may close.
 */
export function resolveMandateAuthorizationReturn(
  value: string | null | undefined,
): MandateAuthorizationReturnDecision {
  const status = normalizeMandateStatus(value);
  return { status, shouldClose: isMandateTerminal(status) };
}

export type MandateLookupState =
  'idle' | 'loading' | 'missing' | 'locked' | 'approved' | 'failed' | 'error';

export interface MandateLookupInput {
  enabled: boolean;
  loading?: boolean;
  errorStatus?: number;
  status?: string | null;
}

/**
 * Classify the exact-order mandate lookup without collapsing failures into
 * "no mandate". Only the endpoint's documented 404 unlocks bank selection;
 * every unreadable state fails closed.
 */
export function classifyMandateLookup(
  input: MandateLookupInput,
): MandateLookupState {
  if (!input.enabled) return 'idle';
  if (input.loading) return 'loading';
  if (input.errorStatus != null) {
    return input.errorStatus === 404 ? 'missing' : 'error';
  }

  const status = normalizeMandateStatus(input.status);
  if (!status) return 'loading';
  if (isMandateApproved(status)) return 'approved';
  if (isMandateFailed(status)) return 'failed';
  return MANDATE_BANK_LOCKING.has(status) ? 'locked' : 'error';
}

/**
 * Non-invest bank onboarding has no order/mandate to look up.
 *
 * A declined mandate deliberately does *not* block selection: it leaves the
 * bank unlocked and the order open, and "declined by the re-emitter bank" is
 * exactly the case where choosing a different account is the fix. Only an order
 * the backend has actually closed has nothing left to select for.
 */
export function isMandateLookupBlockingBankSelection(
  hasInvestmentOrder: boolean,
  lookup: MandateLookupState,
  orderTerminal = false,
): boolean {
  if (!hasInvestmentOrder) return false;
  if (lookup === 'loading' || lookup === 'error') return true;
  return lookup === 'failed' && orderTerminal;
}

export interface MandatePollingState {
  hasInvestmentOrder: boolean;
  verificationFocused: boolean;
  authorizationOpen: boolean;
  terminal: boolean;
  stalled: boolean;
  mandateMissing: boolean;
  orderGone: boolean;
}

/** The focused mandate verification screen is the only status-poll owner. */
export function shouldPollMandateStatus(state: MandatePollingState): boolean {
  return (
    state.hasInvestmentOrder &&
    state.verificationFocused &&
    !state.authorizationOpen &&
    !state.terminal &&
    !state.stalled &&
    !state.mandateMissing &&
    !state.orderGone
  );
}

export type MandateRetryAction =
  | 'retry_additional_details'
  | 'retry_status'
  | 'authorize_existing'
  | 'authorize_new';

/**
 * Choose one retry target; never dispatch status and authorization together.
 *
 * The KYC gate is deliberately absent. It is read by the readiness step, which
 * comes *after* this screen and after pre-verification has refreshed the
 * investor readiness that gate is computed from — so a KYC read taken here can
 * only be premature, and failing on it would block the very screen that fixes
 * it.
 */
export function resolveMandateRetryAction(state: {
  additionalDetailsFailed: boolean;
  statusStalled: boolean;
  mandateExists: boolean;
  /** The existing mandate was declined, so there is nothing to re-authorize. */
  mandateFailed?: boolean;
}): MandateRetryAction {
  if (state.additionalDetailsFailed) return 'retry_additional_details';
  if (state.statusStalled) return 'retry_status';
  // Re-opening a declined mandate would re-authorize a dead one. The order is
  // still open, so the retry is a *new* mandate against that same order.
  if (state.mandateFailed) return 'authorize_new';
  return state.mandateExists ? 'authorize_existing' : 'authorize_new';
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
