import type { WithdrawalPhase } from './redemption.types';
import type { PaginatedResponse } from './shared.types';

/**
 * The wealth transaction contract, mirroring
 * `core-server/src/wealth/enums/transaction-display-status.enum.ts`.
 *
 * Every label, tone, headline and timeline step on these screens is authored by
 * core-server. Nothing here re-derives a status: the frontend renders what the
 * backend published, and an unrecognised value degrades to a neutral treatment
 * rather than being reclassified into one this app happens to know.
 */

export enum TransactionDisplayStatus {
  SUCCESSFUL = 'successful',
  SCHEDULED = 'scheduled',
  PAYMENT_RECEIVED = 'payment_received',
  INVESTED = 'invested',
  SUBMITTED = 'submitted',
  PROCESSING = 'processing',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  REVERSED = 'reversed',
}

export enum TransactionDisplayType {
  INVESTMENT = 'investment',
  WITHDRAWAL = 'withdrawal',
}

/**
 * The semantic colour a status carries, chosen by core-server.
 *
 * This is the only input to the colour of a chip, a badge or a headline — a
 * status the app has never seen still arrives with a tone it can paint.
 */
export enum TransactionTone {
  SUCCESS = 'success',
  WARNING = 'warning',
  ERROR = 'error',
  INFO = 'info',
}

export enum TransactionOrderKind {
  SIP = 'sip',
  LUMPSUM = 'lumpsum',
  WITHDRAWAL = 'withdrawal',
}

export enum TransactionTimelineKey {
  PAYMENT_RECEIVED = 'payment_received',
  UNITS_ALLOTTING = 'units_allotting',
  UNITS_ALLOTTED = 'units_allotted',
  WITHDRAWAL_PLACED = 'withdrawal_placed',
  PROCESSING = 'processing',
  AMOUNT_CREDITED = 'amount_credited',
  REQUESTED = 'requested',
  WITH_FUND_HOUSE = 'with_fund_house',
  PROCESSING_TO_BANK = 'processing_to_bank',
  CREDITED = 'credited',
  LATEST_EXPECTED = 'latest_expected',
}

export enum TransactionTimelineState {
  DONE = 'done',
  FAILED = 'failed',
  PENDING = 'pending',
  SKIPPED = 'skipped',
}

/** One step of the order-status timeline, already labelled by core-server. */
export interface TransactionTimelineStep {
  key: TransactionTimelineKey | string;
  /** Rendered verbatim — never rebuilt from `key`. */
  label: string;
  state: TransactionTimelineState | string;
  /** ISO timestamp, or null while the step has not happened. */
  at: string | null;
  subtitle: string | null;
  /** Expected-date copy for withdrawals; `at` stays the actual event time. */
  dateLabel?: string | null;
  isCurrent?: boolean;
}

export interface WithdrawalDetailPart {
  folioNumber: string | null;
  amount: number | null;
  phase: WithdrawalPhase | string;
  redeemedUnits: number | null;
  redeemedPrice: number | null;
  redeemedAmount: number | null;
  paidOutAt: string | null;
  failureReason: string | null;
}

/**
 * A row of `GET /wealth/transactions`.
 *
 * `fundName` and `isin` name the scheme for purchases and redemptions alike;
 * `fundName` is null when the ISIN is not in the funds table. The remaining
 * optional fields are absent on core-server builds that predate the transaction
 * detail work — see `resolveTransactionTitle` and `transactionTone` for what
 * stands in for each.
 */
export interface WealthTransactionItem {
  id: string;
  amount: number;
  type: TransactionDisplayType | string;
  date: string;
  status: TransactionDisplayStatus | string;
  /** Backend-authored chip copy, e.g. `Processing`. Null on legacy payloads. */
  statusLabel: string | null;
  /** Backend-authored semantic colour. Null on legacy payloads. */
  tone: TransactionTone | string | null;
  description?: string | null;
  fundName?: string | null;
  schemeName?: string | null;
  isin?: string | null;
  folioNumber?: string | null;
  nav?: number | null;
  units?: number | null;
  investmentOrderId?: string | null;
  redemptionOrderId?: string | null;
  orderKind?: TransactionOrderKind | string | null;
  failureCode?: string | null;
  failureReason?: string | null;
  expectedAllotmentAt?: string | null;
}

export interface WealthTransactionMonth {
  month: string;
  count: number;
}

export interface WealthTransactionListMeta {
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
  months?: WealthTransactionMonth[];
}

export interface WealthTransactionListParams {
  page: number;
  pageSize: number;
  month?: string;
}

export interface WealthTransactionListResponse extends PaginatedResponse<WealthTransactionItem> {
  meta: WealthTransactionListMeta;
}

export interface WealthOrderTransactionsResponse {
  data: WealthTransactionDetail[];
  total: number;
}

/**
 * `GET /wealth/transactions/:transactionId`.
 *
 * Copy fields (`headline`, `statusLabel`, `actionTitle`, `actionBody`,
 * `subText`, `failureReason`) are authored by core-server against the provider's
 * own failure codes. The detail screen prints them; it does not compose them.
 */
export interface WealthTransactionDetail {
  id: string;
  investmentOrderId: string | null;
  redemptionOrderId: string | null;
  amount: number;
  type: TransactionDisplayType | string;
  orderKind: TransactionOrderKind | string;
  /** `Daily` / `Monthly`, or null for a lumpsum or a withdrawal. */
  frequencyLabel: string | null;
  status: TransactionDisplayStatus | string;
  statusLabel: string | null;
  tone: TransactionTone | string | null;
  /** One-line verdict, e.g. `Expected by 21 Aug 2026` or `Failed : …`. */
  headline: string | null;
  actionTitle: string | null;
  actionBody: string | null;
  subText: string | null;
  /** True when money has left the bank account for this status. */
  moneyDebited: boolean;
  retryable: boolean;
  failureCode: string | null;
  failureReason: string | null;
  fundId: string | null;
  fundName: string | null;
  isin: string | null;
  folioNumber: string | null;
  /** Asset classes / fund-house tags, as published. Rendered joined. */
  amcs: string[];
  txnId: string | null;
  bankName: string | null;
  accountLast4: string | null;
  paymentMethod: string | null;
  /** Units the AMC allotted (or redeemed). Null until allotment. */
  allottedUnits: number | null;
  /** NAV the units were bought/sold at. Null until allotment. */
  purchasedPrice: number | null;
  purchasedAmount: number | null;
  /** NAV date — the day the AMC traded the order. */
  tradedOn: string | null;
  expectedAllotmentAt: string | null;
  timeline: TransactionTimelineStep[];
  withdrawalId?: string | null;
  phase?: WithdrawalPhase | string | null;
  isLate?: boolean;
  tradeDate?: string | null;
  usuallyPaidOutBy?: string | null;
  latestBy?: string | null;
  parts?: WithdrawalDetailPart[];
}
