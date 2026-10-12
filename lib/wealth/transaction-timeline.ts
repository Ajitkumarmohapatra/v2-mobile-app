import {
  TransactionTimelineKey,
  TransactionTimelineState,
  type TransactionTimelineStep,
  type WealthTransactionDetail,
} from '@/api/types/wealth';
import {
  formatDetailDate,
  formatNav,
  formatPaidFrom,
  formatUnits,
  formatWithdrawalTimestamp,
  isWithdrawal,
} from '@/lib/wealth/transaction-display';

export type TimelineMarkerKind =
  'done' | 'active' | 'failed' | 'pending' | 'skipped';

export interface TransactionTimelineItem {
  key: string;
  label: string;
  kind: TimelineMarkerKind;
  detail: string | null;
  dateLabel?: string | null;
  completed?: boolean;
}

const DETAIL_SEPARATOR = ' • ';

function stepState(step: TransactionTimelineStep): string {
  return step.state?.trim().toLowerCase() ?? '';
}

function markerKind(
  step: TransactionTimelineStep,
  isWithdrawalTimeline: boolean,
): TimelineMarkerKind {
  const state = stepState(step);
  if (state === TransactionTimelineState.DONE) return 'done';
  if (state === TransactionTimelineState.FAILED) return 'failed';
  if (isWithdrawalTimeline && state === TransactionTimelineState.SKIPPED) {
    return 'skipped';
  }
  return 'pending';
}

function markerKinds(
  steps: TransactionTimelineStep[],
  isWithdrawalTimeline: boolean,
): TimelineMarkerKind[] {
  const kinds = steps.map((step) => markerKind(step, isWithdrawalTimeline));
  const hasBackendCurrentStep = steps.some((step) => step.isCurrent === true);
  if (hasBackendCurrentStep) {
    return kinds.map((kind, index) => {
      const canBecomeActive = kind === 'done' || kind === 'pending';
      return steps[index].isCurrent && canBecomeActive ? 'active' : kind;
    });
  }
  if (kinds.includes('failed') || !kinds.includes('done')) return kinds;
  const activeIndex = steps.findIndex(
    (step) => stepState(step) === TransactionTimelineState.PENDING,
  );
  return kinds.map((kind, index) => (index === activeIndex ? 'active' : kind));
}

function stepFacts(
  step: TransactionTimelineStep,
  kind: TimelineMarkerKind,
  detail: WealthTransactionDetail,
): (string | null)[] {
  const subtitle = step.subtitle?.trim() || null;
  // Withdrawal copy, including failure reasons, is composed by the backend.
  if (isWithdrawal(detail.type)) return [subtitle];
  if (kind === 'failed')
    return [detail.failureReason?.trim() || null, subtitle];
  if (step.key === TransactionTimelineKey.PAYMENT_RECEIVED) {
    const bank = detail.bankName?.trim() || null;
    const composeBank =
      subtitle === bank || (subtitle === null && kind === 'done');
    return [composeBank ? formatPaidFrom(bank, detail.accountLast4) : subtitle];
  }
  if (kind !== 'done') return [subtitle];
  if (step.key === TransactionTimelineKey.UNITS_ALLOTTING) {
    const nav = formatNav(detail.purchasedPrice);
    return [subtitle, nav && `NAV ${nav}`];
  }
  if (step.key === TransactionTimelineKey.UNITS_ALLOTTED) {
    const units = formatUnits(detail.allottedUnits);
    const folio = detail.folioNumber?.trim() || null;
    return [units && `${units} units`, folio && `Folio ${folio}`, subtitle];
  }
  return [subtitle];
}

export function buildTransactionTimeline(
  detail: WealthTransactionDetail,
): TransactionTimelineItem[] {
  const isWithdrawalTransaction = isWithdrawal(detail.type);
  const steps = detail.timeline;
  const kinds = markerKinds(steps, isWithdrawalTransaction);
  const headline = detail.headline?.trim() ?? '';
  const formatTimestamp = isWithdrawalTransaction
    ? formatWithdrawalTimestamp
    : formatDetailDate;
  return steps.map((step, index) => {
    const kind = kinds[index];
    const state = stepState(step);
    const isDone = state === TransactionTimelineState.DONE;
    const isSettled = isDone || state === TransactionTimelineState.FAILED;
    const stamp = isSettled ? formatTimestamp(step.at) : null;
    const parts = [stamp, ...stepFacts(step, kind, detail)].filter(
      (part): part is string =>
        !!part && (isWithdrawalTransaction || !headline.includes(part)),
    );
    return {
      key: `${step.key}-${index}`,
      label: step.label,
      kind,
      completed: isWithdrawalTransaction ? isDone : undefined,
      detail: parts.length ? parts.join(DETAIL_SEPARATOR) : null,
      dateLabel: step.dateLabel?.trim() || null,
    };
  });
}
