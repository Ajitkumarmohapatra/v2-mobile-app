import type { LenderEnum } from '@/api/types/lamf/lender.types';
import type { TransactionFilterDto } from '@/api/types/lamf/transaction.types';

/**
 * Cache keys for every LAMF read, in one place.
 *
 * Previously one per hook module, which is how `['transactions']` came to be
 * shared with the wealth transactions read under a different shape. The seam
 * needs them together anyway: a loan step invalidates a key that belongs to a
 * different module's hook.
 */
export const LAMF_QUERY_KEYS = {
  root: ['lamf'] as const,

  loanDetails: ['loan-details'] as const,
  loanAdditionalData: ['loan-additional-data'] as const,
  loanAgreement: ['loan-agreement'] as const,
  loanMandate: ['loan-mandate'] as const,
  postLoanDetails: ['post-loan-details'] as const,

  transactions: ['transactions'] as const,
  transactionLists: () => ['transactions', 'list'] as const,
  transactionList: (filters: TransactionFilterDto) =>
    ['transactions', 'list', filters] as const,
  transactionDetails: () => ['transactions', 'detail'] as const,
  transactionDetail: (id: string) => ['transactions', 'detail', id] as const,

  kycStatus: ['kyc-status'] as const,

  offers: ['lamf', 'offer', 'list'] as const,
  serviceability: ['serviceability'] as const,

  lender: ['lender'] as const,
  lenderServiceability: (userId: string) =>
    ['lender', 'serviceability', userId] as const,
  lenderRedirection: (userId: string, lender: LenderEnum) =>
    ['lender', 'redirection', userId, lender] as const,

  portfolio: ['portfolio'] as const,
  portfolioV1: ['portfolio-v1'] as const,
  portfolioV1FetchState: ['portfolio-v1-fetch-state'] as const,
};
