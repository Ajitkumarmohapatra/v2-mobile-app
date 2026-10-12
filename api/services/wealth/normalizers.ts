import type {
  AllocationItem,
  FundDetailsResponse,
  InvestmentLimits,
  InvestmentOrderDetailsResponse,
  InvestmentOrderListItem,
  InvestmentOrderListResponse,
  PortfolioSummaryResponse,
  TransactionTimelineStep,
  UnattributedHoldingValue,
  UpsertInvestmentOrderResponse,
  WealthHolding,
  WealthHoldingsResponse,
  WealthOrderTransactionsResponse,
  WealthTransactionDetail,
  WealthTransactionItem,
  WealthTransactionListResponse,
  WealthTransactionMonth,
  WithdrawalDetailPart,
} from '@/api/types/wealth';
import { logWarn } from '@/lib/observability/logging';
import { isLiveSipStatus } from '@/lib/wealth/sip-order-status';
import {
  normalizeDashboardOrder,
  normalizeDashboardSummary,
  normalizeOrderDetailsLedgerFields,
} from './dashboard-normalizers';

/** Permissive wire shape for investment-order JSON before normalization. */
export interface RawInvestmentOrder {
  investmentOrderId?: string | number;
  sipId?: string | number;
  id?: string | number;
  fundId?: string;
  isin?: string;
  fundName?: string;
  schemeName?: string;
  amount?: number | string;
  sipAmount?: number | string;
  frequency?: string | null;
  systematic?: boolean;
  status?: string;
  startDate?: string;
  nextInstallmentDate?: string;
  bankId?: string;
}

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

function pickIdFromKeys(raw: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const v = raw[key];
    if (typeof v === 'string' && v.length > 0) return v;
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  }
  return '';
}

/** First non-empty string among ordered keys (alias chain). */
export function pickString(
  raw: Record<string, unknown>,
  keys: string[],
  fallback = '',
): string {
  for (const key of keys) {
    const v = raw[key];
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return fallback;
}

export function pickNullableString(
  raw: Record<string, unknown>,
  key: string,
): string | null {
  const v = raw[key];
  return typeof v === 'string' ? v : null;
}

function pickBoolean(
  raw: Record<string, unknown>,
  key: string,
  fallback: boolean,
): boolean {
  const value = raw[key];
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return fallback;
}

export function pickNumber(
  raw: Record<string, unknown>,
  keys: string[],
  fallback = 0,
): number {
  for (const key of keys) {
    const v = raw[key];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '') {
      const n = Number(v);
      if (Number.isFinite(n)) return n;
    }
  }
  return fallback;
}

function pickRequiredNumber(
  raw: Record<string, unknown>,
  keys: string[],
  shape?: string,
): number {
  const value = pickNumber(raw, keys, Number.NaN);
  if (!Number.isFinite(value)) {
    throw new Error(
      shape
        ? `Missing numeric field: ${keys[0]} (response fields: ${shape})`
        : `Missing numeric field: ${keys[0]}`,
    );
  }
  return value;
}

/**
 * A wire date as `YYYY-MM-DD`.
 *
 * Both dates an order carries run through this, so the day core-server named is
 * the day every screen renders. Keeping the raw timestamp on one of them and
 * not the other meant the same calendar day formatted differently depending on
 * which field a screen happened to read.
 */
function normalizeStartDateValue(raw: unknown): string | null {
  if (raw == null) return null;

  if (typeof raw === 'string') {
    const value = raw.trim();
    if (!value) return null;
    const dateOnly = value.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/);
    return dateOnly ? dateOnly[1] : value;
  }

  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }

  return String(raw);
}

/**
 * A date field, read through its alias chain.
 *
 * Aliases are read in order — the documented name first — and the first value
 * that survives {@link normalizeStartDateValue} wins. Nothing else in the SIP
 * flow can tell a date the server did not send from one it sent under a name
 * this file does not read: both arrive as `null`, and every screen renders that
 * as date-free copy ("on your first investment date") rather than the day the
 * money actually moves. Accepting the spelling variants costs one lookup each.
 */
