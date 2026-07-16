/**
 * MOCK for in-depth single-fund details.
 *
 * ⚠️ No backend endpoint. `GET /wealth/funds` returns only a basic array of all
 * funds; `?isin=` filters to one but returns the SAME basic shape. In-depth
 * fields (risk profile, returns, fund facts, holdings, allocation, manager)
 * have no API. See api/mocks/wealth-fund-details.get.md.
 */
import type { FundInDepthDetails } from '@/api/types/wealth';

const NETWORK_DELAY_MS = 400;

/** Canonical mock detail sheet — mirrors the original static screen content. */
function buildMockDetails(isin: string): FundInDepthDetails {
  return {
    isin,
    summary: {
      title: 'Insta Pru equity & debt fund',
      category: 'Hybrid',
      riskProfile: 'Aggressive',
      returns: '~14%',
      returnsSuffix: 'p.a.* expected',
    },
    about:
      'A hybrid fund blending equity growth with debt stability. Good for ' +
      'first-time investors who want growth with a safety cushion.',
    manager: {
      name: 'Diljeet Dosanjh',
      bio: '30+ yrs managing funds · ICICI Pru',
      yearsExp: 30,
    },
    stats: [
      { label: 'Fund house', value: 'ICICI Pru' },
      { label: 'Category', value: 'Hybrid' },
      { label: 'Minimum SIP', value: '₹100/day' },
      { label: 'Exit load', value: '1% < 1yr' },
    ],
    allocation: { equityPercent: 70, debtPercent: 30 },
    holdings: [
      { name: 'Reliance Industries', percent: '8.2%' },
      { name: 'HDFC Bank', percent: '7.1%' },
      { name: 'Infosys', percent: '6.8%' },
      { name: 'ICICI Bank', percent: '6.3%' },
      { name: 'TCS', percent: '5.9%' },
    ],
    details: [
      { label: 'Fund manager', value: 'Diljeet Dosanjh' },
      { label: 'AUM', value: '₹42,568 Cr' },
      { label: 'NAV', value: '₹87.42 (as of today)' },
      { label: 'Inception date', value: '15 May 2008' },
      { label: 'Benchmark', value: 'NIFTY 50 TR Index' },
      { label: 'SEBI category', value: 'Hybrid' },
      { label: 'Expense ratio', value: '1.82%' },
      { label: 'Lock-in', value: 'None' },
      { label: 'Exit load', value: '1% if redeemed < 1yr' },
    ],
  };
}

export function getFundInDepthMock(isin: string): Promise<FundInDepthDetails> {
  return new Promise((resolve) =>
    setTimeout(() => resolve(buildMockDetails(isin)), NETWORK_DELAY_MS),
  );
}
