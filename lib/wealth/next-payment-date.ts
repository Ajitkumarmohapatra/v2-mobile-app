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

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const IST_CALENDAR_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const IST_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

export function resolveWealthCalendarDate(
  dateInput: string | Date | null | undefined,
): string | null {
  if (typeof dateInput === 'string' && ISO_DATE_ONLY.test(dateInput.trim())) {
    return dateInput.trim();
  }

  const timestamp = readTimestamp(dateInput);
  return timestamp ? IST_CALENDAR_DATE_FORMATTER.format(timestamp) : null;
}

export function formatWealthInstantDate(
  dateInput: string | Date | null | undefined,
): string | null {
  const calendarDate = resolveWealthCalendarDate(dateInput);
  return formatWealthDate(calendarDate ?? dateInput);
}

export function formatWealthInstantDateTime(
  dateInput: string | Date | null | undefined,
): string | null {
  const timestamp = readTimestamp(dateInput);
  if (!timestamp) return null;

  const dateTimeParts = Object.fromEntries(
    IST_DATE_TIME_FORMATTER.formatToParts(timestamp).map(({ type, value }) => [
      type,
      value,
    ]),
  );
  const { day, month, year, hour, minute, dayPeriod } = dateTimeParts;
  if (!day || !month || !year || !hour || !minute || !dayPeriod) return null;

  return `${day} ${month} ${year} • ${hour}:${minute} ${dayPeriod.toUpperCase()}`;
}

function readTimestamp(value: string | Date | null | undefined): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (ISO_DATE_ONLY.test(trimmed)) return null;

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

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

export interface NextPaymentDateSource {
  nextInstallmentDate?: string | null;
  startDate?: string | null;
}

function nonEmpty(value: string | null | undefined): string | null {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed ? trimmed : null;
}

export function resolveNextPaymentDate(
  order: NextPaymentDateSource | null | undefined,
): string | null {
  return nonEmpty(order?.nextInstallmentDate) ?? nonEmpty(order?.startDate);
}

export function formatNextPaymentDate(
  order: NextPaymentDateSource | null | undefined,
): string | null {
  return formatWealthDate(resolveNextPaymentDate(order));
}
