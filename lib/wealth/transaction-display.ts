import {
  TransactionDisplayStatus,
  TransactionDisplayType,
  TransactionOrderKind,
  TransactionTone,
  type WealthTransactionItem,
} from '@/api/types/wealth';
import { statusToken } from '@/lib/wealth/transaction-identity';

export interface TransactionStatusFilterOption {
  value: string;
  label: string;
  statuses: string[];
}

/** Neutral treatment for a tone this build does not recognise. */
const NEUTRAL_TONE_TEXT = 'text-text-secondary';
const NEUTRAL_TONE_CHIP = 'border-border-subtle bg-bg-chip';

const TONE_TEXT_CLASS: Record<TransactionTone, string> = {
  [TransactionTone.SUCCESS]: 'text-semantic-success',
  [TransactionTone.WARNING]: 'text-semantic-warning',
  [TransactionTone.ERROR]: 'text-semantic-error',
  [TransactionTone.INFO]: 'text-semantic-info',
};

const TONE_CHIP_CLASS: Record<TransactionTone, string> = {
  [TransactionTone.SUCCESS]: 'border-semantic-success/20 bg-semantic-succ-bg',
  [TransactionTone.WARNING]: 'border-semantic-warning/20 bg-semantic-warn-bg',
  [TransactionTone.ERROR]: 'border-semantic-error/20 bg-semantic-error-bg',
  [TransactionTone.INFO]: 'border-semantic-info/20 bg-semantic-info-bg',
};

function asTone(tone: string | null | undefined): TransactionTone | null {
  const value = tone?.trim().toLowerCase();
  return value && value in TONE_TEXT_CLASS ? (value as TransactionTone) : null;
}

/** Text colour for a backend tone. Neutral when the tone is unknown. */
export function toneTextClass(tone: string | null | undefined): string {
  const resolved = asTone(tone);
  return resolved ? TONE_TEXT_CLASS[resolved] : NEUTRAL_TONE_TEXT;
}

/** Chip surface + border for a backend tone. */
export function toneChipClass(tone: string | null | undefined): string {
  const resolved = asTone(tone);
  return resolved ? TONE_CHIP_CLASS[resolved] : NEUTRAL_TONE_CHIP;
}

const ERROR_STATUS_TOKENS = new Set([
  'cancelled',
  'canceled',
  'failed',
  'failure',
  'rejected',
  'reversed',
]);

const SUCCESS_STATUS_TOKENS = new Set([
  'successful',
  'success',
  'completed',
  'complete',
  'invested',
]);

/** Paid for, or part-way — money in motion that the AMC has not finished. */
const IN_PROCESS_STATUS_TOKENS = new Set([
  'processing',
  'inprocess',
  'inprogress',
  'submitted',
  'initiated',
  'pending',
  'paymentreceived',
]);

/** Status copy per status, mirroring `TRANSACTION_STATUS_LABEL` on core-server. */
const STATUS_FALLBACK_LABEL: Record<TransactionDisplayStatus, string> = {
  [TransactionDisplayStatus.SUCCESSFUL]: 'Processed',
  [TransactionDisplayStatus.INVESTED]: 'Invested',
  [TransactionDisplayStatus.SCHEDULED]: 'Scheduled',
  [TransactionDisplayStatus.PAYMENT_RECEIVED]: 'Payment received',
  [TransactionDisplayStatus.SUBMITTED]: 'Processing',
  [TransactionDisplayStatus.PROCESSING]: 'Processing',
  [TransactionDisplayStatus.FAILED]: 'Failed',
  [TransactionDisplayStatus.CANCELLED]: 'Cancelled',
  [TransactionDisplayStatus.REVERSED]: 'Reversed',
};

export const TRANSACTION_STATUS_FILTER_OPTIONS = Object.values(
  TransactionDisplayStatus,
).reduce<TransactionStatusFilterOption[]>((options, status) => {
  const label = STATUS_FALLBACK_LABEL[status];
  const existing = options.find((option) => option.label === label);
  if (existing) existing.statuses.push(statusToken(status));
  else options.push({ value: status, label, statuses: [statusToken(status)] });
  return options;
}, []);

