export type InvestmentTimelineState = 'done' | 'upcoming';

export const INVESTMENT_TIMELINE_NEXT_BADGE = 'NEXT';

export interface InvestmentTimelineMilestone {
  key: 'mandate' | 'debit' | 'units' | 'placed';
  title: string;
  description: string;
  state: InvestmentTimelineState;
  badge?: string;
}

export interface InvestmentTimelineInput {
  firstPaymentDate?: string | null;
  unitAllocationDate?: string | null;
  mandateConfirmedLabel?: string | null;
  isSip?: boolean;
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

export function buildInvestmentOrderTimeline({
  firstPaymentDate,
  unitAllocationDate,
  mandateConfirmedLabel,
  isSip = true,
}: InvestmentTimelineInput): InvestmentTimelineMilestone[] {
  if (!isSip) {
    const lumpsumMilestones: InvestmentTimelineMilestone[] = [
      {
        key: 'placed',
        title: 'Order placed',
        description: 'Payment received and sent to the fund house',
        state: 'done',
      },
      {
        key: 'units',
        title: 'Units allotted',
        description: unitAllocationDate
          ? `Expected by ${unitAllocationDate}`
          : 'Once the fund house processes this order',
        state: 'upcoming',
      },
    ];
    lumpsumMilestones[1].badge = INVESTMENT_TIMELINE_NEXT_BADGE;
    return lumpsumMilestones;
  }

  const milestones: InvestmentTimelineMilestone[] = [
    {
      key: 'mandate',
      title: 'Autopay mandate confirmed',
      description: mandateConfirmedLabel ?? 'Approved by your bank',
      state: 'done',
    },
    {
      key: 'debit',
      title: 'First investment',
      description: firstPaymentDate ?? 'On your first investment date',
      state: 'upcoming',
    },
    {
      key: 'units',
      title: 'Units allotted',
      description: unitAllocationDate
        ? `Expected ${unitAllocationDate}`
        : 'After your first payment is processed',
      state: 'upcoming',
    },
  ];

  const next = milestones.find((milestone) => milestone.state === 'upcoming');
  if (next) next.badge = INVESTMENT_TIMELINE_NEXT_BADGE;

  return milestones;
}

export function buildSipBalanceReminder({
  amountLabel,
  firstPaymentDate,
}: SipReminderCopyInput): string {
  const when = firstPaymentDate ?? 'your investment date';
  return `Just keep ${amountLabel} available in your linked bank account on ${when}.`;
}