function pickDateValue(
  raw: Record<string, unknown>,
  keys: readonly string[],
): string | null {
  for (const key of keys) {
    const value = normalizeStartDateValue(raw[key]);
    if (value) return value;
  }
  return null;
}

const START_DATE_KEYS = ['startDate', 'start_date'] as const;

const NEXT_INSTALLMENT_DATE_KEYS = [
  'nextInstallmentDate',
  'next_installment_date',
  'nextInstalmentDate',
  'next_instalment_date',
  'nextPaymentDate',
  'next_payment_date',
] as const;

/**
 * The allotment date, read through the same alias chain treatment.
 *
 * Documented name first. The singular spellings are here for the same reason
 * the instalment chain carries its variants: a date that arrives under a name
 * this file does not read is indistinguishable from one the backend never sent,
 * and both render as "once the fund house processes this order".
 */
const GOAL_TARGET_DATE_KEYS = ['goalTargetDate', 'goal_target_date'] as const;
const GOAL_TARGET_AMOUNT_KEYS = ['goalTargetAmount', 'goal_target_amount'];

const UNITS_ALLOCATION_DATE_KEYS = [
  'unitsAllocationDate',
  'units_allocation_date',
  'unitAllocationDate',
  'unit_allocation_date',
] as const;

/** Order id: API may use investmentOrderId, sipId, or id. */
export function pickInvestmentOrderId(raw: Record<string, unknown>): string {
  return pickIdFromKeys(raw, ['investmentOrderId', 'sipId', 'id']);
}

/** List row id: API may use id, investmentOrderId, or sipId. */
export function pickListItemId(raw: Record<string, unknown>): string {
  return pickIdFromKeys(raw, ['id', 'investmentOrderId', 'sipId']);
}

/** Upsert response order id: investmentOrderId or legacy id (not used for fundId). */
export function pickUpsertInvestmentOrderId(
  raw: Record<string, unknown>,
): string {
  return pickIdFromKeys(raw, ['investmentOrderId', 'id']);
}

/**
 * The field names a response arrived with — never the values.
 *
 * A rejected payload is otherwise indistinguishable from a dropped request:
 * both surface as "could not load", and only one of them is worth calling the
 * backend about. Names are safe to log; the values behind them are not.
 */
function describeShape(raw: unknown): string {
  if (raw === null) return 'null';
  if (Array.isArray(raw)) return `array[${raw.length}]`;
  if (typeof raw !== 'object') return typeof raw;
  const keys = Object.keys(raw as Record<string, unknown>);
  return keys.length ? keys.slice(0, 15).join(',') : 'empty object';
}

export function normalizeInvestmentOrderDetailsResponse(
  raw: unknown,
): InvestmentOrderDetailsResponse {
  const r = asRecord(raw);
  const investmentOrderId = pickInvestmentOrderId(r);
  if (!investmentOrderId) {
    throw new Error(
      `Missing investment order id (response fields: ${describeShape(raw)})`,
    );
  }
  const status = pickString(r, ['status'], '');
  const systematic = pickBoolean(r, 'systematic', true);
  const nextInstallmentDate = pickDateValue(r, NEXT_INSTALLMENT_DATE_KEYS);
  // A live SIP always has a next debit scheduled, and every screen that cannot
  // read one quietly falls back to date-free copy — which looks like ordinary
  // copy, so the field going missing (or arriving under a name not listed
  // above) shows up nowhere. Name it in dev, with the fields the body did
  // arrive with. Never the values behind them.
  if (
    __DEV__ &&
    systematic &&
    !nextInstallmentDate &&
    isLiveSipStatus(status)
  ) {
    logWarn(
      `[wealth] order ${investmentOrderId} is ${status} but carries no next instalment date (response fields: ${describeShape(raw)})`,
    );
  }

  return {
    investmentOrderId,
    fundId: pickNullableString(r, 'fundId'),
    isin: pickNullableString(r, 'isin'),
    fundName: pickString(r, ['fundName', 'schemeName'], ''),
    startDate: pickDateValue(r, START_DATE_KEYS),
    amount: pickRequiredNumber(r, ['amount'], describeShape(raw)),
    frequency: pickNullableString(r, 'frequency'),
    systematic,
    nextInstallmentDate,
    unitsAllocationDate: pickDateValue(r, UNITS_ALLOCATION_DATE_KEYS),
    status,
    bankId: pickNullableString(r, 'bankId'),
    goal: pickNullableString(r, 'goal'),
    goalTargetDate: pickDateValue(r, GOAL_TARGET_DATE_KEYS),
    goalTargetAmount: pickNullableNumber(r, GOAL_TARGET_AMOUNT_KEYS),
    rating: pickNullableNumber(r, ['rating']),
    investedAmount: pickNullableNumber(r, ['investedAmount']),
    currentValue: pickNullableNumber(r, ['currentValue']),
    ...normalizeOrderDetailsLedgerFields(raw),
  };
}