function asStatus(
  status: string | null | undefined,
): TransactionDisplayStatus | null {
  const value = status?.trim().toLowerCase();
  return value && value in STATUS_FALLBACK_LABEL
    ? (value as TransactionDisplayStatus)
    : null;
}

export function transactionTone(
  tone: string | null | undefined,
  status: string | null | undefined,
): TransactionTone | null {
  const token = statusToken(status);
  if (token === TransactionDisplayStatus.SCHEDULED) return null;
  if (ERROR_STATUS_TOKENS.has(token)) return TransactionTone.ERROR;
  if (SUCCESS_STATUS_TOKENS.has(token)) return TransactionTone.SUCCESS;
  if (IN_PROCESS_STATUS_TOKENS.has(token)) return TransactionTone.INFO;
  return asTone(tone);
}

export function transactionStatusLabel(
  statusLabel: string | null | undefined,
  status: string | null | undefined,
): string {
  const published = statusLabel?.trim();
  if (published) return published;
  const resolved = asStatus(status);
  return resolved ? STATUS_FALLBACK_LABEL[resolved] : titleCase(status ?? '');
}

export function isWithdrawal(type: string | null | undefined): boolean {
  return type?.trim().toLowerCase() === TransactionDisplayType.WITHDRAWAL;
}

/** Row subtitle word, e.g. `Invest` / `Withdrawal`. */
const TYPE_LABEL: Record<TransactionDisplayType, string> = {
  [TransactionDisplayType.INVESTMENT]: 'Invest',
  [TransactionDisplayType.WITHDRAWAL]: 'Withdrawal',
};

export function transactionTypeLabel(type: string | null | undefined): string {
  const value = type?.trim().toLowerCase();
  return value && value in TYPE_LABEL
    ? TYPE_LABEL[value as TransactionDisplayType]
    : titleCase(value ?? '');
}

/** Display name of an order kind. Unknown kinds print their own token. */
const ORDER_KIND_LABEL: Record<TransactionOrderKind, string> = {
  [TransactionOrderKind.SIP]: 'SIP',
  [TransactionOrderKind.LUMPSUM]: 'Lumpsum',
  [TransactionOrderKind.WITHDRAWAL]: 'Redemption',
};

export function orderKindLabel(kind: string | null | undefined): string {
  const value = kind?.trim().toLowerCase();
  return value && value in ORDER_KIND_LABEL
    ? ORDER_KIND_LABEL[value as TransactionOrderKind]
    : titleCase(value ?? '');
}

export function orderKindChipLabel(
  frequencyLabel: string | null | undefined,
  orderKind: string | null | undefined,
): string | null {
  const frequency = frequencyLabel?.trim() || null;
  const kind =
    orderKind?.trim().toLowerCase() === TransactionOrderKind.SIP && !frequency
      ? TransactionOrderKind.LUMPSUM
      : orderKind;
  const parts = [frequency, orderKindLabel(kind)].filter(
    (part): part is string => !!part,
  );
  return parts.length ? parts.join(' • ').toUpperCase() : null;
}

const TRANSACTION_TIME_ZONE = 'Asia/Kolkata';

