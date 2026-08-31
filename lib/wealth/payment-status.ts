import { WealthPaymentStatus } from '@/api/types/wealth';
import { PAYMENT_COLLECT_WINDOW_MS } from '@/lib/wealth/payment-link';

const LIVE_ORDER_STATUSES = new Set([
  'order_placed',
  'order_active',
  'order_paused',
]);
const CLOSED_ORDER_STATUSES = new Set(['order_failed', 'order_cancelled']);
const PRE_PAYMENT_ORDER_STATUSES = new Set([
  'amount_selected',
  'bank_linked',
  'mandate_pending',
  'consent_pending',
]);
const PAYABLE_ORDER_STATUS = 'payment_pending';
const IN_FLIGHT_PAYMENT_STATUSES: ReadonlySet<WealthPaymentStatus> = new Set([
  WealthPaymentStatus.INITIATED,
  WealthPaymentStatus.APPROVED,
]);

export type PaymentPhase =
  | 'loading'
  | 'order_missing'
  | 'unreadable'
  | 'unknown_status'
  | 'not_payable'
  | 'sip_order'
  | 'bank_missing'
  | 'placing'
  | 'stuck'
  | 'ready'
  | 'stale_link'
  | 'collect_pending'
  | 'in_progress'
  | 'in_progress_slow'
  | 'settling'
  | 'settling_slow'
  | 'paid'
  | 'failed'
  | 'paid_order_failed'
  | 'closed_payment_live'
  | 'order_closed'
  | 'order_expired';

export type PaymentOrderRead = 'ok' | 'not_found' | 'unreadable';
export type PaymentAttemptRead = 'none' | 'no_attempt' | 'ok' | 'unreadable';

export interface PaymentPhaseInput {
  routeResolving: boolean;
  missingOrderId: boolean;
  orderSettled: boolean;
  orderRead: PaymentOrderRead;
  orderStatus: string;
  isSip: boolean | null;
  bankId: string | null;
  paymentRead: PaymentAttemptRead;
  paymentStatus: WealthPaymentStatus | null;
  hasHeldLink: boolean;
  linkFresh: boolean;
  handoffPending: boolean;
  msSinceHandoff: number | null;
  consentGrace: boolean;
  placingBudgetSpent: boolean;
  placementRefused?: boolean;
  waitBudgetSpent: boolean;
  loadingBudgetSpent: boolean;
  lastPhase: PaymentPhase | null;
}

const TERMINAL_PHASES: ReadonlySet<PaymentPhase> = new Set([
  'paid',
  'paid_order_failed',
  'order_closed',
  'order_expired',
  'sip_order',
]);
const WAITING_PHASES: ReadonlySet<PaymentPhase> = new Set([
  'placing',
  'in_progress',
  'settling',
  'collect_pending',
  'closed_payment_live',
]);

const OPEN_ATTEMPT_STATUSES: ReadonlySet<WealthPaymentStatus> = new Set([
  WealthPaymentStatus.CREATED,
  WealthPaymentStatus.PENDING,
]);

function isConsentVerifiedPayable(input: PaymentPhaseInput): boolean {
  return (
    input.orderStatus === 'consent_verified' &&
    input.isSip === false &&
    !input.placementRefused
  );
}

function previousDecidedPhase(phase: PaymentPhase | null): PaymentPhase | null {
  return phase && phase !== 'loading' ? phase : null;
}

function resolveClosedOrderPhase(input: PaymentPhaseInput): PaymentPhase {
  if (input.paymentStatus === WealthPaymentStatus.SUCCESS) {
    return 'paid_order_failed';
  }
  if (
    input.paymentStatus &&
    IN_FLIGHT_PAYMENT_STATUSES.has(input.paymentStatus)
  ) {
    return 'closed_payment_live';
  }
  return 'order_closed';
}

