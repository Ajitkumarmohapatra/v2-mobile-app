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
} from '@/lib/wealth/transaction-display';

export type TimelineMarkerKind = 'done' | 'active' | 'failed' | 'pending';

export interface TransactionTimelineItem {
  key: string;
  label: string;
  kind: TimelineMarkerKind;
  detail: string | null;
}

const DETAIL_SEPARATOR = ' • ';
const IN_PROGRESS_DURATION = 'This usually takes 3–4 business days';

function stepState(step: TransactionTimelineStep): string {
  return step.state?.trim().toLowerCase() ?? '';
}

function markerKind(step: TransactionTimelineStep): TimelineMarkerKind {
  const state = stepState(step);
  if (state === TransactionTimelineState.DONE) return 'done';
  if (state === TransactionTimelineState.FAILED) return 'failed';
  return 'pending';
}

function markerKinds(steps: TransactionTimelineStep[]): TimelineMarkerKind[] {
  const kinds = steps.map(markerKind);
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
  if (kind === 'failed') return [detail.failureReason?.trim() || subtitle];
  if (step.key === TransactionTimelineKey.PAYMENT_RECEIVED) {
    const bank = detail.bankName?.trim() || null;
    const paidFrom =
      subtitle === bank ? formatPaidFrom(bank, detail.accountLast4) : subtitle;
    return [paidFrom];
  }
  if (kind === 'active') return [IN_PROGRESS_DURATION];
  if (kind === 'pending') return [];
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
  const kinds = markerKinds(detail.timeline);
  const headline = detail.headline?.trim() ?? '';
  return detail.timeline.map((step, index) => {
    const kind = kinds[index];
    const settled = kind === 'done' || kind === 'failed';
    const stamp = settled ? formatDetailDate(step.at) : null;
    const parts = [stamp, ...stepFacts(step, kind, detail)].filter(
      (part): part is string => !!part && !headline.includes(part),
    );
    return {
      key: `${step.key}-${index}`,
      label: step.label,
      kind,
      detail: parts.length ? parts.join(DETAIL_SEPARATOR) : null,
    };
  });
}
