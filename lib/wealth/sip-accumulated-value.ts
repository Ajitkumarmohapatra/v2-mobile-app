import type { WealthTransactionItem } from '@/api/types/wealth';

import {
  belongsToOrder,
  getTransactionIdentity,
  statusToken,
  token,
} from './transaction-identity';

const ACCUMULATED_STATUSES = new Set([
  'paymentreceived',
  'invested',
  'successful',
  'success',
  'completed',
]);

/** Transaction types that take money out rather than put it in. */
const OUTBOUND_TYPES = new Set(['withdrawal', 'redemption', 'redeem']);

/**
 * Amount whose fund allocation may be presented for one SIP.
 *
 * Before setup completes, the configured instalment describes where the first
 * debit will go. Once live, only this order's accumulated debits are truthful;
 * a missing total must not fall back to the recurring amount.
 */
export function resolveSipAllocationAmount(
  accumulatedValue: number | null,
  recurringAmount: number,
  isSetupIncomplete: boolean,
): number | null {
  return isSetupIncomplete ? recurringAmount : accumulatedValue;
}

function isOutbound(item: WealthTransactionItem): boolean {
  const type = token(item.type);
  return (
    OUTBOUND_TYPES.has(type) ||
    type.includes('withdraw') ||
    type.includes('redeem') ||
    type.includes('redemption')
  );
}

/**
 * Total debited for `orderId`, or null when this order has no such debit.
 *
 * Null rather than `₹0`: an order with no instalment yet has nothing to report,
 * and a zero there reads as a failed payment. Callers render it as `—`.
 */
export function resolveAccumulatedValue(
  transactions: readonly WealthTransactionItem[] | undefined,
  orderId: string | null | undefined,
): number | null {
  if (!transactions || !token(orderId)) return null;

  const seen = new Set<string>();
  let total = 0;
  let matched = false;

  for (const item of transactions) {
    if (!belongsToOrder(item, orderId)) continue;
    if (isOutbound(item)) continue;
    if (!ACCUMULATED_STATUSES.has(statusToken(item.status))) continue;

    const key = getTransactionIdentity(item);
    if (seen.has(key)) continue;
    seen.add(key);

    total += Number.isFinite(item.amount) ? item.amount : 0;
    matched = true;
  }

  return matched ? total : null;
}
