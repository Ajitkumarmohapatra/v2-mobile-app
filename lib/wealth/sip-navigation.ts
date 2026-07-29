import { useInvestmentOrderFlowStore } from '@/store/wealth';

export {
  normalizeInvestmentOrderIdParam,
  SIP_INVESTMENT_ORDER_QUERY_PARAM,
  sipInvestmentOrderRoute,
} from './sip-order-route';

/** Start a new SIP without accidentally reusing a persisted edit/order ID. */
export function resetSipDraftForNewOrder(): void {
  useInvestmentOrderFlowStore.getState().clearInvestmentOrderFlow();
}
