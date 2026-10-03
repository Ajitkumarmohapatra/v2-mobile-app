/**
 * Cache keys for every `/api/v1/wealth` read.
 *
 * Their own module so the write seam (`wealth-cache.ts`) and the hooks that
 * read them (`useWealthQueries.ts`) can both depend on the keys without
 * depending on each other.
 */
export const WEALTH_QUERY_KEYS = {
  root: ['wealth'] as const,
  funds: ['wealth', 'funds'] as const,
  /** In-depth fact sheet for one fund. `isin` must already be canonical. */
  fundDetails: (isin: string) => ['wealth', 'funds', isin, 'details'] as const,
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
  /** One transaction's detail, keyed by the provider id the list row carries. */
  transactionDetail: (transactionId: string) =>
    ['wealth', 'transactions', transactionId] as const,
  withdrawableFolios: ['wealth', 'withdrawable-folios'] as const,
  withdrawalPreview: (investmentOrderId: string | null) =>
    ['wealth', 'withdrawal-preview', investmentOrderId] as const,
  kycStatus: ['wealth', 'kyc-status'] as const,
  nominees: ['wealth', 'nominees'] as const,
};