export function normalizeInvestmentOrderListItem(
  raw: Record<string, unknown>,
): InvestmentOrderListItem {
  return {
    ...normalizeDashboardOrder(raw),
    id: pickListItemId(raw),
    fundId: pickNullableString(raw, 'fundId'),
    isin: pickNullableString(raw, 'isin'),
    status: pickString(raw, ['status'], ''),
    fundName: pickString(raw, ['fundName', 'fund_name', 'schemeName'], ''),
    sipAmount: pickNumber(raw, ['sipAmount', 'sip_amount', 'amount'], 0),
    frequency: pickNullableString(raw, 'frequency'),
    systematic: pickBoolean(raw, 'systematic', true),
    createdAt:
      pickNullableString(raw, 'createdAt') ??
      pickNullableString(raw, 'created_at'),
    goal: pickNullableString(raw, 'goal'),
    goalTargetDate: pickDateValue(raw, GOAL_TARGET_DATE_KEYS),
    goalTargetAmount: pickNullableNumber(raw, GOAL_TARGET_AMOUNT_KEYS),
    investedAmount: pickNullableNumber(raw, ['investedAmount']),
    currentValue: pickNullableNumber(raw, ['currentValue']),
  };
}

function normalizeUnattributedHoldingValue(
  raw: unknown,
): UnattributedHoldingValue | null {
  const value = asRecord(raw);
  const investedAmount = pickNullableNumber(value, ['investedAmount']);
  const currentValue = pickNullableNumber(value, ['currentValue']);

  if (investedAmount == null || currentValue == null) return null;

  return { investedAmount, currentValue };
}

export function normalizeInvestmentOrderListResponse(
  raw: unknown,
): InvestmentOrderListResponse {
  if (Array.isArray(raw)) {
    return {
      data: raw.map((item) => normalizeInvestmentOrderListItem(asRecord(item))),
      total: raw.length,
      other: null,
    };
  }

  const parsed = asRecord(raw);
  if (!Array.isArray(parsed.data)) {
    throw new Error('Invalid investment order list response');
  }
  const data = parsed.data;

  return {
    data: data.map((item) => normalizeInvestmentOrderListItem(asRecord(item))),
    total: pickNumber(parsed, ['total'], data.length),
    other: normalizeUnattributedHoldingValue(parsed.other),
  };
}

