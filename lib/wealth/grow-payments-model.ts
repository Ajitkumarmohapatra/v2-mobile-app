import type {
  InvestmentOrderListItem,
  PendingPayment,
} from '../../api/types/wealth/portfolio.types';
import {
  TransactionDisplayStatus,
  TransactionDisplayType,
  TransactionOrderKind,
  type WealthTransactionItem,
} from '../../api/types/wealth/transaction.types';
import { statusToken, token } from './transaction-identity';

const PAYMENT_RECEIVED = statusToken(TransactionDisplayStatus.PAYMENT_RECEIVED);

function isInvestment(row: WealthTransactionItem): boolean {
  return token(row.type) === TransactionDisplayType.INVESTMENT;
}

function rowDate(row: WealthTransactionItem): string | null {
  return row.date?.trim() || null;
}

export function pendingOrderKind(
  row: Pick<WealthTransactionItem, 'orderKind' | 'investmentOrderId'>,
  ordersById: ReadonlyMap<string, InvestmentOrderListItem>,
): PendingPayment['orderKind'] {
  const kind = token(row.orderKind) || null;
  const order = row.investmentOrderId
    ? ordersById.get(row.investmentOrderId)
    : undefined;
  if (
    kind === TransactionOrderKind.LUMPSUM ||
    (kind === null && order?.systematic === false)
  )
    return 'lumpsum';
  const frequency = token(order?.frequency);
  if (frequency === 'daily' || frequency === 'monthly') return frequency;
  return kind === TransactionOrderKind.SIP ? 'sip' : null;
}

export function derivePendingPayments(
  rows: readonly WealthTransactionItem[],
  ordersById: ReadonlyMap<string, InvestmentOrderListItem>,
): PendingPayment[] {
  return rows
    .filter(
      (row) =>
        isInvestment(row) && statusToken(row.status) === PAYMENT_RECEIVED,
    )
    .map((row) => ({
      transactionId: row.id,
      investmentOrderId: row.investmentOrderId ?? null,
      orderKind: pendingOrderKind(row, ordersById),
      amount: row.amount,
      debitedOn: rowDate(row),
      expectedAllotmentAt: row.expectedAllotmentAt ?? null,
      latestAllotmentAt: null,
      late: false,
    }));
}
