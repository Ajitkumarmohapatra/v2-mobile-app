import {
  TransactionDisplayStatus,
  TransactionDisplayType,
  TransactionOrderKind,
  TransactionTimelineState,
  TransactionTone,
  type WealthTransactionItem,
} from '@/api/types/wealth';

/**
 * How a transaction is *painted*, and nothing more.
 *
 * core-server decides what a transaction is: its status, its label, its tone,
 * its timeline states and every line of copy. This module only turns those
 * published values into design tokens. It deliberately contains no mapping from
 * a provider state to a status — that classification lives in
 * `transaction-display-status.enum.ts` on the backend, and duplicating it here
 * is how the two would drift and show a user two different answers.
 *
 * The one exception is the presentation fallback below: `tone` and
 * `statusLabel` only exist on core-server builds that carry the transaction
 * detail work, and until that is deployed every row arrives with both null.
 * See {@link transactionTone}.
 *
 * Every lookup is total: an unknown tone or state falls back to a neutral
 * treatment, so a status shipped by the backend before this app knows its name
 * still renders as a legible row instead of an unstyled or blank one.
 */

/* -------------------------------------------------------------------------- */
/* Tone                                                                        */
/* -------------------------------------------------------------------------- */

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

/**
 * Tone per status, mirroring `TRANSACTION_TONE` on core-server.
 *
 * A copy of a backend table, which is normally the wrong thing to keep — it is
 * here only so a build talking to a core-server that predates the `tone` field
 * still colours its chips. Whenever the backend sends a tone, that one wins,
 * so the two can never disagree on a live payload. Keep in sync, or delete once
 * every environment publishes `tone`.
 */
const STATUS_FALLBACK_TONE: Record<TransactionDisplayStatus, TransactionTone> =
  {
    [TransactionDisplayStatus.SUCCESSFUL]: TransactionTone.SUCCESS,
    [TransactionDisplayStatus.INVESTED]: TransactionTone.SUCCESS,
    [TransactionDisplayStatus.PAYMENT_RECEIVED]: TransactionTone.INFO,
    [TransactionDisplayStatus.SUBMITTED]: TransactionTone.INFO,
    [TransactionDisplayStatus.PROCESSING]: TransactionTone.INFO,
    [TransactionDisplayStatus.FAILED]: TransactionTone.ERROR,
    [TransactionDisplayStatus.CANCELLED]: TransactionTone.INFO,
    [TransactionDisplayStatus.REVERSED]: TransactionTone.ERROR,
  };

/** Status copy per status, mirroring `TRANSACTION_STATUS_LABEL` on core-server. */
const STATUS_FALLBACK_LABEL: Record<TransactionDisplayStatus, string> = {
  [TransactionDisplayStatus.SUCCESSFUL]: 'Completed',
  [TransactionDisplayStatus.INVESTED]: 'Invested',
  [TransactionDisplayStatus.PAYMENT_RECEIVED]: 'Confirmed',
  [TransactionDisplayStatus.SUBMITTED]: 'Processing',
  [TransactionDisplayStatus.PROCESSING]: 'Processing',
  [TransactionDisplayStatus.FAILED]: 'Failed',
  [TransactionDisplayStatus.CANCELLED]: 'Cancelled',
  [TransactionDisplayStatus.REVERSED]: 'Reversed',
};

function asStatus(
  status: string | null | undefined,
): TransactionDisplayStatus | null {
  const value = status?.trim().toLowerCase();
  return value && value in STATUS_FALLBACK_TONE
    ? (value as TransactionDisplayStatus)
    : null;
}

/**
 * The tone to paint a transaction with.
 *
 * The backend's own `tone` when it published one; otherwise the status's tone
 * from the mirrored table. Null only for a status this build has never heard of
 * — which is what keeps an unknown status neutral rather than mis-coloured.
 */
export function transactionTone(
  tone: string | null | undefined,
  status: string | null | undefined,
): TransactionTone | null {
  const published = asTone(tone);
  if (published) return published;
  const resolved = asStatus(status);
  return resolved ? STATUS_FALLBACK_TONE[resolved] : null;
}

/**
 * The words on the status chip.
 *
 * The backend's `statusLabel` when present. Without it the raw status would be
 * printed as-is, which is how a chip came to read `payment_received`; the
 * mirrored table names it, and a status with no known name is title-cased so it
 * at least reads as English.
 */
export function transactionStatusLabel(
  statusLabel: string | null | undefined,
  status: string | null | undefined,
): string {
  const published = statusLabel?.trim();
  if (published) return published;
  const resolved = asStatus(status);
  return resolved ? STATUS_FALLBACK_LABEL[resolved] : titleCase(status ?? '');
}

