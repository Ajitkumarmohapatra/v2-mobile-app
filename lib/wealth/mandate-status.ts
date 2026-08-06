const MANDATE_APPROVED = 'APPROVED';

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

/* -------------------------------------------------------------------------- */
/* Phase — the one state every mandate screen renders from                     */
/* -------------------------------------------------------------------------- */

/**
 * Where this order's AutoPay stands, as one value.
 *
 * - `loading`      — nothing decided yet; render a skeleton, never a screen.
 * - `order_closed` — the **order** is over. The only state a fresh SIP answers.
 * - `approved`     — the bank approved the mandate; move on.
 * - `failed`       — the bank declined *the mandate*. The order is untouched and
 *                    accepts another one, so this is a retry, not a dead end.
 * - `pending`      — a mandate exists and the bank has not answered yet.
 * - `stalled`      — we stopped waiting: no answer inside the budget, or the
 *                    status endpoint stopped responding.
 * - `idle`         — no mandate for this order yet. The starting point.
 */
export type MandatePhase =
  | 'loading'
  | 'order_closed'
  | 'approved'
  | 'failed'
  | 'pending'
  | 'stalled'
  | 'idle';

export interface MandatePhaseInput {
  /** `GET /investment-order/:id` says the order is `order_failed`/`_cancelled`/gone. */
  orderClosed: boolean;
  /** The order read has not produced an answer yet. */
  orderLoading: boolean;
  /** Mandate lookup for this exact order. */
  lookup: MandateLookupState;
  /** Waiting was abandoned — bank silent past the budget, or status unreadable. */
  waitAbandoned: boolean;
}

/**
 * Combine the two axes into the phase the screens render.
 *
 * The order is read first and always wins: it is the only thing that can end a
 * SIP. Everything below it describes the mandate alone.
 */
export function resolveMandatePhase(input: MandatePhaseInput): MandatePhase {
  if (input.orderClosed) return 'order_closed';
  if (input.orderLoading) return 'loading';

  switch (input.lookup) {
    case 'approved':
      return 'approved';
    case 'failed':
      return 'failed';
    case 'missing':
      // No mandate exists. Waiting cannot be abandoned for something that was
      // never started, so this stays the plain starting point.
      return 'idle';
    case 'locked':
      return input.waitAbandoned ? 'stalled' : 'pending';
    case 'error':
      // The status is unreadable. Never claim progress from a failed read —
      // offer the way out instead.
      return 'stalled';
    case 'loading':
      return 'loading';
    case 'idle':
    default:
      return 'idle';
  }
}

/** Only the focused screen that owns the outcome may poll the status. */
export function shouldPollMandateStatus(input: {
  hasInvestmentOrder: boolean;
  screenFocused: boolean;
  phase: MandatePhase;
}): boolean {
  if (!input.hasInvestmentOrder || !input.screenFocused) return false;
  return input.phase === 'pending' || input.phase === 'loading';
}

/* -------------------------------------------------------------------------- */
/* Link-request failures                                                       */
/* -------------------------------------------------------------------------- */

/**
 * What a failed `GET /investment-order/:id/mandate/url` means.
 *
 * - `conflict`  — 409: a mandate already exists in a state that will not be
 *                 re-authorised. Re-read the status; never guess the outcome.
 * - `not_found` — 404: this endpoint 404s both for a missing order *and* for a
 *                 missing/stale bank reference, so the order has to be re-read
 *                 before anything is declared dead.
 * - `offline`   — no answer at all. Nothing about the mandate has changed.
 * - `failed`    — anything else.
 */
export type MandateLinkFailure =
  'conflict' | 'not_found' | 'offline' | 'failed';

export function classifyMandateLinkFailure(
  httpStatus: number | null,
): MandateLinkFailure {
  if (httpStatus === 409) return 'conflict';
  if (httpStatus === 404) return 'not_found';
  if (httpStatus == null) return 'offline';
  return 'failed';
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
