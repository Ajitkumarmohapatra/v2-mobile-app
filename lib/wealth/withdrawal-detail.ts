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
  getTransactionDayKey,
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
  [WithdrawalPhase.QUEUED]: {
    title: 'Withdrawal requested',
    badge: 'Awaiting fund house',
    tone: TransactionTone.INFO,
  },
  [WithdrawalPhase.PLACED]: {
    title: 'Withdrawal placed',
    badge: 'Sent to the fund house',
    tone: TransactionTone.INFO,
  },
  [WithdrawalPhase.PROCESSING]: {
    title: 'Withdrawal in progress',
    badge: 'Processing',
    tone: TransactionTone.INFO,
  },
  [WithdrawalPhase.PAID_OUT]: {
    title: 'Paid out to your bank',
    badge: 'Paid out',
    tone: TransactionTone.SUCCESS,
  },
  [WithdrawalPhase.PARTLY_PAID_OUT]: {
    title: 'Partly paid out',
    badge: 'Some folios were not paid out',
    tone: TransactionTone.WARNING,
  },
  [WithdrawalPhase.NOT_ACCEPTED]: {
    title: "Fund house didn't accept it",
    badge: 'Nothing was sold',
    tone: TransactionTone.ERROR,
  },
  [WithdrawalPhase.REVERSED]: {
    title: 'Withdrawal reversed',
    badge: 'Needs your attention',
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
  return phase === WithdrawalPhase.NOT_ACCEPTED ? 'None' : 'Not available yet';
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
  const isDelayed = isOpen && detail.isLate === true;
  const isAccepted =
    !detail.isLate &&
    (isPendingWithdrawalPhase(phase) || phase === WithdrawalPhase.PAID_OUT);
  const statusTone = phase ? null : transactionTone(detail.tone, detail.status);
  const title = phasePresentation?.title ?? detail.headline ?? statusLabel;

  if (isDelayed) {
    return {
      title,
      badge: 'Taking longer than usual',
      tone: TransactionTone.WARNING,
      isOpen,
      isAccepted,
    };
  }
  return {
    title,
    badge: phasePresentation?.badge ?? statusLabel,
    tone: phasePresentation?.tone ?? statusTone,
    isOpen,
    isAccepted,
  };
}

function tradeDateLabel(detail: WealthTransactionDetail, now: Date): string {
  const tradeDay = getTransactionDayKey(detail.tradeDate);
  if (tradeDay && tradeDay === getTransactionDayKey(now)) return 'Today';
  return formatWithdrawalDate(detail.tradeDate) ?? 'Updating';
}

export function withdrawalPayoutPresentation(
  detail: WealthTransactionDetail,
  now = new Date(),
): WithdrawalPayoutPresentation | null {
  if (!withdrawalPresentation(detail).isOpen) return null;

  if (detail.isLate) {
    return {
      label: 'Payout expected by',
      value: formatWithdrawalDate(detail.latestBy) ?? 'Updating',
      subtitle: 'Taking longer than usual. Talk to us if you need help.',
    };
  }

  const usualPayoutDate = formatWithdrawalDate(detail.usuallyPaidOutBy);
  const subtitle = usualPayoutDate
    ? `The fund house usually pays out by ${usualPayoutDate}`
    : null;
  const phase = detailDisplayPhase(detail, now);

  if (phase === WithdrawalPhase.QUEUED) {
    return {
      label: 'Goes to the fund house on',
      value: tradeDateLabel(detail, now),
      subtitle,
    };
  }
  if (phase === WithdrawalPhase.PLACED) {
    return {
      label: 'Sent to the fund house',
      value: tradeDateLabel(detail, now),
      subtitle,
    };
  }
  return {
    label: 'Fund house usually pays out by',
    value: usualPayoutDate ?? 'Updating',
    subtitle,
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
