import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { AnalyticsParams } from '@/analytics/types';
import { FAQPage, type FaqItem } from '@/lib/faq/faq-page';
import { HOME_FAQ_ITEMS } from '@/lib/home/faq-content';
import { REWARDS_FAQ_ITEMS } from '@/lib/rewards';
import { MANDATE_FAQ_ITEMS } from '@/lib/wealth/mandate-copy';
import {
  PAYMENT_FAQ_ITEMS,
  PAYMENT_STUCK_FAQ_ITEMS,
} from '@/lib/wealth/payment-screen-model';

type AnalyticsEventName =
  (typeof ANALYTICS_EVENT_NAMES)[keyof typeof ANALYTICS_EVENT_NAMES];

export interface FaqPageConfig {
  /** Drawer heading. */
  title?: string;
  /** One line under the heading. */
  subtitle?: string;
  /**
   * The questions this screen answers. Empty is a valid state — the drawer
   * still opens and still offers Email and WhatsApp, which is the whole point
   * of the control. Fill these in here and the screen picks them up untouched.
   */
  items: readonly FaqItem[];
  /** Tags this screen's support escalation in logs. */
  support: { flow: string; screen: string };
  /** Logged when the drawer opens. Only where the funnel already counts it. */
  event?: AnalyticsEventName;
  eventProps?: AnalyticsParams;
}

/* -------------------------------------------------------------------------- */
/* Copy                                                                        */
/* -------------------------------------------------------------------------- */

const SIP_SUBTITLE = 'Everything about your SIP, in plain words';
const ORDER_SUBTITLE = 'Everything about this investment, in plain words';
const WITHDRAW_SUBTITLE =
  'Everything about withdrawing your money, in plain words';
const SIGNUP_SUBTITLE =
  'Everything about setting up your account, in plain words';

/** FAQ copy for the SIP setup and management screens (`4960:21772`). */
export const SIP_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Can I pause or stop anytime?',
    answer:
      "Yes, there's Zero lock-in. Pause, stop, or withdraw whenever you want.",
  },
  {
    question: 'What if I miss a day?',
    answer: 'No penalty. Your SIP simply skips that day and resumes the next.',
  },
  {
    question: 'How are the returns calculated?',
    answer:
      'Projections use an illustrative 15% p.a* historical returns. Actual returns vary with the market and are never guaranteed.',
  },
  {
    question: 'How does borrowing against funds work?',
    answer:
      'Once your holdings reach ₹25K, you can borrow up to 70% of their value at 9.99% p.a.*, no credit check, and without selling your units.',
  },
  {
    question: 'Can I borrow against an old portfolio?',
    answer:
      'Yes, bring holdings you already own elsewhere and get a loan against them instantly. No need to switch apps.',
  },
  {
    question: 'Is my money safe?',
    answer:
      'You invest in SEBI-regulated mutual funds via an AMFI-registered, ISO 27001-certified platform. Your units stay in your name.',
  },
];

/**
 * FAQ copy for a one-time order's details screen.
 *
 * Not a variant of {@link SIP_FAQ_ITEMS} with words swapped: two of those
 * answers are about a schedule ("Can I pause or stop anytime?", "What if I miss
 * a day?") and have no one-time reading at all — a payment taken once cannot be
 * paused and cannot miss a day. They are replaced by the two questions a
 * one-time investor actually asks, about cancelling and about when units land.
 *
 * The last three are shared verbatim with the SIP set. They are about the
 * platform, not the product, so they must not drift apart from it — if one of
 * them changes there, change it here too.
 */
export const ONE_TIME_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Can I take this money out?',
    answer:
      "Yes, there's zero lock-in. Withdraw whenever you want, once your units are allotted.",
  },
  {
    question: 'Can I cancel this order?',
    answer:
      'Not once it is placed with the fund house. You can withdraw the units after they are allotted.',
  },
  {
    question: 'When will I get my units?',
    answer:
      "The fund house allots units at its next cut-off, so they appear a working day or so after your payment. You'll see them on this order.",
  },
  {
    question: 'How are the returns calculated?',
    answer:
      'Projections use an illustrative 15% p.a* historical returns. Actual returns vary with the market and are never guaranteed.',
  },
  {
    question: 'How does borrowing against funds work?',
    answer:
      'Once your holdings reach ₹25K, you can borrow up to 70% of their value at 9.99% p.a.*, no credit check, and without selling your units.',
  },
  {
    question: 'Is my money safe?',
    answer:
      'You invest in SEBI-regulated mutual funds via an AMFI-registered, ISO 27001-certified platform. Your units stay in your name.',
  },
];

