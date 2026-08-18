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
