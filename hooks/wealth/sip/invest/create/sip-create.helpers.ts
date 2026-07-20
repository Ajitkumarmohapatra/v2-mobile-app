import type {
  FundDetailsResponse,
  UpsertInvestmentOrderPayload,
} from '@/api/types/wealth';

export type SipFrequency = 'daily' | 'monthly';

export interface AmountLimits {
  supported: boolean;
  min: number;
  max: number;
  allowedDates: number[];
}

export function resolveSelectedFund(
  funds: FundDetailsResponse[],
  selectedFundId: string | null,
): FundDetailsResponse | undefined {
  if (!funds.length) return undefined;
  return funds.find((fund) => fund.fundId === selectedFundId) ?? funds[0];
}

export function getAmountLimits(
  fund: FundDetailsResponse | undefined,
  frequency: SipFrequency,
): AmountLimits {
  const range = fund?.investmentLimits?.sip?.[frequency];
  if (!range || range.allowed === false) {
    return { supported: false, min: 0, max: 0, allowedDates: [] };
  }

  const min = Number(range.minAmount);
  const max = Number(range.maxAmount);
  if (!Number.isFinite(min) || min < 0 || !Number.isFinite(max)) {
    return { supported: false, min: 0, max: 0, allowedDates: [] };
  }

  return {
    supported: true,
    min,
    max: max > 0 ? max : Number.POSITIVE_INFINITY,
    allowedDates: Array.isArray(range.allowedDates) ? range.allowedDates : [],
  };
}

export function getAmountError(
  amount: number,
  limits: AmountLimits,
): string | undefined {
  if (!limits.supported) return 'This fund does not support this frequency';
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter a valid amount';
  if (amount < limits.min) {
    return `Minimum is ₹${limits.min.toLocaleString('en-IN')}`;
  }
  if (amount > limits.max) {
    return `Maximum is ₹${limits.max.toLocaleString('en-IN')}`;
  }
  return undefined;
}

function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function resolveMonthlyStartDate(
  now: Date,
  allowedDates: number[],
): string {
  const validDates = new Set(
    allowedDates.filter(
      (day) => Number.isInteger(day) && day >= 1 && day <= 31,
    ),
  );
  if (!validDates.size) return formatUtcDate(now);

  for (let offset = 0; offset <= 62; offset += 1) {
    const candidate = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + offset,
      ),
    );
    if (validDates.has(candidate.getUTCDate())) return formatUtcDate(candidate);
  }

  return formatUtcDate(now);
}

export function buildInvestmentOrderPayload({
  investmentOrderId,
  fund,
  amount,
  frequency,
  monthlyStartDate,
}: {
  investmentOrderId: string | null;
  fund: FundDetailsResponse;
  amount: number;
  frequency: SipFrequency;
  monthlyStartDate: string;
}): UpsertInvestmentOrderPayload {
  const payload: UpsertInvestmentOrderPayload = {
    fundId: (fund.fundId ?? '').trim() || (fund.isin ?? '').trim(),
    amount,
    frequency,
    systematic: true,
  };

  if (!payload.fundId) throw new Error('Selected fund is missing its id');

  if (investmentOrderId) payload.investmentOrderId = investmentOrderId;
  if (frequency === 'monthly') payload.startDate = monthlyStartDate;

  return payload;
}
