/**
 * Referral programme copy and stand-in data.
 *
 * Placeholder until the rewards API lands — every value here is dummy content
 * for the UI to render against, not something the backend returns yet.
 */

/** Reward paid out per successful referral, in rupees. */
export const REFERRAL_REWARD_AMOUNT = 100;

/** Days the friend's investment has to stay invested before the reward pays. */
export const REFERRAL_HOLD_DAYS = 30;

export const REFERRAL_HEADLINE_LEAD = 'Refer a friend.';
export const REFERRAL_HEADLINE_REWARD = `Earn ₹${REFERRAL_REWARD_AMOUNT}.`;
export const REFERRAL_SUBTITLE = `Get ₹${REFERRAL_REWARD_AMOUNT} when your friend starts investing and stays invested for ${REFERRAL_HOLD_DAYS} days.`;

/** Steps shown in the "What counts as a successful referral?" sheet. */
export const REFERRAL_SUCCESS_STEPS = [
  {
    id: 'signup',
    title: 'They sign up with your code',
    description:
      'Your friend enters your referral code on the mobile number screen while creating their account.',
  },
  {
    id: 'invest',
    title: 'They complete KYC and invest',
    description:
      'Their first SIP or one-time investment has to go through successfully.',
  },
  {
    id: 'hold',
    title: `They stay invested for ${REFERRAL_HOLD_DAYS} days`,
    description: `The investment has to remain invested for ${REFERRAL_HOLD_DAYS} days from the day it is processed.`,
  },
  {
    id: 'payout',
    title: `₹${REFERRAL_REWARD_AMOUNT} lands in your account`,
    description:
      'Your reward is credited within 7 working days of the hold period ending.',
  },
] as const;

export type ReferralStatus = 'joined' | 'investing' | 'rewarded';

export interface ReferralEntry {
  id: string;
  name: string;
  /** Already formatted for display — this is placeholder copy, not API data. */
  joinedOn: string;
  status: ReferralStatus;
}

/** Status line under each referral's name. */
export const REFERRAL_STATUS_LABEL: Record<ReferralStatus, string> = {
  joined: 'Signed up · yet to invest',
  investing: `Investing · in the ${REFERRAL_HOLD_DAYS}-day hold`,
  rewarded: 'Reward credited',
};

/** Populated list, for previewing the non-empty state. Not rendered today. */
export const REFERRAL_SAMPLE_ENTRIES: ReferralEntry[] = [
  {
    id: 'r1',
    name: 'Aarav Sharma',
    joinedOn: '12 Aug 2026',
    status: 'rewarded',
  },
  { id: 'r2', name: 'Meera Iyer', joinedOn: '28 Aug 2026', status: 'rewarded' },
  {
    id: 'r3',
    name: 'Rohit Verma',
    joinedOn: '02 Sep 2026',
    status: 'rewarded',
  },
  {
    id: 'r4',
    name: 'Kavya Nair',
    joinedOn: '06 Sep 2026',
    status: 'investing',
  },
  { id: 'r5', name: 'Dev Patel', joinedOn: '09 Sep 2026', status: 'joined' },
];

/**
 * What the screen renders. Empty until the rewards API exists, so a new user
 * sees ₹0 earned and the empty state — swap in {@link REFERRAL_SAMPLE_ENTRIES}
 * to preview the populated list.
 */
export const REFERRAL_ENTRIES: ReferralEntry[] = [];

/** Derived so the headline numbers can never drift from the list below them. */
export const REFERRAL_SUCCESS_COUNT = REFERRAL_ENTRIES.filter(
  (entry) => entry.status === 'rewarded',
).length;

export const REFERRAL_EARNED_AMOUNT =
  REFERRAL_SUCCESS_COUNT * REFERRAL_REWARD_AMOUNT;
