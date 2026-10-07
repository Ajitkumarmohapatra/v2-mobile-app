import { getSipLifecyclePhase } from '@/api/services/wealth/sip-status-policy';
import {
  WithdrawalPhase,
  type InvestmentOrderListItem,
  type RecentWithdrawal,
  type WithdrawableFolio,
  type WithdrawalFolioAmount,
} from '@/api/types/wealth';
import { getOtpErrorCode, OTP_ERROR_COPY } from '@/lib/auth/otp-errors';
import {
  errorCopy,
  errorMessageIncludes,
  getErrorStatus,
  isInfraError,
} from '@/lib/errors';
import { formatRupees } from '@/lib/utils';
import { formatWealthDate } from '@/lib/wealth/next-payment-date';
import {
  formatTransactionAmount,
  getTransactionDayKey,
} from '@/lib/wealth/transaction-display';

const OTHER_HOLDINGS_KEY = 'other';
const OTHER_HOLDINGS_LABEL = 'Other holdings';

const PENDING_WITHDRAWAL_PHASES: ReadonlySet<string> = new Set([
  WithdrawalPhase.QUEUED,
  WithdrawalPhase.PLACED,
  WithdrawalPhase.PROCESSING,
]);

const PLACE_WITHDRAWAL_FAILED_COPY =
  "Couldn't start this withdrawal. Please try again.";
const PLACE_WITHDRAWAL_UNCONFIRMED_COPY =
  "We couldn't confirm this withdrawal. Please wait 10 minutes before trying again.";

export interface WithdrawalSource {
  key: string;
  investmentOrderId: string | null;
  label: string;
  withdrawableAmount: number;
  folios: WithdrawableFolio[];
  order: InvestmentOrderListItem | undefined;
}

export interface WithdrawalStripCopy {
  title: string;
  subtitle: string | null;
}

function toPaise(amount: number): number {
  return Math.round(amount * 100);
}

export function sumRupees(amounts: readonly number[]): number {
  const totalPaise = amounts.reduce(
    (total, amount) => total + toPaise(amount),
    0,
  );
  return totalPaise / 100;
}

export function normalizeWithdrawalPhase(
  phase: string | null | undefined,
): string {
  return phase?.trim().toLowerCase() ?? '';
}

export function isPendingWithdrawalPhase(phase: string): boolean {
  return PENDING_WITHDRAWAL_PHASES.has(phase);
}

export function isWithdrawalOverdue(
  latestBy: string | null | undefined,
  now = new Date(),
): boolean {
  const today = getTransactionDayKey(now);
  return Boolean(latestBy && today && today > latestBy);
}

export function isAwaitingWithdrawalTradeDate(
  phase: string,
  tradeDate: string | null | undefined,
  now = new Date(),
): boolean {
  const today = getTransactionDayKey(now);
  const tradeDay = getTransactionDayKey(tradeDate);
  const isTradeDateAhead = Boolean(today && tradeDay && tradeDay > today);
  return isPendingWithdrawalPhase(phase) && isTradeDateAhead;
}

export function withdrawalDisplayPhase(
  phase: string,
  tradeDate: string | null | undefined,
  now = new Date(),
): string {
  return isAwaitingWithdrawalTradeDate(phase, tradeDate, now)
    ? WithdrawalPhase.QUEUED
    : phase;
}

export function investmentKindLabel(order: InvestmentOrderListItem): string {
  if (order.systematic === false) return 'one-time';
  const frequency = order.frequency?.trim().toLowerCase() ?? '';
  return `${frequency} SIP`.trim();
}

export function withdrawalSourceLabel(
  investmentOrderId: string | null,
  order: InvestmentOrderListItem | undefined,
): string {
  if (!investmentOrderId) return OTHER_HOLDINGS_LABEL;
  if (!order || !(order.sipAmount > 0)) return 'Your investment';
  const plan = `${formatRupees(Math.round(order.sipAmount))} ${investmentKindLabel(order)}`;
  const goal = order.goal?.trim();
  return goal ? `${plan} · ${goal}` : plan;
}

