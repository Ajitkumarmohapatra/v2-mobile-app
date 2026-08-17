import type { LenderEnum } from '@/api/types/mf-portfolio';

/**
 * Cache keys for the MF-portfolio reads.
 *
 * Their own module so the write seam (`mf-portfolio-cache.ts`) and the hooks
 * can share them without depending on each other.
 */
export const MF_PORTFOLIO_QUERY_KEYS = {
  root: ['mf-portfolio'] as const,
  holdings: ['mf-portfolio', 'holdings'] as const,
  /** Where the RTA fetch journey currently stands. */
  fetchState: ['mf-portfolio', 'fetch-state'] as const,
  pledges: ['mf-portfolio', 'pledges'] as const,
  pledgeStatus: ['mf-portfolio', 'pledge-status'] as const,
  eligibilitySummary: ['mf-portfolio', 'eligibility', 'summary'] as const,
  /** Prefix for every per-lender eligibility read. */
  eligibilityDetails: ['mf-portfolio', 'eligibility', 'detail'] as const,
  eligibilityDetail: (lender?: LenderEnum) =>
    ['mf-portfolio', 'eligibility', 'detail', lender ?? 'all'] as const,
  serviceability: ['mf-portfolio', 'serviceability'] as const,
};
