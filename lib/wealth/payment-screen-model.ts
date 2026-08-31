import type { FaqItem } from '@/lib/faq/faq-page';
import {
  MANDATE_PAYMENT_PARTNER,
  type MandateStateCopy,
} from '@/lib/wealth/mandate-copy';
import type { PaymentLinkProblem } from '@/lib/wealth/payment-initiation';
import type { PaymentPhase } from '@/lib/wealth/payment-status';
import { formatTransactionAmount } from '@/lib/wealth/transaction-display';
import {
  CircleAlert,
  CircleCheckBig,
  CircleX,
  HandCoins,
  Hourglass,
  Landmark,
  Timer,
  TriangleAlert,
} from 'lucide-react-native';

const PAY_NOW_HEADING_LEAD = 'Pay to complete';
const PAY_NOW_HEADING_ACCENT = 'your investment';

const DO_NOT_PAY_AGAIN = "Don't pay again — this screen updates on its own.";

type VisiblePaymentPhase = Exclude<PaymentPhase, 'loading'>;

export type PaymentStateCopy = Omit<MandateStateCopy, 'highlights'>;

export const PAYMENT_COPY: Record<VisiblePaymentPhase, PaymentStateCopy> = {
  order_missing: {
    headingLead: "We couldn't find",
    headingAccent: 'this order',
    body: 'This order is no longer available to pay for.',
    icon: CircleX,
    tone: 'error',
  },
  unreadable: {
    headingLead: "We couldn't load",
    headingAccent: 'this order',
    body: "We couldn't check where this order stands right now.",
    icon: CircleAlert,
    tone: 'warning',
  },
  unknown_status: {
    headingLead: 'This order needs',
    headingAccent: 'a closer look',
    body: "We can't tell what this order is waiting for right now.",
    icon: CircleAlert,
    tone: 'warning',
  },
  not_payable: {
    headingLead: 'Finish setting up',
    headingAccent: 'this order',
    body: "This order isn't ready for payment yet.",
    icon: CircleAlert,
    tone: 'warning',
  },
  sip_order: {
    headingLead: 'This is a',
    headingAccent: 'recurring SIP',
    body: "This is a recurring SIP — it doesn't take a one-time payment.",
    icon: CircleAlert,
    tone: 'warning',
  },
  bank_missing: {
    headingLead: 'We need a',
    headingAccent: 'bank account',
    body: 'No bank account is attached to this order yet.',
    icon: Landmark,
    tone: 'warning',
  },
  placing: {
    headingLead: "We're placing",
    headingAccent: 'your order',
    body: "We're placing your order with the fund house. This screen updates on its own.",
    icon: Timer,
    tone: 'warning',
  },
  stuck: {
    headingLead: 'Your order is',
    headingAccent: 'still being placed',
    body: 'This is taking longer than usual. Our team can move it along.',
    icon: Hourglass,
    tone: 'warning',
  },
  ready: {
    headingLead: PAY_NOW_HEADING_LEAD,
    headingAccent: PAY_NOW_HEADING_ACCENT,
    body: 'Your order is placed only after this payment goes through.',
    icon: HandCoins,
    tone: 'warning',
  },
  stale_link: {
    headingLead: PAY_NOW_HEADING_LEAD,
    headingAccent: PAY_NOW_HEADING_ACCENT,
    body: 'The last payment page we opened may no longer work. Start again to get a fresh one.',
    icon: CircleAlert,
    tone: 'warning',
  },
  collect_pending: {
    headingLead: 'Check your',
    headingAccent: 'UPI app',
    body: `A request from us may still be waiting there. ${DO_NOT_PAY_AGAIN}`,
    icon: Timer,
    tone: 'warning',
  },
  in_progress: {
    headingLead: 'Your bank is',
    headingAccent: 'processing this',
    body: `Your bank is processing this payment. ${DO_NOT_PAY_AGAIN}`,
    icon: Timer,
    tone: 'warning',
  },
  in_progress_slow: {
    headingLead: 'Still with',
    headingAccent: 'your bank',
    body: `Still with your bank. ${DO_NOT_PAY_AGAIN}`,
    icon: Hourglass,
    tone: 'warning',
  },
  settling: {
    headingLead: 'Payment',
    headingAccent: 'received',
    body: `Payment received. We're placing your order. ${DO_NOT_PAY_AGAIN}`,
    icon: Timer,
    tone: 'success',
  },
  settling_slow: {
    headingLead: 'Still confirming',
    headingAccent: 'your order',
    body: `Still confirming with the fund house. ${DO_NOT_PAY_AGAIN}`,
    icon: Hourglass,
    tone: 'success',
  },
  paid: {
    headingLead: 'Your investment is',
    headingAccent: 'confirmed',
    body: 'Payment received and your order is placed.',
    icon: CircleCheckBig,
    tone: 'success',
  },
  failed: {
    headingLead: 'This payment',
    headingAccent: "didn't complete",
    body: "This payment didn't complete. Nothing has been invested.",
    icon: CircleX,
    tone: 'error',
  },
  paid_order_failed: {
    headingLead: 'Payment taken,',
    headingAccent: 'order not placed',
    body: 'Your payment went through, but the fund house could not accept this order. Nothing has been invested — our team can trace it with your order ID.',
    icon: TriangleAlert,
    tone: 'error',
  },
  closed_payment_live: {
    headingLead: 'This order was',
    headingAccent: 'closed',
    body: `This order was closed while a payment was still being processed. ${DO_NOT_PAY_AGAIN}`,
    icon: TriangleAlert,
    tone: 'error',
  },
  order_closed: {
    headingLead: 'This order is',
    headingAccent: 'no longer open',
    body: 'This order was cancelled or could not be completed.',
    icon: CircleX,
    tone: 'error',
  },
  order_expired: {
    headingLead: 'This order has',
    headingAccent: 'expired',
    body: 'This order is closed and can no longer be paid for.',
    icon: CircleX,
    tone: 'error',
  },
};