const DATE_FORMAT = new Intl.DateTimeFormat('en-IN', {
  timeZone: TRANSACTION_TIME_ZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const TIME_FORMAT = new Intl.DateTimeFormat('en-IN', {
  timeZone: TRANSACTION_TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
});

const WITHDRAWAL_DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: TRANSACTION_TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

const WITHDRAWAL_DATE_PART_ORDER: Intl.DateTimeFormatPartTypes[] = [
  'weekday',
  'day',
  'month',
];

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const MONTH_FORMAT = new Intl.DateTimeFormat('en-IN', {
  timeZone: TRANSACTION_TIME_ZONE,
  month: 'long',
  year: 'numeric',
});

const MONTH_KEY_FORMAT = new Intl.DateTimeFormat('en-IN', {
  timeZone: TRANSACTION_TIME_ZONE,
  month: '2-digit',
  year: 'numeric',
});

const DAY_KEY_FORMAT = new Intl.DateTimeFormat('en-IN', {
  timeZone: TRANSACTION_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export function getTransactionDayKey(
  value: string | Date | null | undefined,
): string | null {
  const date = value instanceof Date ? value : parseDate(value);
  if (!date || Number.isNaN(date.getTime())) return null;
  const parts = DAY_KEY_FORMAT.formatToParts(date);
  const part = (type: string) =>
    parts.find((entry) => entry.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function transactionDayKeyDaysAgo(daysAgo: number, now = new Date()) {
  return getTransactionDayKey(new Date(now.getTime() - daysAgo * 86_400_000));
}

/** History groups use the same calendar month as the displayed transaction date. */
export function getTransactionMonth(
  value: string | null | undefined,
): { key: string; title: string } | null {
  const date = parseDate(value);
  if (!date) return null;
  const parts = MONTH_KEY_FORMAT.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  return { key: `${year}-${month}`, title: MONTH_FORMAT.format(date) };
}

/** The list row's compact date, e.g. `12 JUN 2026`. */
export function formatTransactionDate(
  value: string | null | undefined,
): string {
  const date = parseDate(value);
  if (!date) return '';
  return DATE_FORMAT.format(date).toUpperCase();
}

/** A detail row's date, e.g. `20 Aug 2026`. */
export function formatDetailDate(
  value: string | null | undefined,
): string | null {
  const date = parseDate(value);
  return date ? DATE_FORMAT.format(date) : null;
}

export function formatWithdrawalDate(
  value: string | null | undefined,
): string | null {
  const date = parseDate(value);
  if (!date) return null;
  const parts = WITHDRAWAL_DATE_FORMAT.formatToParts(date);
  return WITHDRAWAL_DATE_PART_ORDER.map(
    (type) => parts.find((part) => part.type === type)?.value,
  ).join(' ');
}

export function formatWithdrawalTimestamp(
  value: string | null | undefined,
): string | null {
  const date = parseDate(value);
  const day = formatWithdrawalDate(value);
  if (!date || !day) return null;
  const isDateOnly = ISO_DAY_PATTERN.test(value?.trim() ?? '');
  if (isDateOnly) return day;
  return `${day}, ${TIME_FORMAT.format(date).toLowerCase()}`;
}

export function formatTransactionAmount(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  const fractionDigits = Number.isInteger(amount) ? 0 : 2;
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}`;
}

export function sumTransactionMovement(
  transactions: WealthTransactionItem[],
): number {
  return transactions.reduce(
    (total, { amount }) =>
      total + (Number.isFinite(amount) ? Math.abs(amount) : 0),
    0,
  );
}

export function formatTransactionMonthSummary(
  transactionCount: number,
  totalMovement: number | null,
): string {
  const count = `${transactionCount} transactions`;
  if (totalMovement == null) return count;
  return `${count} | ${formatTransactionAmount(totalMovement)} movement`;
}

/** Units, at the four decimals an AMC allots them in. */
export function formatUnits(units: number | null | undefined): string | null {
  if (units == null || !Number.isFinite(units)) return null;
  return units.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });
}

/** A NAV, always to two decimals. */
export function formatNav(nav: number | null | undefined): string | null {
  if (nav == null || !Number.isFinite(nav)) return null;
  return `₹${nav.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPaidFrom(
  bankName: string | null | undefined,
  accountLast4: string | null | undefined,
): string | null {
  const last4 = accountLast4?.trim();
  const parts = [bankName?.trim(), last4 ? `xxxx${last4}` : null].filter(
    (part): part is string => !!part,
  );
  return parts.length ? parts.join(' • ') : null;
}

export function resolveTransactionTitle(
  transaction: WealthTransactionItem,
): string {
  return (
    transaction.fundName?.trim() ||
    transaction.schemeName?.trim() ||
    transaction.investmentOrderId?.trim() ||
    transaction.redemptionOrderId?.trim() ||
    transaction.id?.trim() ||
    transactionTypeLabel(transaction.type)
  );
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp) : null;
}

function titleCase(value: string): string {
  const words = value
    .trim()
    .replace(/[_-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return '';
  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}
