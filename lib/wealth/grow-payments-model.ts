import type {
  FailedPayment,
  InvestmentOrderListItem,
  PendingPayment,
  WithdrawalInProgress,
} from '../../api/types/wealth/portfolio.types';
import {
  TransactionDisplayStatus,
  TransactionDisplayType,
  TransactionOrderKind,
  type WealthTransactionItem,
} from '../../api/types/wealth/transaction.types';
import { statusToken, token } from './transaction-identity';

const PAYMENT_RECEIVED = statusToken(TransactionDisplayStatus.PAYMENT_RECEIVED);
const FAILED = statusToken(TransactionDisplayStatus.FAILED);
const SUBMITTED = statusToken(TransactionDisplayStatus.SUBMITTED);
const PROCESSING = statusToken(TransactionDisplayStatus.PROCESSING);

function isInvestment(row: WealthTransactionItem): boolean {
  return token(row.type) === TransactionDisplayType.INVESTMENT;
}

function isWithdrawalRow(row: WealthTransactionItem): boolean {
  return token(row.type) === TransactionDisplayType.WITHDRAWAL;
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

const INSUFFICIENT_FUNDS_CODES = new Set([
  'insufficient_funds',
  'balance_insufficient',
]);
const MANDATE_CODES = new Set([
  'mandate_cancelled',
  'inactive_mandate',
  'mandate_unregistered',
  'mandate_payment_failed',
]);
const MANDATE_WORDS = /auto-?pay|mandate/;
const MANDATE_DEAD_WORDS = /cancel|active|unregister|declin|approv/;

export function failedPaymentCode(
  failureCode: string | null | undefined,
  failureReason: string | null | undefined,
): FailedPayment['code'] {
  const code = token(failureCode);
  if (INSUFFICIENT_FUNDS_CODES.has(code)) return 'insufficient_funds';
  if (MANDATE_CODES.has(code)) return 'mandate_cancelled';
  const reason = token(failureReason);
  if (reason.includes('balance') || reason.includes('insufficient'))
    return 'insufficient_funds';
  if (MANDATE_WORDS.test(reason) && MANDATE_DEAD_WORDS.test(reason))
    return 'mandate_cancelled';
  return 'other';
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

export function deriveFailedPayments(
  rows: readonly WealthTransactionItem[],
): FailedPayment[] {
  return rows
    .filter((row) => isInvestment(row) && statusToken(row.status) === FAILED)
    .map((row) => ({
      transactionId: row.id,
      investmentOrderId: row.investmentOrderId ?? null,
      amount: row.amount,
      failedOn: rowDate(row),
      code: failedPaymentCode(row.failureCode, row.failureReason),
      retryable: false,
      reason: row.failureReason?.trim() || null,
    }));
}

const WITHDRAWAL_STAGE: Readonly<
  Record<string, WithdrawalInProgress['stage'] | undefined>
> = {
  [PROCESSING]: 'requested',
  [SUBMITTED]: 'sold',
};

function inProgressWithdrawals(
  rows: readonly WealthTransactionItem[],
): WealthTransactionItem[] {
  return rows.filter(
    (row) => isWithdrawalRow(row) && WITHDRAWAL_STAGE[statusToken(row.status)],
  );
}

export function withdrawalInProgressIds(
  rows: readonly WealthTransactionItem[],
): string[] {
  return inProgressWithdrawals(rows).map((row) => row.id);
}

export function deriveWithdrawalsInProgress(
  rows: readonly WealthTransactionItem[],
  expectedCreditOnById: ReadonlyMap<string, string | null>,
): WithdrawalInProgress[] {
  return inProgressWithdrawals(rows).map((row) => ({
    redemptionOrderId: row.redemptionOrderId?.trim() || row.id,
    transactionId: row.id,
    amount: row.amount,
    requestedOn: rowDate(row),
    stage: WITHDRAWAL_STAGE[statusToken(row.status)] ?? 'requested',
    expectedCreditOn: expectedCreditOnById.get(row.id) ?? null,
  }));
}
