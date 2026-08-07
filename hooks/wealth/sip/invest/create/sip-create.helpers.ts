import type {
  FundDetailsResponse,
  UpsertInvestmentOrderPayload,
} from '@/api/types/wealth';
import {
  formatStartDate,
  getFirstInstallmentDate,
  normalizeAllowedDates,
  resolveAllowedSipDay,
} from '@/lib/wealth/first-installment-date';

export type SipFrequency = 'daily' | 'monthly';

export interface AmountLimits {
  supported: boolean;
  min: number;
  max: number;
  allowedDates: number[];
  /** Per-fund chip values from the backend. Empty when it offers none. */
  amountOptions: number[];
  /** Why this frequency is unavailable, when it is. */
  unsupportedReason?: string;
}

const UNSUPPORTED: AmountLimits = {
  supported: false,
  min: 0,
  max: 0,
  allowedDates: [],
  amountOptions: [],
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

/**
 * The selected fund, only when it is genuinely the one asked for.
 *
 * Distinct from {@link resolveSelectedFund}, which falls back to the first
 * fund. That fallback is right while the user is choosing, and wrong when
 * resuming an existing order: submitting then re-points that order at a
 * different scheme than the one it was created with.
 */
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
  frequency: SipFrequency,
): AmountLimits {
  const range = fund?.investmentLimits?.sip?.[frequency];
  if (!range || range.allowed === false) return unsupported();

  const min = Number(range.minAmount);
  const max = Number(range.maxAmount);
  // Fail closed on a range that cannot be satisfied: a non-positive minimum or
  // an inverted band is not "uncapped", it is unusable, and letting it through
  // means the backend rejects the amount at upsert instead.
  if (!Number.isFinite(min) || min <= 0 || !Number.isFinite(max)) {
    return unsupported();
  }
  // `maxAmount: 0` is core-server's "no ceiling"; anything else below the
  // minimum is a broken band.
  if (max !== 0 && max < min) return unsupported();

  const allowedDates = normalizeAllowedDates(range.allowedDates);
  // An explicitly empty allowed-dates list means the fund accepts monthly SIPs
  // on no date at all — the order would be created with a date it can never
  // debit on.
  if (
    frequency === 'monthly' &&
    Array.isArray(range.allowedDates) &&
    allowedDates.length === 0
  ) {
    return unsupported(
      'Monthly SIP is unavailable for this fund — it has no investment dates.',
    );
  }

  const ceiling = max > 0 ? max : Number.POSITIVE_INFINITY;

  return {
    supported: true,
    min,
    max: ceiling,
    allowedDates,
    amountOptions: Array.isArray(range.amountOptions)
      ? range.amountOptions
          .map((value) => Number(value))
          .filter((value) => Number.isFinite(value) && value > 0)
      : [],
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
 * The fund's own `amountOptions` win when core-server sends them: they are
 * per-fund merchandising chosen by the backend, and overriding them with a
 * build-time ladder made every fund offer the same three amounts regardless of
 * what it actually costs to enter.
 *
 * Without them the minimum leads — it is the cheapest way in, and showing it as
 * a chip is what makes the "Minimum is ₹X" line redundant rather than
 * contradictory — followed by the designed ladder where its rungs still clear
 * the minimum, and derived rungs where they do not.
 */
export function buildAmountPresets(
  limits: AmountLimits,
  count = 3,
): AmountPresetOption[] {
  if (!limits.supported || limits.min <= 0) return [];

  const backendOptions = limits.amountOptions
    .filter((value) => value >= limits.min && value <= limits.max)
    .sort((a, b) => a - b);

  if (backendOptions.length) {
    return toPresets(Array.from(new Set(backendOptions)).slice(0, count));
  }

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

  return toPresets(values.slice(0, count).sort((a, b) => a - b));
}

function toPresets(values: number[]): AmountPresetOption[] {
  // Middle rung carries the badge, matching the designed row.
  const popularIndex = values.length > 2 ? 1 : values.length - 1;
  return values.map((value, index) => ({
    value,
    label: `₹${value.toLocaleString('en-IN')}`,
    popular: index === popularIndex,
  }));
}

export function getAmountError(
  amount: number,
  limits: AmountLimits,
): string | undefined {
  if (!limits.supported) {
    return (
      limits.unsupportedReason ?? 'This fund does not support this frequency'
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

/**
 * The date a monthly SIP started on `day` would first debit.
 *
 * Always at least `FIRST_INSTALLMENT_BUFFER_DAYS` out: the mandate has to
 * reach the bank before the first debit, and the previous version of this
 * scanned from *today*, so a SIP could be created to debit the same day.
 */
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
  frequency,
  monthlyStartDate,
  goal,
}: {
  investmentOrderId: string | null;
  fund: FundDetailsResponse;
  amount: number;
  frequency: SipFrequency;
  monthlyStartDate: string;
  /** Free-text goal label. Omitted from the payload when empty. */
  goal?: string | null;
}): UpsertInvestmentOrderPayload {
  const payload: UpsertInvestmentOrderPayload = {
    fundId: (fund.fundId ?? '').trim() || (fund.isin ?? '').trim(),
    amount,
    frequency,
    systematic: true,
  };

  const goalLabel = goal?.trim();
  if (goalLabel) payload.goal = goalLabel;

  if (!payload.fundId) throw new Error('Selected fund is missing its id');

  if (investmentOrderId) payload.investmentOrderId = investmentOrderId;
  if (frequency === 'monthly') payload.startDate = monthlyStartDate;

  return payload;
}
