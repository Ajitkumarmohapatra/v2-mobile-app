import type { InvestmentOrderDetailsResponse } from '@/api/types/wealth';
import type { WealthInvestmentOrderDraft } from '@/store/wealth';

function normalizeFrequency(
  value: string | null | undefined,
): 'daily' | 'monthly' | null {
  const normalized = value?.trim().toLowerCase();
  return normalized === 'daily' || normalized === 'monthly' ? normalized : null;
}

/** Translate the backend details response into the persisted wizard model. */
export function investmentOrderDraftFromDetails(
  order: InvestmentOrderDetailsResponse,
): WealthInvestmentOrderDraft {
  return {
    investmentOrderId: order.investmentOrderId.trim(),
    fundId: order.fundId?.trim() || null,
    isin: order.isin?.trim().toUpperCase() || null,
    amount: order.amount,
    frequency: normalizeFrequency(order.frequency),
    startDate: order.startDate?.trim() || '',
    endDate: null,
    bankId: order.bankId?.trim() || null,
    systematic: order.systematic,
  };
}
