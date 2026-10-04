import {
  TransactionTimelineKey,
  TransactionTimelineState,
  WithdrawalPhase,
  type TransactionTimelineStep,
  type WealthTransactionDetail,
} from '@/api/types/wealth';
import { growDate } from '@/lib/wealth/grow-dashboard-model';
import {
  formatDetailDate,
  formatNav,
  formatPaidFrom,
  formatUnits,
  formatWithdrawalDate,
  formatWithdrawalTimestamp,
  getTransactionDayKey,
  isWithdrawal,
} from '@/lib/wealth/transaction-display';
import {
  isAwaitingWithdrawalTradeDate,
  isWithdrawalOverdue,
  normalizeWithdrawalPhase,
} from '@/lib/wealth/withdrawal';

export type TimelineMarkerKind =
  'done' | 'active' | 'failed' | 'pending' | 'skipped';

export interface TransactionTimelineItem {
  key: string;
  label: string;
  kind: TimelineMarkerKind;
  detail: string | null;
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

function stepsAwaitingTradeDate(
  timeline: TransactionTimelineStep[],
): TransactionTimelineStep[] {
  return timeline.map((step) => {
    if (step.key === TransactionTimelineKey.WITH_FUND_HOUSE) {
      return {
        ...step,
        state: TransactionTimelineState.PENDING,
        at: null,
        isCurrent: false,
      };
    }
    return {
      ...step,
      isCurrent: step.key === TransactionTimelineKey.REQUESTED,
    };
  });
}

function stepsWithFundHouseOnTradeDate(
  detail: WealthTransactionDetail,
): TransactionTimelineStep[] {
  const tradeDay = getTransactionDayKey(detail.tradeDate);
  return detail.timeline.map((step) => {
    const isDoneFundHouseStep =
      step.key === TransactionTimelineKey.WITH_FUND_HOUSE &&
      stepState(step) === TransactionTimelineState.DONE;
    const stepDay = getTransactionDayKey(step.at);
    const isStampedBeforeTradeDate =
      isDoneFundHouseStep && Boolean(tradeDay && stepDay && stepDay < tradeDay);
    if (!isStampedBeforeTradeDate) return step;
    return { ...step, at: detail.tradeDate ?? step.at };
  });
}

function withdrawalTimelineSteps(
  detail: WealthTransactionDetail,
): TransactionTimelineStep[] {
  const phase = normalizeWithdrawalPhase(detail.phase);
  if (isAwaitingWithdrawalTradeDate(phase, detail.tradeDate)) {
    return stepsAwaitingTradeDate(detail.timeline);
  }
  return stepsWithFundHouseOnTradeDate(detail);
}

function latestExpectedFact(
  detail: WealthTransactionDetail,
  subtitle: string | null,
): string | null {
  if (isWithdrawalOverdue(detail.latestBy))
    return 'Taking longer than expected';
  return formatWithdrawalDate(detail.latestBy) ?? subtitle;
}

function paidOutPartCount(detail: WealthTransactionDetail): number {
  return (detail.parts ?? []).filter(
    (part) => part.phase === WithdrawalPhase.PAID_OUT,
  ).length;
}

function withdrawalStepFacts(
  step: TransactionTimelineStep,
  kind: TimelineMarkerKind,
  detail: WealthTransactionDetail,
  subtitle: string | null,
): (string | null)[] | null {
  const isUnsettled = kind === 'pending' || kind === 'active';
  if (isUnsettled && step.key === TransactionTimelineKey.WITH_FUND_HOUSE) {
    const tradeDateLabel = growDate(detail.tradeDate);
    const fundHouseFact =
      tradeDateLabel && `Goes to the fund house on ${tradeDateLabel}`;
    return [subtitle ?? fundHouseFact];
  }
  if (isUnsettled && step.key === TransactionTimelineKey.CREDITED) {
    return [formatWithdrawalDate(detail.usuallyPaidOutBy) ?? subtitle];
  }
  if (isUnsettled && step.key === TransactionTimelineKey.LATEST_EXPECTED) {
    return [latestExpectedFact(detail, subtitle)];
  }
  if (step.key !== TransactionTimelineKey.PROCESSING_TO_BANK) return null;
  if (isUnsettled && !subtitle) {
    return ['Usually takes 1 business day to reflect in your bank account'];
  }
  if (paidOutPartCount(detail) > 1) {
    return ['Units sold and sale NAV are shown for each folio below.'];
  }
  return null;
}

function stepFacts(
  step: TransactionTimelineStep,
  kind: TimelineMarkerKind,
  detail: WealthTransactionDetail,
): (string | null)[] {
  const subtitle = step.subtitle?.trim() || null;
  if (isWithdrawal(detail.type)) {
    const withdrawalFacts = withdrawalStepFacts(step, kind, detail, subtitle);
    if (withdrawalFacts) return withdrawalFacts;
  }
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
  const steps = isWithdrawalTransaction
    ? withdrawalTimelineSteps(detail)
    : detail.timeline;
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
    };
  });
}
