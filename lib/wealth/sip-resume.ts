/**
 * Resuming a pending SIP from the dashboard.
 *
 * The SIP flow is driven by the persisted investment-order draft, not by route
 * params, so resuming means seeding that draft from the order before
 * navigating. Skipping this is what made a resumed order start a *new* order:
 * without `investmentOrderId` the create flow has nothing to continue.
 */

import type { WealthFrequency } from '@/api/types/wealth';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

export interface SipResumeSeed {
  id: string;
  fundId: string | null;
  isin: string | null;
  sipAmount: number;
  frequency: string;
}

function coerceFrequency(value: string): WealthFrequency {
  return value.trim().toLowerCase() === 'monthly' ? 'monthly' : 'daily';
}

/**
 * Seed the draft so the resumed step acts on this order.
 *
 * `startDate`/`bankId` are deliberately left empty: the list endpoint does not
 * return them, and carrying a stale or invented value into the flow is worse
 * than letting the step re-read them from the backend.
 */
export function seedSipResumeDraft(item: SipResumeSeed): void {
  useInvestmentOrderFlowStore.getState().replaceDraft({
    investmentOrderId: item.id,
    fundId: item.fundId,
    isin: item.isin,
    amount: item.sipAmount,
    frequency: coerceFrequency(item.frequency),
    startDate: '',
    endDate: null,
    bankId: null,
    systematic: true,
  });
}
