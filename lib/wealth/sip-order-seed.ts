import {
  WealthOrderStatus,
  type InvestmentOrderDetailsResponse,
  type InvestmentOrderListItem,
  type UpsertInvestmentOrderPayload,
  type UpsertInvestmentOrderResponse,
} from '@/api/types/wealth';

export function seedInvestmentOrderDetails(input: {
  previous?: InvestmentOrderDetailsResponse;
  response: UpsertInvestmentOrderResponse;
  payload: UpsertInvestmentOrderPayload;
  listRow?: InvestmentOrderListItem;
}): InvestmentOrderDetailsResponse {
  const { previous, response, payload, listRow } = input;
  const isSip = response.systematic;
  const money = previous ?? listRow;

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
    startDate: isSip
      ? response.startDate || payload.startDate || previous?.startDate || null
      : null,
    amount: response.amount,
    frequency: isSip
      ? response.frequency || payload.frequency || previous?.frequency || null
      : null,
    systematic: isSip,
    activatedAt:
      previous?.activatedAt !== undefined
        ? previous.activatedAt
        : listRow?.activatedAt,
    nextInstallmentDate: previous?.nextInstallmentDate ?? null,
    unitsAllocationDate: previous?.unitsAllocationDate ?? null,
    status:
      previous?.status || listRow?.status || WealthOrderStatus.AMOUNT_SELECTED,
    bankId: response.bankId || payload.bankId || previous?.bankId || null,
    goal: payload.goal || response.goal || previous?.goal || null,
    goalTargetDate:
      response.goalTargetDate ??
      payload.goalTargetDate ??
      previous?.goalTargetDate ??
      null,
    goalTargetAmount:
      response.goalTargetAmount ??
      payload.goalTargetAmount ??
      previous?.goalTargetAmount ??
      null,
    investedAmount: money?.investedAmount ?? null,
    currentValue: money?.currentValue ?? null,
  };
}
