import { parseIsoDate } from '@/lib/utils/iso-date';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** `YYYY-MM-DD`, with or without a time part after it. */
const ISO_DATE_PREFIX = /^\d{4}-\d{2}-\d{2}(?:$|[T\s])/;

function readDate(value: string | Date | null | undefined): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (ISO_DATE_PREFIX.test(trimmed)) return parseIsoDate(trimmed.slice(0, 10));

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatWealthDate(
  value: string | Date | null | undefined,
): string | null {
  const date = readDate(value);
  if (!date) return null;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** `YYYY-MM-DD` with nothing after it — a day, carrying no moment within it. */
const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function readTimestamp(value: string | Date | null | undefined): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // A bare date is not a moment. Parsing one here would render it as midnight,
  // and a timeline that says "5:38 AM" is read as the time the bank actually
  // approved the mandate — so an absent time is reported as absent instead.
  if (ISO_DATE_ONLY.test(trimmed)) return null;

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * A backend timestamp as `19 Aug 2026 • 5:38 AM`, in the device's timezone.
 *
 * Null for anything that does not carry a time of day — the caller then falls
 * back to {@link formatWealthDate}, which states the day alone.
 */
export function formatWealthDateTime(
  value: string | Date | null | undefined,
): string | null {
  const date = readTimestamp(value);
  if (!date) return null;

  const hours24 = date.getHours();
  const hours = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const meridiem = hours24 < 12 ? 'AM' : 'PM';

  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()} • ${hours}:${minutes} ${meridiem}`;
}

/** How many working days after a debit the units for it are expected to land. */
export const UNIT_ALLOCATION_WORKING_DAYS = 3;

/** Advance by `days` working days (Mon–Fri), skipping weekends. */
export function addWorkingDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  let added = 0;
  while (added < days) {
    result.setDate(result.getDate() + 1);
    const weekday = result.getDay();
    if (weekday !== 0 && weekday !== 6) added += 1;
  }
  return result;
}

/**
 * When the units bought by a given instalment are expected to land:
 * that instalment's date plus {@link UNIT_ALLOCATION_WORKING_DAYS} working
 * days, counting Monday–Friday only.
 *
 * Takes the instalment date in any form the endpoint sends it — `YYYY-MM-DD`,
 * a full timestamp, or a `Date` — because it reads it through the same
 * {@link readDate} the debit date is formatted through. Sharing that parse is
 * the point: a date string the debit line could render but a stricter parser
 * here could not is exactly how the two lines ended up disagreeing, one naming
 * a day and the other falling back to "after your first payment is processed".
 *
 * A settlement estimate for a date the backend supplied — never a way to derive
 * the instalment date itself, which only core-server sets.
 */
export function resolveUnitAllocationDate(
  installmentDate: string | Date | null | undefined,
): Date | null {
  const date = readDate(installmentDate);
  if (!date) return null;
  return addWorkingDays(date, UNIT_ALLOCATION_WORKING_DAYS);
}

/** {@link resolveUnitAllocationDate}, ready to render. Null when unknown. */
export function formatUnitAllocationDate(
  installmentDate: string | Date | null | undefined,
): string | null {
  return formatWealthDate(resolveUnitAllocationDate(installmentDate));
}

/** The investment-order fields that carry a payment date. Both backend-owned. */
export interface NextPaymentDateSource {
  /** core-server's scheduled next instalment. The field, when it has one. */
  nextInstallmentDate?: string | null;
  /** The order's own first-debit date, echoed back by the same endpoint. */
  startDate?: string | null;
}

function nonEmpty(value: string | null | undefined): string | null {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed ? trimmed : null;
}

/**
 * This order's next payment date, exactly as core-server reported it.
 *
 * `nextInstallmentDate` is the field. `startDate` stands in only while the
 * order is still in setup and the backend has therefore not scheduled an
 * instalment yet — it is the same order's own debit date from the same
 * response, not a guess, and it is the only honest "first payment" a
 * pre-consent order has. Neither is derived from the device clock.
 */
export function resolveNextPaymentDate(
  order: NextPaymentDateSource | null | undefined,
): string | null {
  return nonEmpty(order?.nextInstallmentDate) ?? nonEmpty(order?.startDate);
}

/** {@link resolveNextPaymentDate}, ready to render. Null when unknown. */
export function formatNextPaymentDate(
  order: NextPaymentDateSource | null | undefined,
): string | null {
  return formatWealthDate(resolveNextPaymentDate(order));
}
