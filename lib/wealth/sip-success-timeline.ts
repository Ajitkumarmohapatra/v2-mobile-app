export type InvestmentTimelineState = 'done' | 'upcoming';

export const INVESTMENT_TIMELINE_NEXT_BADGE = 'NEXT';

export interface InvestmentTimelineMilestone {
  key: 'mandate' | 'placed' | 'debit' | 'units';
  title: string;
  description: string;
  state: InvestmentTimelineState;
  badge?: string;
}

export interface InvestmentTimelineInput {
  activatedAtLabel?: string | null;
  firstInvestmentDateLabel?: string | null;
  unitAllocationDate?: string | null;
  mandateConfirmedLabel?: string | null;
  isSip?: boolean;
  isFirstInvestmentDone?: boolean;
  hasUnitsAllotted?: boolean;
}

export interface SipReminderCopyInput {
  amountLabel: string;
  firstPaymentDate?: string | null;
}

export function buildInvestmentLiveSubtitle(
  contributionLabel: string,
  goalLabel?: string | null,
): string {
  const goal = goalLabel?.trim();
  return goal ? `${contributionLabel} · ${goal}` : contributionLabel;
}

function resolveUnitAllocationDescription(
  unitAllocationDate: string | null | undefined,
  hasUnitsAllotted: boolean,
): string {
  if (!unitAllocationDate) return 'NA';
  return hasUnitsAllotted
    ? unitAllocationDate
    : `Expected ${unitAllocationDate}`;
}

export function buildInvestmentOrderTimeline({
  activatedAtLabel,
  firstInvestmentDateLabel,
  unitAllocationDate,
  mandateConfirmedLabel,
  isSip = true,
  isFirstInvestmentDone = false,
  hasUnitsAllotted = false,
}: InvestmentTimelineInput): InvestmentTimelineMilestone[] {
  const unitsAllottedMilestone: InvestmentTimelineMilestone = {
    key: 'units',
    title: 'Units allotted',
    description: resolveUnitAllocationDescription(
      unitAllocationDate,
      hasUnitsAllotted,
    ),
    state: hasUnitsAllotted ? 'done' : 'upcoming',
  };

  if (!isSip) {
    if (!hasUnitsAllotted) {
      unitsAllottedMilestone.badge = INVESTMENT_TIMELINE_NEXT_BADGE;
    }

    return [
      {
        key: 'placed',
        title: 'Order placed',
        description: activatedAtLabel ?? 'NA',
        state: 'done',
      },
      unitsAllottedMilestone,
    ];
  }

  const milestones: InvestmentTimelineMilestone[] = [
    {
      key: 'mandate',
      title: 'AutoPay confirmed',
      description: mandateConfirmedLabel ?? 'NA',
      state: 'done',
    },
    {
      key: 'placed',
      title: 'Order placed',
      description: activatedAtLabel ?? 'NA',
      state: 'done',
    },
    {
      key: 'debit',
      title: 'First investment',
      description: firstInvestmentDateLabel ?? 'NA',
      state: isFirstInvestmentDone ? 'done' : 'upcoming',
    },
    unitsAllottedMilestone,
  ];

  const nextMilestone = milestones.find(
    (milestone) => milestone.state === 'upcoming',
  );
  if (nextMilestone) nextMilestone.badge = INVESTMENT_TIMELINE_NEXT_BADGE;

  return milestones;
}

export function buildSipBalanceReminder({
  amountLabel,
  firstPaymentDate,
}: SipReminderCopyInput): string {
  const when = firstPaymentDate ?? 'your investment date';
  return `Just keep ${amountLabel} available in your linked bank account on ${when}.`;
}
