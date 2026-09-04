import type { FaqItem } from '@/lib/faq/faq-page';
import type { MandatePhase } from '@/lib/wealth/mandate-status';
import {
  CircleAlert,
  CircleCheckBig,
  CircleX,
  Timer,
  type LucideIcon,
} from 'lucide-react-native';

/* -------------------------------------------------------------------------- */
/* Figures the design states, which no endpoint returns                        */
/* -------------------------------------------------------------------------- */

/**
 * The authorisation debit, and how long it takes to come back.
 *
 * Both are claims about the user's money and neither is carried by anything
 * this app reads — the mandate link is opaque and the status response has no
 * amount on it. They are named here, once, so correcting them is one edit
 * rather than a search through screen copy.
 */
export const MANDATE_SETUP_CHARGE = '₹1';
export const MANDATE_REFUND_WINDOW = '48 hrs';

/** Who the authorisation is raised by, as the design states it. */
export const MANDATE_PAYMENT_PARTNER = 'Cybrilla Technologies Pvt. Ltd.';

/* -------------------------------------------------------------------------- */
/* The one layout's slots                                                      */
/* -------------------------------------------------------------------------- */

/** Colour of the one state line every AutoPay screen carries. */
export type MandateTone = 'info' | 'warning' | 'error' | 'success';

export interface MandateStateCopy {
  /** Split so the second half can carry the accent, like the rest of SIP setup. */
  headingLead: string;
  headingAccent: string;
  /**
   * The two or three things worth knowing about this state, as the bullets
   * directly under the heading. Never a place for a failure — that is `body`,
   * which is the only line the tone colours.
   */
  highlights: string[];
  /** The single state line, rendered as the toned strip under the bank card. */
  body: string;
  icon: LucideIcon;
  tone: MandateTone;
}

/** Phases that have a screen of their own. `loading` renders a skeleton. */
export type RenderedMandatePhase = Exclude<MandatePhase, 'loading'>;

export const MANDATE_COPY: Record<RenderedMandatePhase, MandateStateCopy> = {
  idle: {
    headingLead: `Pay ${MANDATE_SETUP_CHARGE} to start`,
    headingAccent: 'AutoPay',
    highlights: [
      'This is a one-time payment to set up your auto-savings',
      `Fully refundable in ${MANDATE_REFUND_WINDOW}`,
    ],
    body: 'Approve from this account only, or setup will fail.',
    icon: CircleAlert,
    tone: 'warning',
  },
  pending: {
    headingLead: 'Waiting for',
    headingAccent: 'your bank',
    highlights: [
      'Complete the authorisation in your UPI app',
      'We keep checking securely — nothing else is needed from you here',
    ],
    body: 'Closing the bank page does not mark AutoPay as done.',
    icon: Timer,
    tone: 'info',
  },
  stalled: {
    headingLead: "Couldn't confirm",
    headingAccent: 'AutoPay',
    highlights: [
      'If you approved it, it may still complete on its own',
      'Otherwise start the authorisation again from the same account',
    ],
    body: "Your bank hasn't confirmed AutoPay yet.",
    icon: CircleAlert,
    tone: 'warning',
  },
  failed: {
    headingLead: 'AutoPay was',
    headingAccent: 'not approved',
    highlights: [
      'Your SIP order is unaffected and still open',
      'You can try AutoPay again, on this account or another one',
    ],
    body: 'Your bank did not approve AutoPay.',
    icon: CircleX,
    tone: 'error',
  },
  approved: {
    headingLead: 'AutoPay',
    headingAccent: 'approved',
    highlights: [
      'Your instalments will be debited automatically from now on',
      `Any setup charge is refunded within ${MANDATE_REFUND_WINDOW}`,
    ],
    body: 'Your bank approved the auto-debit mandate. Taking you to the next step.',
    icon: CircleCheckBig,
    tone: 'success',
  },
  // Reached only in the instant before the order-failed screen replaces this
  // one; never a resting state.
  order_closed: {
    headingLead: 'This SIP is',
    headingAccent: 'no longer available',
    highlights: ['Start a new SIP to invest'],
    body: 'This investment order has ended.',
    icon: CircleX,
    tone: 'error',
  },
};

/* -------------------------------------------------------------------------- */
/* States owned by the authorisation screen                                    */
/* -------------------------------------------------------------------------- */

/**
 * The link screen's own states, in the same shape as a phase.
 *
 * They render through the same shell for the same reason the phases do: a user
 * whose bank page failed to open is one tap away from the screen behind it, and
 * two different layouts for one step is what made that read as two flows.
 */
