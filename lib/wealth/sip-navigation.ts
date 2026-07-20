import { useInvestmentOrderFlowStore } from '@/store/wealth';

/** Start a new SIP without accidentally reusing a persisted edit/order ID. */
export function resetSipDraftForNewOrder(): void {
  useInvestmentOrderFlowStore.getState().clearInvestmentOrderFlow();
}
