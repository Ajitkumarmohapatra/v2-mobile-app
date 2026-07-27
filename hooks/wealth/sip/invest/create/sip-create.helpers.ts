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

/**
 * Chip ladder the design calls for. Values below the fund's own minimum are
 * dropped rather than offered: a chip that lands the user on "Minimum is ₹X"
 * is an invitation to fail.
 */
const PRESET_LADDER = [51, 151, 250];

/** Round up to a readable figure, so a derived chip never reads as ₹307. */
function roundUpToNice(value: number): number {
  const stepSize = value < 1_000 ? 50 : value < 10_000 ? 100 : 500;
  return Math.ceil(value / stepSize) * stepSize;
}

export interface AmountPresetOption {
  value: number;
  label: string;
  popular?: boolean;
}

/**
 * Preset amounts for the chip row, guaranteed to sit inside the fund's
 * allowed range.
 *
 * The minimum always leads: it is the cheapest way in, and showing it as a
 * chip is what makes the "Minimum is ₹X" line redundant rather than
 * contradictory. Higher rungs come from the designed ladder where they still
 * clear the minimum, and are derived from it where they do not.
 */
export function buildAmountPresets(
  limits: AmountLimits,
  count = 3,
): AmountPresetOption[] {
  if (!limits.supported || limits.min <= 0) return [];

  const values: number[] = [limits.min];
  const push = (candidate: number) => {
    if (values.length >= count) return;
    if (candidate <= limits.min || candidate > limits.max) return;
    if (values.includes(candidate)) return;
    values.push(candidate);
  };

  PRESET_LADDER.forEach(push);
  // The ladder ran out — every rung was below the minimum, or above the cap.
  // Derive the rest from the minimum so the row is never a lone chip.
  [3, 5, 10].forEach((multiple) => push(roundUpToNice(limits.min * multiple)));

  const sorted = values.slice(0, count).sort((a, b) => a - b);
  // Middle rung carries the badge, matching the designed row.
  const popularIndex = sorted.length > 2 ? 1 : sorted.length - 1;

  return sorted.map((value, index) => ({
    value,
    label: `₹${value.toLocaleString('en-IN')}`,
    popular: index === popularIndex,
  }));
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
