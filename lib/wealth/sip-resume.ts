import type { InvestmentOrderDetailsResponse } from '@/api/types/wealth';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

import { investmentOrderDraftFromDetails } from './sip-order-draft';

/** Seed every wizard field from the authoritative order-details endpoint. */
export function seedSipResumeDraft(
  order: InvestmentOrderDetailsResponse,
): void {
  useInvestmentOrderFlowStore
    .getState()
    .replaceDraft(investmentOrderDraftFromDetails(order));
}

export { investmentOrderDraftFromDetails } from './sip-order-draft';