export const PAYMENT_ABOUT_TITLE = 'About this payment';

export const PAYMENT_ABOUT: readonly string[] = [
  `Paid to ${MANDATE_PAYMENT_PARTNER}, BlinkMoney's payment partner`,
  'This is a one-time payment — no auto-debit is set up for it.',
  'Your order goes to the fund house once the payment is confirmed.',
];

export const PAYMENT_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'How long does the payment page stay open?',
    answer:
      'About fifteen minutes from when it is created. We prepare the page as soon as your order is placed, so by the time you reach this screen some of that time may already have passed — the app shows what it believes is left rather than a precise countdown. If the page stops working, come back here and start the payment again.',
  },
  {
    question: 'The payment page stopped working. Have I lost anything?',
    answer:
      'No. Your order stays exactly where it was and you can start the payment again from this screen as many times as you need.',
  },
  {
    question: 'My payment failed. Is my order cancelled?',
    answer:
      'No. A failed payment does not cancel the order — it stays open and can be paid for again. Nothing is invested until a payment goes through.',
  },
  {
    question: 'Money left my account but the order did not go through.',
    answer:
      'Contact us with the order ID shown on this screen. When a payment is taken and the order cannot be placed, banks usually return the amount to the same account on their own, and we follow it up with our payment partner in parallel.',
  },
  {
    question: 'Can I just pay again if I am not sure it worked?',
    answer:
      'Please do not. A second payment means a second debit, and only one of them can be used for this order — the other has to be traced and returned by hand. If a payment is already in progress, this screen keeps checking and updates on its own once your bank answers.',
  },
];

export const PAYMENT_STUCK_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Why is my order still being placed?',
    answer:
      'It has gone to the fund house and has not come back to us yet. This normally clears on its own, and no payment has been collected for the order while it waits.',
  },
  {
    question: 'Do I need to do anything?',
    answer:
      'No. Leave this order as it is and please do not start a second one for the same fund — that would place two orders instead of moving this one along.',
  },
  {
    question: 'Can someone check it for me?',
    answer:
      'Yes. Our team can look this up with the order ID on this screen and move it along with the fund house.',
  },
];

