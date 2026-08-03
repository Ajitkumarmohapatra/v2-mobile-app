import type { WealthTransactionItem } from '@/api/types/wealth';

/**
 * Which order a transaction belongs to, and which rows are the same instalment.
 *
 * Both answers are provider-shaped rather than obvious:
 *
 *  - `investmentOrderId` is frequently absent. When it is, the row's `id` *is*
 *    the order id — which is why the same `id` comes back on every instalment of
 *    one SIP, and why `id` alone can never identify a row.
 *  - statuses arrive in whatever casing and separator the provider felt like
 *    (`payment_received`, `Payment Received`, `PAYMENT-RECEIVED`), so anything
 *    comparing them has to strip the punctuation first.
 *
 * Shared so the transactions list and the SIP card can never disagree about
 * which instalments belong to the order on screen.
 */

/** Lowercased, trimmed. */
export function token(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

/**
 * Lowercased with every separator removed — `Payment Received`,
 * `payment_received` and `payment-received` all collapse to one token.
 */
export function statusToken(value: string | null | undefined): string {
  return token(value).replace(/[^a-z0-9]/g, '');
}

export function getTransactionFundLabel(
  transaction: WealthTransactionItem,
): string {
  return transaction.fundName?.trim() || transaction.schemeName?.trim() || '';
}

/**
 * The investment order this row was debited for.
 *
 * Falls back to `id` because that is what the provider fills when it omits the
 * dedicated field — the transactions list has always matched orders this way.
 */
export function getTransactionOrderId(
  transaction: WealthTransactionItem,
): string {
  return transaction.investmentOrderId?.trim() || transaction.id?.trim() || '';
}

/** True when this row was debited for `orderId`. Case-insensitive. */
export function belongsToOrder(
  transaction: WealthTransactionItem,
  orderId: string | null | undefined,
): boolean {
  const wanted = token(orderId);
  if (!wanted) return false;
  return token(getTransactionOrderId(transaction)) === wanted;
}

/**
 * A row's identity for de-duplication.
 *
 * `id` alone is not unique — see above — so the full signature is used. Status
 * is deliberately *not* part of it: one instalment reported twice as it moves
 * from `payment_received` to `invested` is still one instalment, and counting
 * both would double the money on screen.
 */
export function getTransactionIdentity(
  transaction: WealthTransactionItem,
): string {
  return [
    transaction.id ?? '',
    transaction.date,
    transaction.type,
    transaction.amount,
    getTransactionFundLabel(transaction),
  ].join('|');
}
