import {
  TransactionDisplayStatus,
  TransactionTone,
  WithdrawalPhase,
  type WealthTransactionDetail,
  type WithdrawalDetailPart,
} from '@/api/types/wealth';
import type { TransactionDetailRow } from '@/components/app/wealth/transactions/detail/transaction-detail-rows';
import {
  formatDetailDate,
  formatNav,
  formatPaidFrom,
  formatTransactionAmount,
  formatUnits,
  formatWithdrawalDate,
  transactionStatusLabel,
  transactionTone,
} from '@/lib/wealth/transaction-display';
import {
  isPendingWithdrawalPhase,
  normalizeWithdrawalPhase,
  withdrawalDisplayPhase,
} from '@/lib/wealth/withdrawal';

interface WithdrawalPhasePresentation {
  title: string;
  badge: string;
  tone: TransactionTone;
}

export interface WithdrawalPresentation {
  title: string;
  badge: string;
  tone: TransactionTone | null;
  isOpen: boolean;
  isAccepted: boolean;
}

export interface WithdrawalPayoutPresentation {
  label: string;
  value: string;
  subtitle: string | null;
}

const WITHDRAWAL_PHASE_PRESENTATION: Partial<
  Record<string, WithdrawalPhasePresentation>
> = {
  // Only OTP-verified requests reach these screens, so queued is confirmed too.
  [WithdrawalPhase.QUEUED]: {
    title: 'Withdrawal confirmed',
    badge: 'Confirmed',
    tone: TransactionTone.INFO,
  },
  [WithdrawalPhase.PLACED]: {
    title: 'Withdrawal confirmed',
    badge: 'Confirmed',
    tone: TransactionTone.INFO,
  },
  [WithdrawalPhase.PROCESSING]: {
    title: 'Withdrawal processing',
    badge: 'Processing',
    tone: TransactionTone.INFO,
  },
  [WithdrawalPhase.PAID_OUT]: {
    title: 'Withdrawal processed',
    badge: 'Processed',
    tone: TransactionTone.SUCCESS,
  },
  [WithdrawalPhase.PARTLY_PAID_OUT]: {
    title: 'Withdrawal partially processed',
    badge: 'Partially processed',
    tone: TransactionTone.WARNING,
  },
  [WithdrawalPhase.NOT_ACCEPTED]: {
    title: 'Withdrawal unsuccessful',
    badge: 'Unsuccessful',
    tone: TransactionTone.ERROR,
  },
  [WithdrawalPhase.CANCELLED]: {
    title: 'Withdrawal cancelled',
    badge: 'Cancelled',
    tone: TransactionTone.INFO,
  },
  [WithdrawalPhase.REVERSED]: {
    title: 'Withdrawal reversed',
    badge: 'Reversed',
    tone: TransactionTone.ERROR,
  },
} satisfies Record<WithdrawalPhase, WithdrawalPhasePresentation>;

const OPEN_TRANSACTION_STATUSES: ReadonlySet<string> = new Set([
  TransactionDisplayStatus.SUBMITTED,
  TransactionDisplayStatus.PROCESSING,
]);

function detailDisplayPhase(
  detail: WealthTransactionDetail,
  now = new Date(),
): string {
  return withdrawalDisplayPhase(
    normalizeWithdrawalPhase(detail.phase),
    detail.tradeDate,
    now,
  );
}

function findPhasePresentation(
  phase: string,
): WithdrawalPhasePresentation | undefined {
  return Object.hasOwn(WITHDRAWAL_PHASE_PRESENTATION, phase)
    ? WITHDRAWAL_PHASE_PRESENTATION[phase]
    : undefined;
}

function unitsSoldLabel(units: number | null, phase: string | null): string {
  const formattedUnits = formatUnits(units);
  if (formattedUnits) return formattedUnits;
  return phase === WithdrawalPhase.NOT_ACCEPTED ||
    phase === WithdrawalPhase.CANCELLED
    ? 'None'
    : 'Not available yet';
}

function formatOptionalAmount(amount: number | null): string | null {
  return amount == null ? null : formatTransactionAmount(amount);
}

export function folioPartKey(
  part: WithdrawalDetailPart,
  index: number,
): string {
  return `${part.folioNumber ?? 'folio'}-${index}`;
}

export function withdrawalPartPresentation(
  part: WithdrawalDetailPart,
  tradeDate: string | null | undefined,
) {
  const phasePresentation = findPhasePresentation(
    withdrawalDisplayPhase(normalizeWithdrawalPhase(part.phase), tradeDate),
  );
  return {
    title: phasePresentation?.title ?? 'Status unavailable',
    tone: phasePresentation?.tone ?? null,
  };
}