export function normalizePortfolioSummaryResponse(
  raw: unknown,
): PortfolioSummaryResponse {
  const r = asRecord(raw);

  return {
    ...normalizeDashboardSummary(raw),
    totalInvestedAmount: pickRequiredNumber(r, [
      'totalInvestedAmount',
      'total_invested_amount',
    ]),
    currentMarketValue: pickRequiredNumber(r, [
      'currentMarketValue',
      'current_market_value',
    ]),
    returnsAndLoss: pickRequiredNumber(r, [
      'returnsAndLoss',
      'returns_and_loss',
      'unrealizedGain',
      'unrealized_gain',
    ]),
    returnsAndLossPercentage: pickRequiredNumber(r, [
      'returnsAndLossPercentage',
      'returns_and_loss_percentage',
      'absoluteReturn',
      'absolute_return',
    ]),
    cagr: pickRequiredNumber(r, ['cagr']),
    xirr: pickRequiredNumber(r, ['xirr']),
    pendingInvestmentAmount: pickRequiredNumber(r, [
      'pendingInvestmentAmount',
      'pending_investment_amount',
    ]),
  };
}

export function normalizeUpsertInvestmentOrderResponse(
  raw: Record<string, unknown>,
): UpsertInvestmentOrderResponse {
  return {
    investmentOrderId: pickUpsertInvestmentOrderId(raw),
    fundId: typeof raw.fundId === 'string' ? raw.fundId : null,
    amount: pickNumber(raw, ['amount'], 0),
    frequency: pickNullableString(raw, 'frequency'),
    systematic: pickBoolean(raw, 'systematic', true),
    startDate: pickDateValue(raw, START_DATE_KEYS),
    bankId: pickNullableString(raw, 'bankId'),
    goal: pickNullableString(raw, 'goal'),
    goalTargetDate: pickDateValue(raw, GOAL_TARGET_DATE_KEYS),
    goalTargetAmount: pickNullableNumber(raw, GOAL_TARGET_AMOUNT_KEYS),
    resumedFromInvestmentOrderId:
      typeof raw.resumedFromInvestmentOrderId === 'string'
        ? raw.resumedFromInvestmentOrderId
        : null,
  };
}

function pickFirstDefinedString(...values: unknown[]): string | undefined {
  for (const v of values) {
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return undefined;
}

function numField(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** Normalizes `investmentLimits` from `GET /wealth/funds` list items. */
export function normalizeInvestmentLimits(raw: unknown): InvestmentLimits {
  const r = asRecord(raw);
  const out: InvestmentLimits = {};

  const lumpsumRaw = r.lumpsum;
  if (lumpsumRaw && typeof lumpsumRaw === 'object') {
    const L = asRecord(lumpsumRaw);
    const minAmount = numField(L.minAmount);
    const maxAmount = numField(L.maxAmount);
    if (minAmount || maxAmount) {
      const amountOptions = Array.isArray(L.amountOptions)
        ? (L.amountOptions as unknown[])
            .map((amount) => numField(amount, NaN))
            .filter((amount) => Number.isFinite(amount))
        : [];
      out.lumpsum = {
        minAmount,
        maxAmount,
        amountOptions,
        recommendedAmount: numField(L.recommendedAmount),
      };
      const addRaw = L.additionalInvestment;
      if (addRaw && typeof addRaw === 'object') {
        const A = asRecord(addRaw);
        const aMin = numField(A.minAmount);
        const aMax = numField(A.maxAmount);
        if (aMin || aMax) {
          out.lumpsum.additionalInvestment = {
            minAmount: aMin,
            maxAmount: aMax,
          };
        }
      }
    }
  }

  const sipRaw = r.sip;
  if (sipRaw && typeof sipRaw === 'object') {
    const S = asRecord(sipRaw);
    const sip: NonNullable<InvestmentLimits['sip']> = {};
    for (const key of ['daily', 'monthly'] as const) {
      const fr = S[key];
      if (fr && typeof fr === 'object') {
        const F = asRecord(fr);
        const allowedDates = Array.isArray(F.allowedDates)
          ? (F.allowedDates as unknown[])
              .map((d) => numField(d, NaN))
              .filter((n) => Number.isFinite(n))
          : undefined;
        const amountOptions = Array.isArray(F.amountOptions)
          ? (F.amountOptions as unknown[])
              .map((d) => numField(d, NaN))
              .filter((n) => Number.isFinite(n))
          : undefined;
        sip[key] = {
          minAmount: numField(F.minAmount),
          maxAmount: numField(F.maxAmount),
          amountOptions: amountOptions ?? [],
          recommendedAmount: numField(F.recommendedAmount),
        };
        if (allowedDates) {
          sip[key].allowedDates = allowedDates;
        }
      }
    }
    if (Object.keys(sip).length > 0) {
      out.sip = sip;
    }
  }

  const wRaw = r.withdrawal;
  if (wRaw && typeof wRaw === 'object') {
    const W = asRecord(wRaw);
    out.withdrawal = {
      minAmount: numField(W.minAmount),
      maxAmount: numField(W.maxAmount),
    };
  }

  return out;
}

/**
 * A fund's asset split, in either shape core-server actually sends.
 *
 * The DTO documents an array of `{type, percentage}`, but production sends the
 * column as a plain map — `{"fd": 25, "gold": 10, "equity": 65}`. Accepting only
 * the array meant every fund's allocation normalised to `null`, which is what
 * left the fund-details donut reading "Asset allocation unavailable" for a fund
 * that publishes one.
 */
function normalizeAllocation(raw: unknown): AllocationItem[] | null {
  const items: AllocationItem[] = [];

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const r = asRecord(entry);
      const type = pickString(r, ['type'], '').trim();
      const percentage = pickNumber(r, ['percentage'], NaN);
      if (!type || !Number.isFinite(percentage)) continue;
      items.push({ type, percentage });
    }
    return items.length > 0 ? items : null;
  }

  if (raw && typeof raw === 'object') {
    for (const [type, value] of Object.entries(asRecord(raw))) {
      const percentage = typeof value === 'number' ? value : Number(value);
      if (!type.trim() || !Number.isFinite(percentage)) continue;
      items.push({ type: type.trim(), percentage });
    }
    return items.length > 0 ? items : null;
  }

  return null;
}