/**
 * FAQ copy for the withdraw flow.
 *
 * Carries an `id` because the withdraw landing screen also renders these as an
 * inline accordion, which keys off it; the drawer only reads question/answer.
 */
export const WITHDRAW_FAQ_ITEMS = [
  {
    id: 'borrow',
    question: 'How does borrowing against my funds work?',
    answer:
      'You can borrow against your invested funds without selling your SIP. Your investments continue to grow while you access instant cash.',
  },
  {
    id: 'withdraw',
    question: 'Will I lose growth if I withdraw my money?',
    answer:
      'Withdrawals reduce your invested amount, but you keep all growth earned up to that point. Partial withdrawals are supported.',
  },
  {
    id: 'both',
    question: 'Can I do both - grow & borrow?',
    answer:
      'Yes. You can keep investing via SIP while borrowing against your portfolio when you need liquidity.',
  },
] as const;

/* -------------------------------------------------------------------------- */
/* The one mapping                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Every FAQ context in the app, in one place.
 *
 * Adding questions to a screen is editing one entry here — no screen, header or
 * drawer changes with it. A `Record` over {@link FAQPage} rather than a partial
 * map, so a new page cannot be added without deciding what its help says.
 */
export const FAQ_CONTENT: Record<FAQPage, FaqPageConfig> = {
  /* Signup ---------------------------------------------------------------- */
  [FAQPage.SIGNUP_INTENT]: {
    subtitle: SIGNUP_SUBTITLE,
    items: [],
    support: { flow: 'signup_intent', screen: 'intent' },
    event: ANALYTICS_EVENT_NAMES.SIGNUP_INTENT_HELP_OPENED,
  },
  [FAQPage.SIGNUP_NAME]: {
    subtitle: SIGNUP_SUBTITLE,
    items: [],
    support: { flow: 'signup_name', screen: 'name' },
  },
  [FAQPage.SIGNUP_MOBILE]: {
    subtitle: SIGNUP_SUBTITLE,
    items: [],
    support: { flow: 'signup_mobile', screen: 'mobile' },
  },
  [FAQPage.SIGNUP_EMAIL]: {
    subtitle: SIGNUP_SUBTITLE,
    items: [],
    support: { flow: 'signup_email_otp', screen: 'email_verification' },
    event: ANALYTICS_EVENT_NAMES.SIGNUP_EMAIL_HELP_OPENED,
  },
  [FAQPage.SIGNUP_PAN]: {
    subtitle: SIGNUP_SUBTITLE,
    items: [],
    support: { flow: 'signup_pan', screen: 'pan_details' },
    event: ANALYTICS_EVENT_NAMES.SIGNUP_PAN_HELP_OPENED,
  },

  /* SIP setup ------------------------------------------------------------- */
  [FAQPage.SIP_CREATE]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_create', screen: 'amount' },
    event: ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_HELP_OPENED,
  },
  [FAQPage.SIP_READINESS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_readiness', screen: 'readiness' },
  },
  [FAQPage.ADDRESS_DETAILS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_additional_details', screen: 'details_address' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_HELP_OPENED,
    eventProps: { is_mcq: false },
  },
  [FAQPage.PERSONAL_DETAILS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_additional_details', screen: 'details_personal' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_HELP_OPENED,
    eventProps: { is_mcq: false },
  },
  [FAQPage.COMPLIANCE_DETAILS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_additional_details', screen: 'details_mcq' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_HELP_OPENED,
    eventProps: { is_mcq: true },
  },
  [FAQPage.KYC_DIGILOCKER]: {
    subtitle: SIP_SUBTITLE,
    items: [],
    support: { flow: 'wealth_kyc', screen: 'kyc_authorize' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_KYC_HELP_OPENED,
  },
  [FAQPage.KYC_SIGNATURE]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_kyc', screen: 'kyc_signature' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_KYC_HELP_OPENED,
    eventProps: { is_signature: true },
  },
  [FAQPage.BANK_ACCOUNT_SELECT]: {
    subtitle: SIP_SUBTITLE,
    items: [],
    support: { flow: 'wealth_bank_account', screen: 'select' },
  },
  [FAQPage.BANK_ACCOUNT_ADD]: {
    subtitle: SIP_SUBTITLE,
    items: [],
    support: { flow: 'wealth_bank_account', screen: 'add' },
  },
  [FAQPage.MANDATE]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate' },
  },
  [FAQPage.MANDATE_INIT]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate_init' },
  },
  [FAQPage.MANDATE_AUTHORIZE]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate_authorize' },
  },
  [FAQPage.MANDATE_SUCCESS]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate_success' },
  },
  [FAQPage.MANDATE_FAILED]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate_failed' },
  },
  [FAQPage.SIP_PAYMENT]: {
    subtitle: 'Everything about paying for this order, in plain words',
    items: PAYMENT_FAQ_ITEMS,
    support: { flow: 'wealth_sip_payment', screen: 'sip_payment' },
  },
  /**
   * Its own context because the questions are not the ones a user has before
   * paying: money has already left the account and the order has not moved, so
   * the drawer has to answer that and hand them to support fast.
   */
  [FAQPage.SIP_PAYMENT_STUCK]: {
    subtitle: 'Money debited but the order has not moved',
    items: PAYMENT_STUCK_FAQ_ITEMS,
    support: { flow: 'wealth_sip_payment', screen: 'sip_payment_stuck' },
  },
  [FAQPage.SIP_CONSENT_OTP]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_consent', screen: 'sip_otp' },
  },
  [FAQPage.SIP_ORDER_SUCCESS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_consent', screen: 'sip_success' },
  },
  [FAQPage.SIP_ORDER_FAILED]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_consent', screen: 'sip_failed' },
  },

  /* Wealth ---------------------------------------------------------------- */
  [FAQPage.SIP_LIST]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_list', screen: 'list' },
    event: ANALYTICS_EVENT_NAMES.ACTIVITY_HELP_OPENED,
  },
  [FAQPage.SIP_DETAILS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_details', screen: 'details' },
  },
  [FAQPage.ORDER_DETAILS]: {
    subtitle: ORDER_SUBTITLE,
    items: ONE_TIME_FAQ_ITEMS,
    support: { flow: 'wealth_sip_details', screen: 'details' },
  },
  [FAQPage.SIP_CANCEL]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_cancel', screen: 'confirm' },
  },
  [FAQPage.FUND_DETAILS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_fund_details', screen: 'fund' },
  },
  [FAQPage.TRANSACTION_DETAILS]: {
    subtitle: 'Everything about your transactions through blinkmoney',
    items: HOME_FAQ_ITEMS,
    support: { flow: 'wealth_transaction_details', screen: 'transaction' },
  },

  /* Withdraw -------------------------------------------------------------- */
  [FAQPage.WITHDRAW]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'withdraw' },
  },
  [FAQPage.WITHDRAW_AMOUNT]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'amount' },
  },
  [FAQPage.WITHDRAW_CONFIRM]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'confirm' },
  },
  [FAQPage.WITHDRAW_OTP]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'otp' },
  },
  [FAQPage.WITHDRAW_STATUS]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'status' },
  },

  /* Home ------------------------------------------------------------------ */
  [FAQPage.HOME_INVEST]: {
    subtitle: 'Everything about your money, in plain words',
    items: HOME_FAQ_ITEMS,
    support: { flow: 'wealth_dashboard', screen: 'home' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_HELP_OPENED,
  },
  [FAQPage.HOME_BORROW]: {
    subtitle: 'Everything about borrowing against your funds, in plain words',
    items: HOME_FAQ_ITEMS,
    support: { flow: 'borrow', screen: 'home' },
    event: ANALYTICS_EVENT_NAMES.BORROW_HELP_OPENED,
  },
  [FAQPage.HOME_HISTORY]: {
    subtitle: 'Everything about your transactions through blinkmoney',
    items: HOME_FAQ_ITEMS,
    support: { flow: 'history', screen: 'home' },
    event: ANALYTICS_EVENT_NAMES.HISTORY_HELP_OPENED,
  },
  [FAQPage.HOME_REFER]: {
    subtitle: 'Everything about referring a friend, in plain words',
    items: REWARDS_FAQ_ITEMS,
    support: { flow: 'rewards', screen: 'rewards' },
    event: ANALYTICS_EVENT_NAMES.REWARDS_HELP_OPENED,
  },

  /* Profile --------------------------------------------------------------- */
  [FAQPage.PROFILE_ACCOUNT_DETAILS]: {
    items: [],
    support: { flow: 'profile', screen: 'account_details' },
  },

  /* App ------------------------------------------------------------------- */
  [FAQPage.APP_ERROR]: {
    items: [],
    support: { flow: 'app', screen: 'error' },
  },
};
