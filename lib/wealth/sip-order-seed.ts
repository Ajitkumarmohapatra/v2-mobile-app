import {
  WealthOrderStatus,
  type InvestmentOrderDetailsResponse,
  type InvestmentOrderListItem,
  type UpsertInvestmentOrderPayload,
  type UpsertInvestmentOrderResponse,
} from '@/api/types/wealth';

/** A brand-new order has no money in it yet. */
const EMPTY_HOLDINGS: InvestmentOrderDetailsResponse['holdings'] = {
  totalMarketValue: 0,
  totalInvestedValue: 0,
  gainLossAmount: 0,
  gainLossPercentage: 0,
};

export function seedInvestmentOrderDetails(input: {
  /** The detail row already cached for this order, when this is an edit. */
  previous?: InvestmentOrderDetailsResponse;
  response: UpsertInvestmentOrderResponse;
  payload: UpsertInvestmentOrderPayload;
  /** The list row for this order, the only response pairing an id with an ISIN. */
  listRow?: InvestmentOrderListItem;
}): InvestmentOrderDetailsResponse {
  const { previous, response, payload, listRow } = input;

  return {
    investmentOrderId: response.investmentOrderId,
    fundId:
      response.fundId ||
      payload.fundId ||
      previous?.fundId ||
      listRow?.fundId ||
      null,
    isin: previous?.isin || listRow?.isin || null,
    fundName: previous?.fundName || listRow?.fundName || '',
    startDate:
      response.startDate || payload.startDate || previous?.startDate || null,
    amount: response.amount,
    frequency:
      response.frequency || payload.frequency || previous?.frequency || '',
    nextInstallmentDate: previous?.nextInstallmentDate ?? null,
    // core-server creates every order at `amount_selected`; an order that
    // already existed keeps whatever status it had progressed to, since an
    // amount or bank change does not move it backwards.
    status:
      previous?.status || listRow?.status || WealthOrderStatus.AMOUNT_SELECTED,
    holdings: previous?.holdings ?? EMPTY_HOLDINGS,
    bankId: response.bankId || payload.bankId || previous?.bankId || null,
    // The just-sent goal is the freshest one; the server echoes it back on the
    // next read. A request that carried none leaves the stored goal alone.
    goal: payload.goal || response.goal || previous?.goal || null,
  };
}