function groupFoliosBySource(
  folios: readonly WithdrawableFolio[],
): Map<string, WithdrawableFolio[]> {
  const foliosBySourceKey = new Map<string, WithdrawableFolio[]>();
  for (const folio of folios) {
    const sourceKey = folio.investmentOrderId ?? OTHER_HOLDINGS_KEY;
    const sourceFolios = foliosBySourceKey.get(sourceKey) ?? [];
    foliosBySourceKey.set(sourceKey, [...sourceFolios, folio]);
  }
  return foliosBySourceKey;
}

export function buildWithdrawalSources(
  folios: readonly WithdrawableFolio[],
  orders: readonly InvestmentOrderListItem[] | undefined,
): WithdrawalSource[] {
  const ordersById = new Map((orders ?? []).map((order) => [order.id, order]));
  const sources = [...groupFoliosBySource(folios)].map(
    ([sourceKey, sourceFolios]): WithdrawalSource => {
      const investmentOrderId = sourceFolios[0].investmentOrderId;
      const order = investmentOrderId
        ? ordersById.get(investmentOrderId)
        : undefined;
      return {
        key: sourceKey,
        investmentOrderId,
        label: withdrawalSourceLabel(investmentOrderId, order),
        withdrawableAmount: sumRupees(
          sourceFolios.map((folio) => folio.withdrawableAmount),
        ),
        folios: sourceFolios,
        order,
      };
    },
  );

  return sources
    .filter((source) => source.withdrawableAmount > 0)
    .sort((a, b) => b.withdrawableAmount - a.withdrawableAmount);
}

/**
 * Investments with nothing withdrawable yet — live SIPs and orders whose money
 * is still getting invested. Shown on the withdraw screen so a user with only
 * unallotted money sees their investment instead of a "no investments" state.
 */
export function buildInvestingSources(
  orders: readonly InvestmentOrderListItem[] | undefined,
): WithdrawalSource[] {
  return (orders ?? [])
    .filter(
      (order) =>
        (order.pendingAmount ?? 0) > 0 ||
        getSipLifecyclePhase(order.status) === 'live',
    )
    .map((order) => ({
      key: order.id,
      investmentOrderId: order.id,
      label: withdrawalSourceLabel(order.id, order),
      withdrawableAmount: 0,
      folios: [],
      order,
    }));
}

export function allocateWithdrawal(
  source: WithdrawalSource,
  amount: number,
  folioNumbers?: readonly string[],
): WithdrawalFolioAmount[] | null {
  const amountInPaise = toPaise(amount);
  const hasWholePaise = Math.abs(amount * 100 - amountInPaise) <= 0.000001;
  if (!Number.isFinite(amount) || amountInPaise <= 0 || !hasWholePaise) {
    return null;
  }

  const selectedFolioNumbers = new Set(
    folioNumbers ?? source.folios.map((folio) => folio.folioNumber),
  );
  const selectedFolios = source.folios.filter((folio) =>
    selectedFolioNumbers.has(folio.folioNumber),
  );
  const hasUnknownFolio = selectedFolios.length !== selectedFolioNumbers.size;
  const hasDuplicateFolio =
    new Set(selectedFolios.map((folio) => folio.folioNumber)).size !==
    selectedFolios.length;
  if (hasUnknownFolio || hasDuplicateFolio) return null;

  const largestFoliosFirst = [...selectedFolios].sort(
    (a, b) => b.withdrawableAmount - a.withdrawableAmount,
  );
  const folioAllocations: WithdrawalFolioAmount[] = [];
  let remainingPaise = amountInPaise;
  for (const folio of largestFoliosFirst) {
    if (remainingPaise === 0) break;
    const allocatedPaise = Math.min(
      remainingPaise,
      toPaise(folio.withdrawableAmount),
    );
    if (allocatedPaise <= 0) continue;
    folioAllocations.push({
      folioNumber: folio.folioNumber,
      amount: allocatedPaise / 100,
    });
    remainingPaise -= allocatedPaise;
  }
  return remainingPaise === 0 ? folioAllocations : null;
}