function resolvePayablePaymentPhase(
  input: PaymentPhaseInput,
): PaymentPhase | null {
  if (input.paymentStatus === WealthPaymentStatus.SUCCESS) {
    return input.waitBudgetSpent ? 'settling_slow' : 'settling';
  }
  if (
    input.paymentStatus &&
    IN_FLIGHT_PAYMENT_STATUSES.has(input.paymentStatus)
  ) {
    return input.waitBudgetSpent ? 'in_progress_slow' : 'in_progress';
  }
  if (input.paymentStatus === WealthPaymentStatus.FAILED) return 'failed';
  return null;
}

function hasActiveCollect(input: PaymentPhaseInput): boolean {
  return (
    input.paymentStatus === WealthPaymentStatus.PENDING &&
    input.handoffPending &&
    input.msSinceHandoff != null &&
    input.msSinceHandoff < PAYMENT_COLLECT_WINDOW_MS
  );
}

export function resolvePaymentPhase(input: PaymentPhaseInput): PaymentPhase {
  if (input.missingOrderId) return 'order_missing';
  if (
    input.routeResolving ||
    (!input.orderSettled &&
      input.orderRead === 'ok' &&
      !input.loadingBudgetSpent)
  ) {
    return 'loading';
  }
  if (!input.orderSettled && input.loadingBudgetSpent) return 'unreadable';
  if (input.orderRead === 'not_found') return 'order_missing';
  if (input.orderRead === 'unreadable') {
    return previousDecidedPhase(input.lastPhase) ?? 'unreadable';
  }

  if (LIVE_ORDER_STATUSES.has(input.orderStatus)) return 'paid';
  if (CLOSED_ORDER_STATUSES.has(input.orderStatus)) {
    return resolveClosedOrderPhase(input);
  }
  if (input.orderStatus === 'payment_expired') return 'order_expired';

  const consentVerifiedPayable = isConsentVerifiedPayable(input);
  if (input.orderStatus === 'consent_verified' && !consentVerifiedPayable) {
    return input.placingBudgetSpent ? 'stuck' : 'placing';
  }
  if (input.orderStatus === 'consent_pending' && input.consentGrace) {
    return 'placing';
  }

  if (PRE_PAYMENT_ORDER_STATUSES.has(input.orderStatus)) return 'not_payable';
  if (input.orderStatus !== PAYABLE_ORDER_STATUS && !consentVerifiedPayable) {
    return input.isSip === true ? 'sip_order' : 'unknown_status';
  }

  const paymentPhase = resolvePayablePaymentPhase(input);
  if (paymentPhase) return paymentPhase;
  if (!input.bankId) return 'bank_missing';

  if (input.paymentRead === 'unreadable') {
    const previousPhase = previousDecidedPhase(input.lastPhase);
    if (previousPhase) return previousPhase;
  }

  if (hasActiveCollect(input)) return 'collect_pending';
  if (input.hasHeldLink && !input.linkFresh) return 'stale_link';

  if (
    input.paymentStatus == null ||
    input.paymentStatus === WealthPaymentStatus.CREATED ||
    input.paymentStatus === WealthPaymentStatus.PENDING
  ) {
    return 'ready';
  }

  return 'unknown_status';
}

export function isTerminalPaymentPhase(phase: PaymentPhase): boolean {
  return TERMINAL_PHASES.has(phase);
}

export function isWaitingPaymentPhase(phase: PaymentPhase): boolean {
  return WAITING_PHASES.has(phase);
}

export function shouldPollPaymentState(input: {
  hasInvestmentOrder: boolean;
  screenFocused: boolean;
  phase: PaymentPhase;
  paymentStatus: WealthPaymentStatus | null;
  budgetSpent: boolean;
}): boolean {
  if (!input.hasInvestmentOrder || !input.screenFocused || input.budgetSpent) {
    return false;
  }
  if (isWaitingPaymentPhase(input.phase)) return true;

  return (
    input.phase === 'ready' &&
    input.paymentStatus !== null &&
    OPEN_ATTEMPT_STATUSES.has(input.paymentStatus)
  );
}
