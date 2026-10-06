import {
  TransactionTimelineKey,
  TransactionTimelineState,
  type InvestmentOrderDetailsResponse,
  type WealthTransactionDetail,
} from '@/api/types/wealth';

export interface FirstOrderMilestones {
  activatedAt: string | null;
  firstInvestmentAt: string | null;
  isFirstInvestmentDone: boolean;
  unitAllocationAt: string | null;
  hasUnitsAllotted: boolean;
}

function isTimelineStepDone(timelineState: string | null | undefined): boolean {
  return timelineState?.trim().toLowerCase() === TransactionTimelineState.DONE;
}

function trimOptionalDate(dateInput: string | null | undefined): string | null {
  const trimmedDate = typeof dateInput === 'string' ? dateInput.trim() : '';
  return trimmedDate || null;
}

export function resolveFirstOrderMilestones(
  order: InvestmentOrderDetailsResponse | null | undefined,
  firstPurchase?: WealthTransactionDetail | null,
): FirstOrderMilestones {
  const paymentReceivedStep = firstPurchase?.timeline.find(
    (timelineStep) =>
      timelineStep.key === TransactionTimelineKey.PAYMENT_RECEIVED,
  );
  const unitsAllottedStep = firstPurchase?.timeline.find(
    (timelineStep) =>
      timelineStep.key === TransactionTimelineKey.UNITS_ALLOTTED,
  );
  const hasOrderAllottedUnits =
    order?.orderState === 'active' || order?.orderState === 'invested';

  const isFirstInvestmentDone = firstPurchase
    ? firstPurchase.moneyDebited === true
    : hasOrderAllottedUnits || (order?.pendingInvestmentAmount ?? 0) > 0;
  const hasUnitsAllotted = firstPurchase
    ? isTimelineStepDone(unitsAllottedStep?.state)
    : hasOrderAllottedUnits;

  const firstInvestmentAt = isTimelineStepDone(paymentReceivedStep?.state)
    ? trimOptionalDate(paymentReceivedStep?.at)
    : null;

  const recordedAllotmentAt = hasUnitsAllotted
    ? (trimOptionalDate(unitsAllottedStep?.at) ??
      trimOptionalDate(firstPurchase?.tradedOn))
    : null;

  const unitAllocationAt =
    recordedAllotmentAt ??
    trimOptionalDate(firstPurchase?.expectedAllotmentAt) ??
    trimOptionalDate(order?.firstAllotmentAt) ??
    trimOptionalDate(order?.unitsAllocationDate);

  return {
    activatedAt: trimOptionalDate(order?.activatedAt),
    firstInvestmentAt,
    isFirstInvestmentDone,
    unitAllocationAt,
    hasUnitsAllotted,
  };
}
