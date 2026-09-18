export interface OrderDetailsCopy {
  pageTitle: string;
  invalidTitle: string;
  invalidDescription: string;
  orderUnreadableTitle: string;
  orderUnreadableDescription: string;
  fundUnmappedTitle: string;
  fundUnmappedDescription: string;
  fundUnreadableTitle: string;
  fundUnreadableDescription: (canResume: boolean) => string;
  setupResolutionError: string;
  editAmountAction: string;
  investAgainAction: string;
  cancelPlanAction: string | null;
  goalSaveError: string;
  cadenceChipLabel: string | null;
  investedStatLabel: string;
  /** First column of the details stats row. */
  startedStatLabel: string;
  amountStatLabel: string | null;
  nextPaymentStatLabel: string | null;
  awaitingFirstValue: string;
  summarySetup: (amount: string, cadenceWord: string) => string;
  summaryLive: (amount: string, cadenceWord: string) => string;
  summaryStopped: (amount: string, cadenceWord: string) => string;
}

const COPY: Record<'sip' | 'lumpsum', OrderDetailsCopy> = {
  sip: {
    pageTitle: 'SIP details',
    invalidTitle: 'SIP details unavailable',
    invalidDescription: 'Open this SIP again from your dashboard.',
    orderUnreadableTitle: 'Could not load SIP details',
    orderUnreadableDescription: 'Check your connection and try again.',
    fundUnmappedTitle: 'Fund unavailable',
    fundUnmappedDescription:
      'This fund is no longer offered or is not mapped to your SIP. Your investment is unaffected — contact support if this persists.',
    fundUnreadableTitle: "Couldn't load fund details",
    fundUnreadableDescription: (canResume) =>
      `We couldn't load this SIP's fund details just now. Your investment is unaffected${
        canResume ? ', and you can carry on setting it up' : ''
      }.`,
    setupResolutionError:
      "We couldn't resolve the current setup step. Your SIP is unaffected; check your connection and retry.",
    editAmountAction: 'Increase\namount',
    investAgainAction: 'Invest\nmore',
    cancelPlanAction: 'Stop Investment',
    goalSaveError:
      "We couldn't save your goal just now. Your SIP is unaffected; check your connection and try again.",
    cadenceChipLabel: null,
    investedStatLabel: 'Invested value',
    startedStatLabel: 'Started',
    amountStatLabel: null,
    nextPaymentStatLabel: 'Next payment',
    awaitingFirstValue: 'Awaiting first instalment',
    summarySetup: (amount, cadenceWord) =>
      `Will auto-invest ${amount} every ${cadenceWord} once set up`,
    summaryLive: (amount, cadenceWord) =>
      `Auto-investing ${amount} every ${cadenceWord}`,
    summaryStopped: (amount, cadenceWord) =>
      `Stopped — was set to invest ${amount} every ${cadenceWord}`,
  },
  lumpsum: {
    pageTitle: 'Order details',
    invalidTitle: 'Order details unavailable',
    invalidDescription: 'Open this order again from your dashboard.',
    orderUnreadableTitle: 'Could not load order details',
    orderUnreadableDescription: 'Check your connection and try again.',
    fundUnmappedTitle: 'Fund unavailable',
    fundUnmappedDescription:
      'This fund is no longer offered or is not mapped to your order. Your investment is unaffected — contact support if this persists.',
    fundUnreadableTitle: "Couldn't load fund details",
    fundUnreadableDescription: (canResume) =>
      `We couldn't load this order's fund details just now. Your investment is unaffected${
        canResume ? ', and you can carry on setting it up' : ''
      }.`,
    setupResolutionError:
      "We couldn't resolve the current setup step. Your order is unaffected; check your connection and retry.",
    editAmountAction: 'Change\namount',
    investAgainAction: 'Invest\nagain',
    cancelPlanAction: null,
    goalSaveError:
      "We couldn't save your goal just now. Your order is unaffected; check your connection and try again.",
    cadenceChipLabel: 'One-time',
    investedStatLabel: 'Invested value',
    startedStatLabel: 'Invested on',
    amountStatLabel: 'One-time amount',
    nextPaymentStatLabel: null,
    awaitingFirstValue: 'Awaiting unit allotment',
    summarySetup: (amount) => `Will invest ${amount} in a single payment`,
    summaryLive: (amount) => `Invested ${amount} in a single payment`,
    summaryStopped: (amount) =>
      `Stopped — was set to invest ${amount} in a single payment`,
  },
};

export function getOrderDetailsCopy(isSip: boolean): OrderDetailsCopy {
  return COPY[isSip ? 'sip' : 'lumpsum'];
}
