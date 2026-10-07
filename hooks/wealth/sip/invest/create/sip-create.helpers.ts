import type {
  FundDetailsResponse,
  InvestmentOrderListItem,
  UpsertInvestmentOrderPayload,
} from '@/api/types/wealth';
import { getSocialProofCount } from '@/lib/wealth/amount-social-proof';
import {
  formatStartDate,
  getFirstInstallmentDate,
  normalizeAllowedDates,
  resolveAllowedSipDay,
} from '@/lib/wealth/first-installment-date';

export type InvestmentMode = 'daily' | 'monthly' | 'lumpsum';

const MAX_AMOUNT_OPTIONS = 3;

const FALLBACK_AMOUNT_OPTIONS: Record<InvestmentMode, number[]> = {
  daily: [51, 100, 501],
  monthly: [1_000, 5_000, 10_000],
  lumpsum: [5_000, 25_000, 50_000],
};

const RECOMMENDED_OPTION_INDEX = 1;

/** Daily cards are fixed by product: ₹101 · ₹151 (most picked) · ₹501. */
const DAILY_AMOUNT_OPTIONS = [101, 151, 501];
const DAILY_RECOMMENDED_AMOUNT = 151;

/** The three rungs as the backend defines them, before this fund's own band. */
function toLadder(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(raw.map(Number).filter((value) => Number.isFinite(value))),
  )
    .sort((a, b) => a - b)
    .slice(0, MAX_AMOUNT_OPTIONS);
}

export interface AmountLimits {
  supported: boolean;
  min: number;
  max: number;
  allowedDates: number[];
  amountOptions: number[];
  recommendedAmount: number;
  unsupportedReason?: string;
}

const UNSUPPORTED: AmountLimits = {
  supported: false,
  min: 0,
  max: 0,
  allowedDates: [],
  amountOptions: [],
  recommendedAmount: 0,
};

function unsupported(reason?: string): AmountLimits {
  return reason ? { ...UNSUPPORTED, unsupportedReason: reason } : UNSUPPORTED;
}

export function resolveSelectedFund(
  funds: FundDetailsResponse[],
  selectedFundId: string | null,
): FundDetailsResponse | undefined {
  if (!funds.length) return undefined;
  return funds.find((fund) => fund.fundId === selectedFundId) ?? funds[0];
}

export function resolveInvestmentMode(
  isSip: boolean | null | undefined,
  scheduleFrequency: string | null | undefined,
): InvestmentMode {
  if (isSip === false) return 'lumpsum';
  return scheduleFrequency?.toLowerCase() === 'monthly' ? 'monthly' : 'daily';
}

export function hasMatchingOrderCreatedOn(
  orders: Pick<InvestmentOrderListItem, 'createdAt' | 'systematic'>[],
  isSip: boolean,
  now: Date = new Date(),
): boolean {
  const targetDate = formatStartDate(now);
  return orders.some((order) => {
    if (!order.createdAt || order.systematic !== isSip) return false;
    const createdAt = new Date(order.createdAt);
    return (
      !Number.isNaN(createdAt.getTime()) &&
      formatStartDate(createdAt) === targetDate
    );
  });
}

export function findFundByIdOrIsin(
  funds: FundDetailsResponse[],
  fundId: string | null | undefined,
  isin?: string | null,
): FundDetailsResponse | undefined {
  const id = fundId?.trim();
  const code = isin?.trim().toUpperCase();
  return (
    (id ? funds.find((fund) => fund.fundId === id) : undefined) ??
    (code ? funds.find((fund) => fund.isin.toUpperCase() === code) : undefined)
  );
}

