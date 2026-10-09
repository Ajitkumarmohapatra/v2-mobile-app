export const WEALTH_QUERY_KEYS = {
  root: ['wealth'] as const,
  funds: ['wealth', 'funds'] as const,
  fundDetails: (isin: string) => ['wealth', 'funds', isin, 'details'] as const,
  sipCancellationReasons: ['wealth', 'sip-cancellation-reasons'] as const,
  orders: ['wealth', 'orders'] as const,
  order: (investmentOrderId: string) =>
    ['wealth', 'orders', investmentOrderId] as const,
  portfolioSummary: ['wealth', 'portfolio-summary'] as const,
  portfolioAllocation: ['wealth', 'portfolio-allocation'] as const,
  holdings: ['wealth', 'holdings'] as const,
  kycEvaluation: ['wealth', 'kyc-evaluation'] as const,
  additionalDetailsEvaluation: [
    'wealth',
    'additional-details-evaluation',
  ] as const,
  mandateStatus: (investmentOrderId: string) =>
    ['wealth', 'mandate-status', investmentOrderId] as const,
  mandateLink: (investmentOrderId: string) =>
    ['wealth', 'mandate-link', investmentOrderId] as const,
  paymentStatus: (investmentOrderId: string) =>
    ['wealth', 'payment-status', investmentOrderId] as const,
  transactions: ['wealth', 'transactions'] as const,
  transactionMonths: ['wealth', 'transactions', 'month'] as const,
  transactionMonth: (month: string) =>
    ['wealth', 'transactions', 'month', month] as const,
  transactionDetail: (transactionId: string) =>
    ['wealth', 'transactions', transactionId] as const,
  orderTransactions: (investmentOrderId: string, limit?: number) =>
    [
      'wealth',
      'orders',
      investmentOrderId,
      'transactions',
      limit ?? 'all',
    ] as const,
  withdrawableFolios: ['wealth', 'withdrawable-folios'] as const,
  withdrawalPreview: (investmentOrderId: string | null) =>
    ['wealth', 'withdrawal-preview', investmentOrderId] as const,
  kycStatus: ['wealth', 'kyc-status'] as const,
  nominees: ['wealth', 'nominees'] as const,
};
