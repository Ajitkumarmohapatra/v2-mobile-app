export type PaymentInitiationProblem =
  | 'in_progress'
  | 'order_state'
  | 'sip_order'
  | 'bank_missing'
  | 'order_missing'
  | 'purchase_missing'
  | 'fund_unpayable'
  | 'bank_unusable'
  | 'session'
  | 'provider'
  | 'server'
  | 'offline'
  | 'rate_limited';

export interface PaymentInitiationFailure {
  problem: PaymentInitiationProblem;
  orderStatus: string | null;
}

const PAYMENT_400_PROBLEMS = new Map<string, PaymentInitiationProblem>([
  ['A payment is already in progress for this investment order', 'in_progress'],
  ['Url can not be generated for monthly sip', 'sip_order'],
  ['Bank not attached to the investment order id', 'bank_missing'],
]);

const PAYMENT_404_PROBLEMS = new Map<string, PaymentInitiationProblem>([
  ['Investment order not found', 'order_missing'],
  ['Purchase not found for this investment order', 'purchase_missing'],
  ['Payment can not be created for this order', 'fund_unpayable'],
  ['FP bank account not found for this investment order', 'bank_unusable'],
  ['user not found', 'session'],
]);

const ORDER_STATE_PREFIX = 'Investment order cannot be processed in status:';

function readFailureMessage(message: unknown): string {
  if (typeof message === 'string') return message.trim();
  if (!message || typeof message !== 'object') return '';

  const inner = (message as { message?: unknown }).message;
  if (typeof inner === 'string') return inner.trim();
  if (!Array.isArray(inner)) return '';

  return inner
    .filter((part): part is string => typeof part === 'string')
    .join(' ')
    .trim();
}

export function classifyPaymentInitiationFailure(
  httpStatus: number | null,
  message: unknown,
): PaymentInitiationFailure {
  if (httpStatus == null) return { problem: 'offline', orderStatus: null };
  if (httpStatus === 429) return { problem: 'rate_limited', orderStatus: null };
  if (httpStatus >= 500) return { problem: 'server', orderStatus: null };
  if (httpStatus === 401 || httpStatus === 403) {
    return { problem: 'session', orderStatus: null };
  }

  const text = readFailureMessage(message);

  if (httpStatus === 404) {
    const named = PAYMENT_404_PROBLEMS.get(text);
    return { problem: named ?? 'provider', orderStatus: null };
  }

  if (httpStatus === 400) {
    const knownProblem = PAYMENT_400_PROBLEMS.get(text);
    if (knownProblem) return { problem: knownProblem, orderStatus: null };

    if (text.startsWith(ORDER_STATE_PREFIX)) {
      const orderStatus = text
        .slice(ORDER_STATE_PREFIX.length)
        .trim()
        .toLowerCase();
      return { problem: 'order_state', orderStatus: orderStatus || null };
    }
  }

  return { problem: 'provider', orderStatus: null };
}

export type PaymentLinkProblem = PaymentInitiationProblem | 'unopenable';

const RETRYABLE_PAYMENT_PROBLEMS: ReadonlySet<PaymentLinkProblem> = new Set([
  'offline',
  'server',
  'rate_limited',
  'provider',
  'unopenable',
]);

export function isRetryablePaymentProblem(
  problem: PaymentLinkProblem,
): boolean {
  return RETRYABLE_PAYMENT_PROBLEMS.has(problem);
}