/* -------------------------------------------------------------------------- */
/* Type                                                                        */
/* -------------------------------------------------------------------------- */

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

/**
 * The cadence chip on the detail screen's fund card, e.g. `DAILY • SIP`.
 *
 * Built from the two fields core-server publishes, so a lumpsum reads
 * `LUMPSUM` and a redemption reads `REDEMPTION` without a frequency invented
 * for either.
 */
export function orderKindChipLabel(
  frequencyLabel: string | null | undefined,
  orderKind: string | null | undefined,
): string | null {
  const parts = [frequencyLabel?.trim(), orderKindLabel(orderKind)].filter(
    (part): part is string => !!part,
  );
  return parts.length ? parts.join(' • ').toUpperCase() : null;
}

/* -------------------------------------------------------------------------- */
/* Timeline                                                                    */
/* -------------------------------------------------------------------------- */

export type TimelineMarkerKind = 'done' | 'failed' | 'pending';

/**
 * How one timeline step draws its marker and the connector below it.
 *
 * `skipped` and any unknown state both draw as `pending`: a step that never
 * happened is an empty ring, never a tick and never a cross.
 */
export function timelineMarkerKind(
  state: string | null | undefined,
): TimelineMarkerKind {
  const value = state?.trim().toLowerCase();
  if (value === TransactionTimelineState.DONE) return 'done';
  if (value === TransactionTimelineState.FAILED) return 'failed';
  return 'pending';
}

/* -------------------------------------------------------------------------- */
/* Formatting                                                                  */
/* -------------------------------------------------------------------------- */

const DATE_FORMAT = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const TIME_FORMAT = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** The list row's compact date, e.g. `12 JUN 2026`. */
export function formatTransactionDate(
  value: string | null | undefined,
): string {
  const date = parseDate(value);
  if (!date) return '';
  return DATE_FORMAT.format(date).toUpperCase();
}

/**
 * A timeline timestamp, e.g. `18 Aug 2026 • 7:31 PM`.
 *
 * A date-only value (the provider sends `traded_on` as `YYYY-MM-DD`) prints
 * without a time rather than claiming the order settled at midnight.
 */
export function formatTimelineStamp(
  value: string | null | undefined,
): string | null {
  const date = parseDate(value);
  if (!date) return null;
  const day = DATE_FORMAT.format(date);
  if (!hasTimeComponent(value)) return day;
  // `en-IN` renders the day period lowercase (`7:31 pm`); the design sets it in
  // caps, and `dayPeriod: 'short'` is not honoured consistently across engines.
  return `${day} • ${TIME_FORMAT.format(date).toUpperCase()}`;
}

/** A detail row's date, e.g. `20 Aug 2026`. */
export function formatDetailDate(
  value: string | null | undefined,
): string | null {
  const date = parseDate(value);
  return date ? DATE_FORMAT.format(date) : null;
}

/**
 * Rupees with paise only when the amount has them.
 *
 * `toLocaleString` alone would print `₹1,500` and `₹1,500.5` from the same
 * screen; a money figure is either whole or two-decimal, never one.
 */
export function formatTransactionAmount(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  const fractionDigits = Number.isInteger(amount) ? 0 : 2;
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}`;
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

/**
 * The bank line, e.g. `HDFC Bank • xxxx1234`.
 *
 * Either half may be absent — a bank with no stored account still names the
 * bank, and a last-four with no bank name still identifies the account.
 */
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

/* -------------------------------------------------------------------------- */
/* List row identity                                                           */
/* -------------------------------------------------------------------------- */

/**
 * The title a list row shows.
 *
 * `GET /wealth/transactions` names the fund for purchases and redemptions
 * alike, resolved from the scheme's ISIN. It comes back null when that ISIN is
 * not in the funds table — a scheme bought before it was catalogued, or one
 * since removed — and the row then names the order it belongs to instead. An id
 * is not a fund name, but it is the one thing that still tells two rows apart
 * and gives support something to look the transaction up by.
 *
 * The type word is the last resort, for a row carrying no identity at all.
 */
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

/* -------------------------------------------------------------------------- */
/* Internals                                                                   */
/* -------------------------------------------------------------------------- */

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp) : null;
}

/** True when the wire value carries a clock time, not just a calendar day. */
function hasTimeComponent(value: string | null | undefined): boolean {
  return !!value && /\d{2}:\d{2}/.test(value);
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