export function normalizeFundDetailsResponse(
  raw: Record<string, unknown>,
): FundDetailsResponse {
  const fundIdFromApi = pickString(raw, ['fundId'], '');
  return {
    id: pickFirstDefinedString(raw.id),
    fundId: fundIdFromApi,
    schemeName: pickString(raw, ['schemeName'], ''),
    fundName: pickString(raw, ['fundName'], ''),
    alias: pickString(raw, ['alias'], ''),
    isin: pickString(raw, ['isin'], ''),
    planType: pickString(raw, ['planType'], ''),
    isActive: Boolean(raw.isActive),
    investmentLimits: normalizeInvestmentLimits(raw.investmentLimits),
    allocation: normalizeAllocation(raw.allocation),
  };
}

function normalizeWealthHolding(raw: unknown): WealthHolding {
  const r = asRecord(raw);
  return {
    isin: pickString(r, ['isin', 'schemeIsin', 'scheme_isin'], ''),
    schemeName: pickString(
      r,
      ['schemeName', 'scheme_name', 'fundName', 'fund_name'],
      '',
    ),
    investedAmount: pickNumber(r, ['investedAmount', 'invested_amount'], 0),
    currentMarketValue: pickNumber(
      r,
      ['currentMarketValue', 'current_market_value', 'marketValue'],
      0,
    ),
    asOn: pickString(r, ['asOn', 'as_on', 'date'], ''),
  };
}

