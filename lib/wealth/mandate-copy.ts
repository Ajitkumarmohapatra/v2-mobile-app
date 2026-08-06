import {
  CircleAlert,
  CircleCheckBig,
  CircleX,
  ShieldCheck,
  Timer,
  type LucideIcon,
} from 'lucide-react-native';

import type { MandatePhase } from '@/lib/wealth/mandate-status';

export interface MandateStateCopy {
  /** Split so the second half can carry the accent, like the rest of SIP setup. */
  headingLead: string;
  headingAccent: string;
  body: string;
  icon: LucideIcon;
  iconClass: string;
  iconWrapClass: string;
}

/** Phases that have a screen of their own. `loading` renders a skeleton. */
export type RenderedMandatePhase = Exclude<MandatePhase, 'loading'>;

export const MANDATE_COPY: Record<RenderedMandatePhase, MandateStateCopy> = {
  idle: {
    headingLead: 'Set up',
    headingAccent: 'AutoPay',
    body: 'Your bank authorises recurring SIP payments once. Closing the bank page does not mark it successful.',
    icon: ShieldCheck,
    iconClass: 'text-brand-secondary',
    iconWrapClass: 'bg-bg-card',
  },
  pending: {
    headingLead: 'Waiting for',
    headingAccent: 'your bank',
    body: 'Complete the authorisation with your bank. We keep checking securely — closing the bank page does not mark it done.',
    icon: Timer,
    iconClass: 'text-brand-secondary',
    iconWrapClass: 'bg-bg-card',
  },
  stalled: {
    headingLead: "Couldn't confirm",
    headingAccent: 'AutoPay',
    body: "We couldn't confirm your AutoPay with the bank. If you approved it, it may still complete — otherwise start the authorisation again.",
    icon: CircleAlert,
    iconClass: 'text-semantic-warning',
    iconWrapClass: 'bg-semantic-warn-bg',
  },
  failed: {
    headingLead: 'AutoPay was',
    headingAccent: 'not approved',
    body: 'Your bank did not approve AutoPay. Your SIP order is unaffected and still open, so you can try AutoPay again on it.',
    icon: CircleX,
    iconClass: 'text-semantic-error',
    iconWrapClass: 'bg-semantic-error-bg',
  },
  approved: {
    headingLead: 'AutoPay',
    headingAccent: 'approved',
    body: 'Your bank approved the auto-debit mandate. Taking you to the next step.',
    icon: CircleCheckBig,
    iconClass: 'text-semantic-success',
    iconWrapClass: 'bg-semantic-succ-bg',
  },
  // Reached only in the instant before the order-failed screen replaces this
  // one; never a resting state.
  order_closed: {
    headingLead: 'This SIP is',
    headingAccent: 'no longer available',
    body: 'This investment order has ended. Start a new SIP to invest.',
    icon: CircleX,
    iconClass: 'text-semantic-error',
    iconWrapClass: 'bg-semantic-error-bg',
  },
};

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
