/**
 * Copy for the post-consent "your SIP is live" result screen.
 *
 * Every line here is built from what the investment order actually reports —
 * the instalment amount, core-server's own next payment date (see
 * `next-payment-date`) and the unit allocation date estimated from it. Nothing
 * invents a timestamp: a milestone whose date the order does not carry falls
 * back to date-free copy rather than to a placeholder that reads as fact.
 *
 * Kept free of React Native imports so it stays readable (and runnable) as
 * plain data-to-copy logic.
 */

/** Whether the milestone has already happened. Never colour alone — copy too. */
export type SipTimelineState = 'done' | 'upcoming';

export interface SipTimelineMilestone {
  key: 'activated' | 'debit' | 'units';
  title: string;
  /** Supporting line — the real date when the order carries one. */
  description: string;
  state: SipTimelineState;
}

export interface SipSuccessCopyInput {
  /** Formatted instalment, e.g. `₹50`. */
  amountLabel: string;
  /** Backend's payment date, formatted as `2 Jun 2026`. Null when unknown. */
  firstPaymentDate?: string | null;
  /** First payment + 3 working days, already formatted. Null when unknown. */
  unitAllocationDate?: string | null;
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
 * The three order milestones, in the order they happen.
 *
 * `SIP activated` carries no timestamp: the order details response does not
 * expose an activation time, and the only honest alternative to inventing one
 * is to say what the state means instead.
 */
export function buildSipOrderTimeline({
  amountLabel,
  firstPaymentDate,
  unitAllocationDate,
}: SipSuccessCopyInput): SipTimelineMilestone[] {
  return [
    {
      key: 'activated',
      title: 'SIP activated',
      description: 'Your investment plan is now live',
      state: 'done',
    },
    {
      key: 'debit',
      title: `${amountLabel} will be debited from your bank`,
      description: firstPaymentDate
        ? `On ${firstPaymentDate}`
        : 'On your first investment date',
      state: 'upcoming',
    },
    {
      key: 'units',
      title: 'Units allocation',
      description: unitAllocationDate
        ? `Expected by ${unitAllocationDate}`
        : 'After your first payment is processed',
      state: 'upcoming',
    },
  ];
}

/** The one thing the user has to do: fund the account before the first debit. */
export function buildSipBalanceReminder({
  amountLabel,
  firstPaymentDate,
}: Omit<SipSuccessCopyInput, 'unitAllocationDate'>): string {
  const when = firstPaymentDate ?? 'your investment date';
  return `Just keep ${amountLabel} available in your linked bank account on ${when}.`;
}