export function normalizeWealthHoldingsResponse(
  raw: unknown,
): WealthHoldingsResponse {
  if (Array.isArray(raw)) {
    const holdings = raw.map(normalizeWealthHolding);
    return {
      holdings,
      totalInvestedAmount: holdings.reduce(
        (sum, h) => sum + h.investedAmount,
        0,
      ),
      totalCurrentMarketValue: holdings.reduce(
        (sum, h) => sum + h.currentMarketValue,
        0,
      ),
    };
  }

  const r = asRecord(raw);
  if (!Array.isArray(r.holdings)) {
    throw new Error('Invalid holdings response');
  }
  const holdingsRaw = r.holdings;
  const holdings = holdingsRaw.map(normalizeWealthHolding);

  return {
    holdings,
    totalInvestedAmount: pickNumber(
      r,
      ['totalInvestedAmount', 'total_invested_amount'],
      holdings.reduce((sum, h) => sum + h.investedAmount, 0),
    ),
    totalCurrentMarketValue: pickNumber(
      r,
      ['totalCurrentMarketValue', 'total_current_market_value'],
      holdings.reduce((sum, h) => sum + h.currentMarketValue, 0),
    ),
    // Ledger build: in-transit money, already inside both totals above.
    ...(pickNullableNumber(r, ['pendingInvestmentAmount']) !== null
      ? {
          pendingInvestmentAmount: pickNumber(
            r,
            ['pendingInvestmentAmount'],
            0,
          ),
        }
      : {}),
  };
}

function pickNullableStringFromKeys(
  raw: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const key of keys) {
    const v = raw[key];
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return null;
}