export function withdrawalPresentation(
  detail: WealthTransactionDetail,
): WithdrawalPresentation {
  const phase = detailDisplayPhase(detail);
  const phasePresentation = findPhasePresentation(phase);
  const statusLabel = transactionStatusLabel(detail.statusLabel, detail.status);
  const isOpen = phase
    ? isPendingWithdrawalPhase(phase)
    : OPEN_TRANSACTION_STATUSES.has(detail.status);
  const isAccepted =
    !detail.isLate &&
    (isPendingWithdrawalPhase(phase) || phase === WithdrawalPhase.PAID_OUT);
  const statusTone = phase ? null : transactionTone(detail.tone, detail.status);
  const title =
    detail.headline?.trim() || phasePresentation?.title || statusLabel;

  return {
    title,
    badge:
      detail.statusLabel?.trim() || phasePresentation?.badge || statusLabel,
    // Status-derived tone would turn a partial payout green; phase keeps it amber.
    tone: phasePresentation?.tone ?? statusTone,
    isOpen,
    isAccepted,
  };
}

export function withdrawalPayoutPresentation(
  detail: WealthTransactionDetail,
): WithdrawalPayoutPresentation | null {
  if (!withdrawalPresentation(detail).isOpen) return null;
  return {
    label: detail.isLate ? 'Originally expected by' : 'Expected by',
    value: formatWithdrawalDate(detail.usuallyPaidOutBy) ?? 'Updating',
    subtitle: detail.subText?.trim() || null,
  };
}

export function withdrawalDetailRows(
  detail: WealthTransactionDetail,
  sourceLabel: string,
): TransactionDetailRow[] {
  const parts = detail.parts ?? [];
  const hasSinglePart = parts.length <= 1;
  const onlyPart = parts[0];
  const rows: TransactionDetailRow[] = [
    {
      key: 'withdrawal-id',
      label: 'Withdrawal ID',
      value:
        detail.withdrawalId ??
        detail.redemptionOrderId ??
        detail.txnId ??
        detail.id,
      copyable: true,
      multiline: true,
    },
    { key: 'from', label: 'From', value: sourceLabel, multiline: true },
    {
      key: 'requested',
      label: 'Requested',
      value: formatTransactionAmount(detail.amount),
    },
    {
      key: 'units',
      label: 'Units sold',
      multiline: true,
      value: hasSinglePart
        ? unitsSoldLabel(
            onlyPart?.redeemedUnits ?? detail.allottedUnits,
            detail.phase ?? null,
          )
        : 'See folios below',
    },
  ];

  const saleNav = onlyPart?.redeemedPrice ?? detail.purchasedPrice;
  if (hasSinglePart && saleNav != null) {
    rows.push({ key: 'nav', label: 'Sale NAV', value: formatNav(saleNav) });
  }
  if (parts.length === 0 && detail.folioNumber) {
    rows.push({
      key: 'folio',
      label: 'Folio number',
      value: detail.folioNumber,
      copyable: true,
      multiline: true,
    });
  }
  rows.push(
    {
      key: 'trade-date',
      label: 'Trade date',
      value: formatDetailDate(detail.tradedOn ?? detail.tradeDate),
    },
    {
      key: 'bank',
      label: 'To',
      value:
        formatPaidFrom(detail.bankName, detail.accountLast4) ??
        'Registered payout bank',
    },
  );
  return rows;
}

export function withdrawalPartRows(
  part: WithdrawalDetailPart,
): TransactionDetailRow[] {
  return [
    {
      key: 'folio',
      label: 'Folio number',
      value: part.folioNumber,
      copyable: true,
      multiline: true,
    },
    {
      key: 'requested',
      label: 'Requested',
      value: formatOptionalAmount(part.amount),
    },
    {
      key: 'units',
      label: 'Units sold',
      multiline: true,
      value: unitsSoldLabel(part.redeemedUnits, part.phase),
    },
    { key: 'nav', label: 'Sale NAV', value: formatNav(part.redeemedPrice) },
    {
      key: 'proceeds',
      label: 'Sale proceeds',
      value: formatOptionalAmount(part.redeemedAmount),
    },
    {
      key: 'paid-out',
      label: 'Paid out on',
      value: formatDetailDate(part.paidOutAt),
    },
  ];
}
