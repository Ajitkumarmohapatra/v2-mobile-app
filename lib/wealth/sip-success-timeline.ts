/**
 * Copy for the post-consent "your SIP is live" result screen.
 *
 * Every line here is built from what the investment order actually reports —
 * the instalment amount, core-server's own next payment date (see
 * `next-payment-date`), the unit allocation date estimated from it, and the
 * mandate's own approval timestamp. Nothing invents a timestamp: a milestone
 * whose date the backend does not carry falls back to date-free copy rather
 * than to a placeholder that reads as fact.
 *
 * Kept free of React Native imports so it stays readable (and runnable) as
 * plain data-to-copy logic.
 */

/** Whether the milestone has already happened. Never colour alone — copy too. */
export type SipTimelineState = 'done' | 'upcoming';

/** Marks the step that happens next, so "where we are" survives colour-blindness. */
export const SIP_TIMELINE_NEXT_BADGE = 'NEXT';

export interface SipTimelineMilestone {
  key: 'mandate' | 'debit' | 'units';
  title: string;
  /** Supporting line — the real date when the backend carries one. */
  description: string;
  state: SipTimelineState;
  /** Present on the first step that has not happened yet. */
  badge?: string;
}

export interface SipTimelineCopyInput {
  /** Backend's payment date, formatted as `2 Jun 2026`. Null when unknown. */
  firstPaymentDate?: string | null;
  /** First payment + 3 working days, already formatted. Null when unknown. */
  unitAllocationDate?: string | null;
  /**
   * When the bank approved the AutoPay mandate, formatted as
   * `19 Aug 2026 • 5:38 AM` (or day-only when the status carries no time).
   * Null when the mandate status has not been read.
   */
  mandateConfirmedLabel?: string | null;
}

export interface SipReminderCopyInput {
  /** Formatted instalment, e.g. `₹50`. */
  amountLabel: string;
  /** Backend's payment date, formatted as `2 Jun 2026`. Null when unknown. */
  firstPaymentDate?: string | null;
}

/**
 * `₹50/day` on its own, or `₹50/day · Retirement` once a goal was saved with
 * the order. The goal is stored free text and is already the chip's label, so
 * it is shown as-is.
 */
export function buildSipLiveSubtitle(
  contributionLabel: string,
  goalLabel?: string | null,
): string {
  const goal = goalLabel?.trim();
  return goal ? `${contributionLabel} · ${goal}` : contributionLabel;
}

/**
 * The three order milestones, in the order they happen: the mandate the bank
 * has already approved, the debit it will fund, and the units that follow.
 *
 * The `NEXT` badge is assigned to the first step still upcoming rather than
 * hardcoded onto the debit, so it keeps pointing at the right row if the
 * milestone list ever grows or a step lands early.
 */
export function buildSipOrderTimeline({
  firstPaymentDate,
  unitAllocationDate,
  mandateConfirmedLabel,
}: SipTimelineCopyInput): SipTimelineMilestone[] {
  const milestones: SipTimelineMilestone[] = [
    {
      key: 'mandate',
      title: 'Autopay mandate confirmed',
      // The order is live, so the mandate was approved — but *when* is the
      // mandate status' fact to state, not this screen's to assume.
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
  if (next) next.badge = SIP_TIMELINE_NEXT_BADGE;

  return milestones;
}

/** The one thing the user has to do: fund the account before the first debit. */
export function buildSipBalanceReminder({
  amountLabel,
  firstPaymentDate,
}: SipReminderCopyInput): string {
  const when = firstPaymentDate ?? 'your investment date';
  return `Just keep ${amountLabel} available in your linked bank account on ${when}.`;
}