export const MANDATE_LINK_STATE_COPY = {
  opening: {
    headingLead: `Pay ${MANDATE_SETUP_CHARGE} to start`,
    headingAccent: 'AutoPay',
    highlights: [
      'This is a one-time payment to set up your auto-savings',
      `Fully refundable in ${MANDATE_REFUND_WINDOW}`,
    ],
    body: "Opening your bank's authorisation page…",
    icon: Timer,
    tone: 'info',
  },
  unavailable: {
    headingLead: "Couldn't open",
    headingAccent: "your bank's page",
    highlights: [
      'Nothing has been debited and no mandate was created',
      'Your SIP order is unaffected and still open',
    ],
    body: "We couldn't reach the authorisation page.",
    icon: CircleAlert,
    tone: 'warning',
  },
  external: {
    headingLead: 'Continue in',
    headingAccent: 'your browser',
    highlights: [
      "Your bank's authorisation page opens outside the app",
      "Come back here once you're done — we'll confirm it with your bank",
    ],
    body: 'Approve from the account below only, or setup will fail.',
    icon: CircleAlert,
    tone: 'warning',
  },
} as const satisfies Record<string, MandateStateCopy>;

/* -------------------------------------------------------------------------- */
/* Content shared by every state                                               */
/* -------------------------------------------------------------------------- */

/** The bordered card under the state line. True whatever the state is. */
export const MANDATE_ABOUT = {
  title: 'About your payments',
  points: [
    `Pay to ${MANDATE_PAYMENT_PARTNER}, BlinkMoney's payment partner`,
    'Your future amounts will be deducted from the same.',
  ],
} as const;

export const MANDATE_FAQ_ITEMS: FaqItem[] = [
  {
    question: `Why am I paying ${MANDATE_SETUP_CHARGE}?`,
    answer: `It is a one-time authorisation payment your bank needs to set up auto-debit. It is refunded in full within ${MANDATE_REFUND_WINDOW}. If you fetched your bank account through UPI earlier, that raised its own ${MANDATE_SETUP_CHARGE} check — this is a separate one, for AutoPay, and both are refunded automatically.`,
  },
  {
    question: 'What is this AutoPay mandate actually authorising?',
    answer:
      'It lets your investment amount be debited automatically on the schedule you chose, and nothing else. It is permission to collect your instalment — it does not let anyone move money out of your account for anything other than this SIP, and you can cancel it whenever you want.',
  },
  {
    question: `Who is ${MANDATE_PAYMENT_PARTNER}?`,
    answer: `They are BlinkMoney's payment partner, so their name is what your UPI app shows on the ${MANDATE_SETUP_CHARGE} authorisation request rather than ours. Approving it is approving your BlinkMoney SIP.`,
  },
  {
    question: 'Can I approve from a different account?',
    answer:
      'No. AutoPay is tied to the account shown on this screen, and approving from any other one makes the setup fail.',
  },
  {
    question: 'I closed the bank page — did it work?',
    answer:
      'Closing the page does not mark AutoPay as done either way. We keep checking with your bank and this screen updates on its own once they answer.',
  },
  {
    question: 'AutoPay was not approved. What now?',
    answer: `No money was deducted. Open your UPI app and approve the ${MANDATE_SETUP_CHARGE} mandate request waiting in your notifications, or tap Retry here. Your SIP order stays open — you can try again on the same account, or pick a different bank account and start it there.`,
  },
  {
    question: "What happens if I don't have enough balance on a debit day?",
    answer:
      'That day’s investment simply does not go through. There is no penalty and it resumes on the next cycle. Three consecutive failed debits will pause your SIP, whether the cause is insufficient balance, a cancelled AutoPay mandate or a failure at your bank — so keeping enough balance and leaving the mandate in place avoids interruptions.',
  },
  {
    question: 'Can I cancel or change AutoPay later?',
    answer:
      'Yes. You can change your instalment amount or cancel the SIP at any time, and cancelling the SIP stops the auto-debit — there is no lock-in. Switching between daily and monthly is not an edit: cancel this SIP and start a new one on the frequency you want.',
  },
];

/* -------------------------------------------------------------------------- */
/* Failure copy for the actions, kept beside the states they belong to         */
/* -------------------------------------------------------------------------- */

export const MANDATE_LINK_COPY = {
  /** The link request itself failed. */
  failed: "We couldn't start AutoPay. Please try again.",
  offline:
    "We couldn't reach your bank's authorisation page. Check your connection and try again.",
  /** 409 — a live mandate already exists and cannot be replaced. */
  conflict:
    'AutoPay is already in progress for this SIP. Continue the existing bank authorisation.',
  /** 404 with an order that is still readable — a bank-reference problem. */
  bankUnusable:
    "We couldn't start AutoPay with the linked bank. Return to the SIP and check the bank account before retrying.",
  /** The response arrived but carried nothing openable. */
  unopenable:
    "Your bank's authorisation page couldn't be opened. Please try again — we'll request a fresh link.",
  /** The status endpoint stopped answering. */
  statusUnreadable:
    "We couldn't confirm your AutoPay status. Check your connection and try again.",
} as const;

export const MANDATE_ORDER_COPY = {
  gone: 'This SIP is no longer available. Start a new SIP to invest.',
  unreadable:
    "We couldn't load this SIP's details right now. That only hides its figures — AutoPay can still be set up.",
} as const;