export const PAYMENT_LINK_UNCHANGED_LINE =
  "We're getting a fresh payment page for this order. Try again in a moment.";

export function paymentLinkValidityLine(
  remainingMs: number,
): string | undefined {
  if (remainingMs <= 0) return undefined;
  const minutes = Math.ceil(remainingMs / 60_000);
  return minutes === 1
    ? 'This payment page is valid for about another minute.'
    : `This payment page is valid for about another ${minutes} minutes.`;
}

export const PAYMENT_LINK_COPY: Record<PaymentLinkProblem, string> = {
  in_progress:
    "A payment is already in progress for this order. We're checking where it stands — please don't pay again.",
  order_state:
    "This order isn't ready for payment right now. We're refreshing its status.",
  sip_order: "This is a recurring SIP — it doesn't take a one-time payment.",
  bank_missing:
    'No bank account is attached to this order. Add one from the order before paying.',
  order_missing:
    'This order is no longer available. Start a new investment to invest.',
  purchase_missing:
    "This order isn't complete on our side yet. Contact us before paying for it.",
  fund_unpayable:
    "This fund can't take a payment for this order right now. Contact us and we'll sort it out.",
  bank_unusable:
    "We couldn't start the payment with the linked bank. Check the bank account on this order before retrying.",
  session: 'Your session has expired. Sign in again to continue this payment.',
  provider:
    "Our payment partner couldn't start this payment. Please try again.",
  server: 'Something went wrong at our end. Please try again.',
  offline:
    "We couldn't reach the payment page. Check your connection and try again.",
  rate_limited: 'Too many requests just now. Wait a moment and try again.',
  unopenable: "We couldn't get a payment link. Please try again.",
};

export interface PaymentStateAction {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'secondary' | 'link';
}

interface PaymentActionHandlers {
  checkStatus: () => void;
  contactSupport: () => void;
  signIn: () => void;
  backToOrderDetails: () => void;
  viewInvestments: () => void;
  viewInvestment: () => void;
  retryPlacement: () => void;
  replaceStaleLink: () => void;
  payNow: () => void;
  confirmNewLink: () => void;
  retryFailedPayment: () => void;
  continueSetup: (() => void) | null;
  chooseBank: () => void;
  startNewInvestment: () => void;
}

interface PaymentActionsInput {
  phase: PaymentPhase;
  amount: number | null;
  externalLink: boolean;
  payingElsewhere: boolean;
  placementRefused: boolean;
  requesting: boolean;
  checking: boolean;
  manualChecks: number;
  linkProblem: PaymentLinkProblem | null;
  linkRetryable: boolean;
  linkUnchanged: boolean;
  handlers: PaymentActionHandlers;
}

const RECONCILING_LINK_PROBLEMS: ReadonlySet<PaymentLinkProblem> = new Set([
  'in_progress',
  'order_state',
]);

function paymentLabel(amount: number | null): string {
  return amount != null && Number.isFinite(amount) && amount > 0
    ? `Pay ${formatTransactionAmount(amount)} now`
    : 'Pay now';
}

function blockedLinkActions(
  input: PaymentActionsInput,
  support: PaymentStateAction,
): PaymentStateAction[] | null {
  const problem = input.linkProblem;
  if (!problem || input.linkRetryable) return null;
  if (RECONCILING_LINK_PROBLEMS.has(problem)) return null;

  switch (problem) {
    case 'session':
      return [{ label: 'Sign in', onPress: input.handlers.signIn }];
    case 'bank_missing':
    case 'bank_unusable':
      return [
        { label: 'Choose bank account', onPress: input.handlers.chooseBank },
        { ...support, variant: 'secondary' },
      ];
    case 'sip_order':
    case 'order_missing':
      return [
        {
          label: 'View my investments',
          onPress: input.handlers.viewInvestments,
        },
      ];
    default:
      return [support];
  }
}