function pickNullableNumber(
  raw: Record<string, unknown>,
  keys: string[],
): number | null {
  for (const key of keys) {
    const v = raw[key];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '') {
      const n = Number(v);
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

export function normalizeWealthTransactionItem(
  raw: unknown,
): WealthTransactionItem {
  const r = asRecord(raw);
  return {
    id: pickIdFromKeys(r, [
      'id',
      '_id',
      'transactionId',
      'transaction_id',
      'providerTransactionId',
      'provider_transaction_id',
    ]),
    amount: pickNumber(r, ['amount', 'transactionAmount'], 0),
    type: pickString(r, ['type', 'transactionType', 'transaction_type'], ''),
    date: pickString(
      r,
      [
        'date',
        'transactionDate',
        'transaction_date',
        'createdAt',
        'created_at',
      ],
      '',
    ),
    status: pickString(r, ['status'], ''),
    // Chip copy and its colour are core-server's, not this app's. Absent on
    // payloads minted before the redesign, where the renderer falls back.
    statusLabel: pickNullableStringFromKeys(r, ['statusLabel', 'status_label']),
    tone: pickNullableStringFromKeys(r, ['tone']),
    description: pickNullableStringFromKeys(r, ['description']),
    fundName: pickNullableStringFromKeys(r, [
      'fundName',
      'fund_name',
      'scheme_name',
      'schemeName',
    ]),
    schemeName: pickNullableStringFromKeys(r, [
      'schemeName',
      'scheme_name',
      'fundName',
      'fund_name',
    ]),
    isin: pickNullableStringFromKeys(r, ['isin', 'schemeIsin', 'scheme_isin']),
    folioNumber: pickNullableStringFromKeys(r, ['folioNumber', 'folio_number']),
    nav: pickNullableNumber(r, ['nav', 'navPerUnit', 'nav_per_unit']),
    units: pickNullableNumber(r, ['units', 'unitCount', 'unit_count']),
    investmentOrderId: pickNullableStringFromKeys(r, [
      'investmentOrderId',
      'investment_order_id',
      'sipId',
      'sip_id',
      'orderId',
      'order_id',
    ]),
    redemptionOrderId: pickNullableStringFromKeys(r, [
      'redemptionOrderId',
      'redemption_order_id',
    ]),
    orderKind: pickNullableStringFromKeys(r, ['orderKind', 'order_kind']),
    failureCode: pickNullableStringFromKeys(r, ['failureCode', 'failure_code']),
    failureReason: pickNullableStringFromKeys(r, [
      'failureReason',
      'failure_reason',
    ]),
    expectedAllotmentAt: pickNullableStringFromKeys(r, [
      'expectedAllotmentAt',
      'expected_allotment_at',
    ]),
  };
}

/**
 * `GET /wealth/transactions/:transactionId`.
 *
 * Copy, tone and timeline arrive fully composed; this only widens the wire
 * types. Nothing is substituted when a field is missing — a null folio renders
 * as "not available", never as an invented one.
 */
export function normalizeWealthTransactionDetail(
  raw: unknown,
): WealthTransactionDetail {
  const r = asRecord(raw);
  const id = pickIdFromKeys(r, ['id', 'txnId', 'txn_id', 'transactionId']);
  if (!id) throw new Error('Invalid transaction detail response');

  return {
    id,
    investmentOrderId: pickNullableStringFromKeys(r, [
      'investmentOrderId',
      'investment_order_id',
    ]),
    redemptionOrderId: pickNullableStringFromKeys(r, [
      'redemptionOrderId',
      'redemption_order_id',
    ]),
    amount: pickNumber(r, ['amount'], 0),
    type: pickString(r, ['type'], ''),
    orderKind: pickString(r, ['orderKind', 'order_kind'], ''),
    frequencyLabel: pickNullableStringFromKeys(r, [
      'frequencyLabel',
      'frequency_label',
    ]),
    status: pickString(r, ['status'], ''),
    statusLabel: pickNullableStringFromKeys(r, ['statusLabel', 'status_label']),
    tone: pickNullableStringFromKeys(r, ['tone']),
    headline: pickNullableStringFromKeys(r, ['headline']),
    actionTitle: pickNullableStringFromKeys(r, ['actionTitle', 'action_title']),
    actionBody: pickNullableStringFromKeys(r, ['actionBody', 'action_body']),
    subText: pickNullableStringFromKeys(r, ['subText', 'sub_text']),
    moneyDebited: r.moneyDebited === true || r.money_debited === true,
    retryable: r.retryable === true,
    failureCode: pickNullableStringFromKeys(r, ['failureCode', 'failure_code']),
    failureReason: pickNullableStringFromKeys(r, [
      'failureReason',
      'failure_reason',
    ]),
    fundId: pickNullableStringFromKeys(r, ['fundId', 'fund_id']),
    fundName: pickNullableStringFromKeys(r, [
      'fundName',
      'fund_name',
      'schemeName',
      'scheme_name',
    ]),
    isin: pickNullableStringFromKeys(r, ['isin', 'scheme']),
    folioNumber: pickNullableStringFromKeys(r, ['folioNumber', 'folio_number']),
    amcs: Array.isArray(r.amcs)
      ? r.amcs.filter((amc): amc is string => typeof amc === 'string' && !!amc)
      : [],
    txnId: pickNullableStringFromKeys(r, ['txnId', 'txn_id']) ?? id,
    bankName: pickNullableStringFromKeys(r, ['bankName', 'bank_name']),
    accountLast4: pickNullableStringFromKeys(r, [
      'accountLast4',
      'account_last4',
    ]),
    paymentMethod: pickNullableStringFromKeys(r, [
      'paymentMethod',
      'payment_method',
    ]),
    allottedUnits: pickNullableNumber(r, ['allottedUnits', 'allotted_units']),
    purchasedPrice: pickNullableNumber(r, [
      'purchasedPrice',
      'purchased_price',
    ]),
    purchasedAmount: pickNullableNumber(r, [
      'purchasedAmount',
      'purchased_amount',
    ]),
    tradedOn: pickNullableStringFromKeys(r, ['tradedOn', 'traded_on']),
    expectedAllotmentAt: pickNullableStringFromKeys(r, [
      'expectedAllotmentAt',
      'expected_allotment_at',
    ]),
    timeline: normalizeTransactionTimeline(r.timeline),
    withdrawalId: pickNullableStringFromKeys(r, ['withdrawalId']),
    phase: pickNullableStringFromKeys(r, ['phase']),
    isLate: r.isLate === true,
    tradeDate: pickNullableStringFromKeys(r, ['tradeDate']),
    usuallyPaidOutBy: pickNullableStringFromKeys(r, ['usuallyPaidOutBy']),
    latestBy: pickNullableStringFromKeys(r, ['latestBy']),
    parts: Array.isArray(r.parts) ? r.parts.map(normalizeWithdrawalPart) : [],
  };
}

function normalizeWithdrawalPart(raw: unknown): WithdrawalDetailPart {
  const part = asRecord(raw);
  return {
    folioNumber: pickNullableStringFromKeys(part, ['folioNumber']),
    amount: pickNullableNumber(part, ['amount']),
    phase: pickString(part, ['phase'], ''),
    redeemedUnits: pickNullableNumber(part, ['redeemedUnits']),
    redeemedPrice: pickNullableNumber(part, ['redeemedPrice']),
    redeemedAmount: pickNullableNumber(part, ['redeemedAmount']),
    paidOutAt: pickNullableStringFromKeys(part, ['paidOutAt']),
    failureReason: pickNullableStringFromKeys(part, ['failureReason']),
  };
}

/**
 * Timeline steps, dropping only what cannot be drawn.
 *
 * A step with no label is not rendered as an empty row: it is left out, so a
 * partially-published timeline still reads as a coherent sequence.
 */
function normalizeTransactionTimeline(raw: unknown): TransactionTimelineStep[] {
  if (!Array.isArray(raw)) return [];

  return raw.reduce<TransactionTimelineStep[]>((steps, entry) => {
    const step = asRecord(entry);
    const label = pickString(step, ['label'], '');
    if (!label) return steps;

    steps.push({
      key: pickString(step, ['key'], ''),
      label,
      state: pickString(step, ['state'], ''),
      at: pickNullableStringFromKeys(step, ['at']),
      subtitle: pickNullableStringFromKeys(step, ['subtitle']),
      dateLabel: pickNullableStringFromKeys(step, ['dateLabel']),
      isCurrent:
        typeof step.isCurrent === 'boolean' ? step.isCurrent : undefined,
    });
    return steps;
  }, []);
}

export function normalizeWealthTransactionListResponse(
  raw: unknown,
): WealthTransactionListResponse {
  const r = asRecord(Array.isArray(raw) ? { data: raw } : raw);
  if (!Array.isArray(r.data)) {
    throw new Error('Invalid transaction list response');
  }
  const data = r.data.map(normalizeWealthTransactionItem);
  const meta = asRecord(r.meta);

  return {
    data,
    total: pickNumber(r, ['total', 'totalCount', 'total_count'], data.length),
    meta: {
      page: pickNumber(meta, ['page'], 1),
      pageSize: pickNumber(meta, ['pageSize'], data.length),
      totalPages: pickNumber(meta, ['totalPages'], 1),
      hasMore: meta.hasMore === true,
      months: Array.isArray(meta.months)
        ? meta.months.flatMap(normalizeWealthTransactionMonth)
        : undefined,
    },
  };
}

export function normalizeWealthOrderTransactionsResponse(
  rawResponse: unknown,
): WealthOrderTransactionsResponse {
  const responseRecord = asRecord(
    Array.isArray(rawResponse) ? { data: rawResponse } : rawResponse,
  );
  if (!Array.isArray(responseRecord.data)) {
    throw new Error('Invalid order transactions response');
  }

  const normalizedTransactions: WealthTransactionDetail[] = [];
  for (const rawTransaction of responseRecord.data) {
    try {
      normalizedTransactions.push(
        normalizeWealthTransactionDetail(rawTransaction),
      );
    } catch (error) {
      logWarn('Ignoring malformed investment-order transaction', error);
    }
  }

  return {
    data: normalizedTransactions,
    total: pickNumber(
      responseRecord,
      ['total', 'totalCount', 'total_count'],
      normalizedTransactions.length,
    ),
  };
}

const TRANSACTION_MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;

function normalizeWealthTransactionMonth(
  raw: unknown,
): WealthTransactionMonth[] {
  const r = asRecord(raw);
  const month = pickString(r, ['month'], '');
  const count = pickNumber(r, ['count'], -1);
  if (!TRANSACTION_MONTH_KEY.test(month) || count < 0) return [];
  return [{ month, count }];
}