export function getAmountLimits(
  fund: FundDetailsResponse | undefined,
  investmentMode: InvestmentMode,
): AmountLimits {
  const isOneTime = investmentMode === 'lumpsum';
  const sipRange = isOneTime
    ? undefined
    : fund?.investmentLimits?.sip?.[investmentMode];
  const range = isOneTime ? fund?.investmentLimits?.lumpsum : sipRange;
  if (!range || sipRange?.allowed === false) return unsupported();

  const min = Number(range.minAmount);
  const max = Number(range.maxAmount);
  if (!Number.isFinite(min) || min <= 0 || !Number.isFinite(max)) {
    return unsupported();
  }
  if (max !== 0 && max < min) return unsupported();

  const allowedDates = normalizeAllowedDates(sipRange?.allowedDates);
  if (
    investmentMode === 'monthly' &&
    Array.isArray(sipRange?.allowedDates) &&
    allowedDates.length === 0
  ) {
    return unsupported(
      'Monthly SIP is unavailable for this fund — it has no investment dates.',
    );
  }

  const ceiling = max > 0 ? max : Number.POSITIVE_INFINITY;

  const backendLadder =
    investmentMode === 'daily'
      ? toLadder(DAILY_AMOUNT_OPTIONS)
      : toLadder(range.amountOptions);
  const ladder = backendLadder.length
    ? backendLadder
    : toLadder(FALLBACK_AMOUNT_OPTIONS[investmentMode]);
  const amountOptions = ladder.filter(
    (value) => value >= min && value <= ceiling,
  );
  const backendRecommended =
    investmentMode === 'daily'
      ? DAILY_RECOMMENDED_AMOUNT
      : Number(range.recommendedAmount);
  const ladderRecommended =
    ladder[Math.min(RECOMMENDED_OPTION_INDEX, ladder.length - 1)];
  const recommendedAmount = amountOptions.includes(backendRecommended)
    ? backendRecommended
    : ladderRecommended !== undefined &&
        amountOptions.includes(ladderRecommended)
      ? ladderRecommended
      : min;

  return {
    supported: true,
    min,
    max: ceiling,
    allowedDates,
    amountOptions,
    recommendedAmount,
  };
}

export interface AmountPresetOption {
  value: number;
  label: string;
  recommended: boolean;
  /** "N people investing" social-proof count for this card. */
  socialCount: number | null;
}

/** Card slot used for social-proof ranges: 0 left, 1 most picked, 2 right. */
function socialProofSlot(value: number, recommended: number): number {
  if (value === recommended) return 1;
  return value < recommended ? 0 : 2;
}

export function buildAmountPresets(
  limits: AmountLimits,
  investmentMode: InvestmentMode,
): AmountPresetOption[] {
  if (!limits.supported) return [];

  return limits.amountOptions.map((value) => ({
    value,
    label: `₹${value.toLocaleString('en-IN')}`,
    recommended:
      limits.recommendedAmount > 0 && value === limits.recommendedAmount,
    socialCount: getSocialProofCount(
      investmentMode,
      socialProofSlot(value, limits.recommendedAmount),
      value,
    ),
  }));
}

export function getAmountError(
  amount: number,
  limits: AmountLimits,
): string | undefined {
  if (!limits.supported) {
    return (
      limits.unsupportedReason ??
      'This fund does not support this investment option'
    );
  }
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter a valid amount';
  if (amount < limits.min) {
    return `Minimum is ₹${limits.min.toLocaleString('en-IN')}`;
  }
  if (amount > limits.max) {
    return `Maximum is ₹${limits.max.toLocaleString('en-IN')}`;
  }
  return undefined;
}

export function resolveMonthlyStartDate(
  day: number,
  allowedDates: number[],
  now: Date = new Date(),
): string {
  const resolvedDay = resolveAllowedSipDay(day, allowedDates);
  return formatStartDate(getFirstInstallmentDate(resolvedDay, now));
}

export function buildInvestmentOrderPayload({
  investmentOrderId,
  fund,
  amount,
  investmentMode,
  monthlyStartDate,
  goal,
}: {
  investmentOrderId: string | null;
  fund: FundDetailsResponse;
  amount: number;
  investmentMode: InvestmentMode;
  monthlyStartDate: string;
  goal?: string | null;
}): UpsertInvestmentOrderPayload {
  const isSip = investmentMode !== 'lumpsum';
  const payload: UpsertInvestmentOrderPayload = {
    fundId: (fund.fundId ?? '').trim() || (fund.isin ?? '').trim(),
    amount,
    systematic: isSip,
  };

  if (investmentMode !== 'lumpsum') payload.frequency = investmentMode;

  const goalLabel = goal?.trim();
  if (goalLabel) payload.goal = goalLabel;

  if (!payload.fundId) throw new Error('Selected fund is missing its id');

  if (investmentOrderId) payload.investmentOrderId = investmentOrderId;
  if (investmentMode === 'monthly') payload.startDate = monthlyStartDate;

  return payload;
}