export function buildPaymentActions(
  input: PaymentActionsInput,
): PaymentStateAction[] {
  const checkStatus: PaymentStateAction = {
    label: 'Check status',
    loading: input.checking,
    onPress: input.handlers.checkStatus,
  };
  const support: PaymentStateAction = {
    label: 'Contact support',
    onPress: input.handlers.contactSupport,
  };
  const secondarySupport: PaymentStateAction = {
    ...support,
    variant: 'secondary',
  };
  const backToOrderDetails: PaymentStateAction = {
    label: 'Back to order details',
    variant: 'link',
    onPress: input.handlers.backToOrderDetails,
  };
  const blocked = blockedLinkActions(input, support);

  switch (input.phase) {
    case 'loading':
      return [];
    case 'placing':
      return input.placementRefused
        ? [
            {
              label: 'Try again',
              loading: input.requesting,
              onPress: input.handlers.retryPlacement,
            },
            { ...checkStatus, variant: 'secondary' },
          ]
        : [checkStatus];
    case 'ready':
      if (input.payingElsewhere) return [checkStatus];
      if (blocked) return blocked;
      return [
        {
          label: input.externalLink
            ? 'Open payment page'
            : paymentLabel(input.amount),
          loading: input.requesting,
          onPress: input.handlers.payNow,
        },
      ];
    case 'stale_link':
      if (input.payingElsewhere) return [checkStatus];
      if (blocked) return blocked;
      return [
        {
          label: 'Get a new payment link',
          loading: input.requesting,
          disabled: input.linkUnchanged,
          onPress: input.handlers.replaceStaleLink,
        },
      ];
    case 'collect_pending':
      if (input.payingElsewhere) return [checkStatus];
      return [
        checkStatus,
        {
          label: 'Get a new payment link',
          variant: 'secondary',
          onPress: input.handlers.confirmNewLink,
        },
      ];
    case 'in_progress':
      return [checkStatus];
    case 'settling':
      return [checkStatus, backToOrderDetails];
    case 'in_progress_slow':
      return [checkStatus, secondarySupport];
    case 'settling_slow':
      return [checkStatus, secondarySupport, backToOrderDetails];
    case 'paid':
      return [
        {
          label: 'View this investment',
          onPress: input.handlers.viewInvestment,
        },
      ];
    case 'failed':
      return [
        {
          label: 'Try payment again',
          loading: input.requesting,
          onPress: input.handlers.retryFailedPayment,
        },
        backToOrderDetails,
      ];
    case 'paid_order_failed':
      return [support, backToOrderDetails];
    case 'closed_payment_live':
      return [checkStatus, secondarySupport, backToOrderDetails];
    case 'stuck':
      return [
        support,
        {
          ...checkStatus,
          label:
            input.manualChecks > 0
              ? `Check again (${input.manualChecks})`
              : 'Check again',
          variant: 'secondary',
        },
      ];
    case 'not_payable':
      return input.handlers.continueSetup
        ? [
            {
              label: 'Continue setup',
              onPress: input.handlers.continueSetup,
            },
          ]
        : [backToOrderDetails];
    case 'sip_order':
    case 'order_missing':
      return [
        {
          label: 'View my investments',
          onPress: input.handlers.viewInvestments,
        },
      ];
    case 'bank_missing':
      return [
        {
          label: 'Choose bank account',
          onPress: input.handlers.chooseBank,
        },
      ];
    case 'order_closed':
      return [
        {
          label: 'Start a new investment',
          onPress: input.handlers.startNewInvestment,
        },
      ];
    case 'order_expired':
      return [
        {
          label: 'Start a new investment',
          onPress: input.handlers.startNewInvestment,
        },
        secondarySupport,
      ];
    case 'unreadable':
      return [checkStatus];
    case 'unknown_status':
      return [checkStatus, secondarySupport];
  }
}