export function isWithdrawalAlreadyPlaced(error: unknown): boolean {
  return getErrorStatus(error) === 409;
}

export function isWithdrawalAmountRejected(error: unknown): boolean {
  const isAmountMessage =
    errorMessageIncludes(error, 'to withdraw') ||
    errorMessageIncludes(error, 'be withdrawn from');
  return getErrorStatus(error) === 400 && isAmountMessage;
}

function isWithdrawalPlacementOutcomeUnknown(error: unknown): boolean {
  const status = getErrorStatus(error);
  const isServerError = status !== null && status >= 500;
  return (
    getOtpErrorCode(error) !== null || isInfraError(error) || isServerError
  );
}

export function placeWithdrawalErrorCopy(error: unknown): string {
  if (isWithdrawalPlacementOutcomeUnknown(error)) {
    return PLACE_WITHDRAWAL_UNCONFIRMED_COPY;
  }
  if (isWithdrawalAmountRejected(error)) {
    return 'The amount you can withdraw just changed. Check it and try again.';
  }
  if (errorMessageIncludes(error, 'one fund')) {
    return 'A withdrawal can come from one fund only. Try a smaller amount.';
  }
  return errorCopy(error, {
    codeCopy: OTP_ERROR_COPY,
    api: 'wealth/withdrawals',
    fallback: PLACE_WITHDRAWAL_FAILED_COPY,
  });
}

export function withdrawalStripCopy(
  withdrawal: RecentWithdrawal,
): WithdrawalStripCopy {
  const amount = formatTransactionAmount(withdrawal.amount);

  switch (withdrawalDisplayPhase(withdrawal.phase, withdrawal.tradeDate)) {
    case WithdrawalPhase.QUEUED: {
      const tradeDate = formatWealthDate(withdrawal.tradeDate);
      return {
        title: `${amount} withdrawal requested`,
        subtitle: tradeDate ? `Goes to the fund house on ${tradeDate}` : null,
      };
    }
    case WithdrawalPhase.PLACED:
    case WithdrawalPhase.PROCESSING: {
      if (isWithdrawalOverdue(withdrawal.latestBy)) {
        return {
          title: `${amount} withdrawal delayed`,
          subtitle: 'Taking longer than expected',
        };
      }
      const expectedBy = formatWealthDate(
        withdrawal.isLate ? withdrawal.latestBy : withdrawal.usuallyPaidOutBy,
      );
      return {
        title: `${amount} withdrawal in progress`,
        subtitle: expectedBy ? `Expected by ${expectedBy}` : null,
      };
    }
    case WithdrawalPhase.PAID_OUT:
      return {
        title: 'Withdrawal paid out',
        subtitle: `${amount} requested · Paid out to your bank`,
      };
    case WithdrawalPhase.PARTLY_PAID_OUT:
      return {
        title: 'Withdrawal partly paid out',
        subtitle: `${amount} requested · Part of it was not paid out`,
      };
    case WithdrawalPhase.NOT_ACCEPTED:
      return {
        title: `${amount} withdrawal not accepted`,
        subtitle: 'Nothing was sold',
      };
    case WithdrawalPhase.REVERSED:
      return {
        title: `${amount} withdrawal reversed`,
        subtitle: null,
      };
    default:
      return {
        title: `${amount} withdrawal`,
        subtitle: 'View status',
      };
  }
}

export function pendingWithdrawalsStripCopy(
  pendingWithdrawals: readonly RecentWithdrawal[],
): WithdrawalStripCopy | null {
  if (pendingWithdrawals.length === 0) return null;
  if (pendingWithdrawals.length === 1) {
    return withdrawalStripCopy(pendingWithdrawals[0]);
  }
  const totalAmount = sumRupees(
    pendingWithdrawals.map((withdrawal) => withdrawal.amount),
  );
  return {
    title: `${formatTransactionAmount(totalAmount)} withdrawal in progress`,
    subtitle: 'View withdrawal orders',
  };
}
