/**
 * When a monthly SIP's first instalment can actually land.
 *
 * A mandate has to be registered with the bank before the first debit, so a
 * date chosen for today or tomorrow is not a date the provider can honour.
 * Every monthly start date the app sends is pushed out by this buffer, and to
 * the *next* month when the chosen day has already passed.
 */
export const FIRST_INSTALLMENT_BUFFER_DAYS = 3;

/** How far ahead we are willing to look for a valid instalment date. */
const MAX_MONTHS_AHEAD = 24;

/**
 * The first date on or after `today + buffer` that falls on `dayOfMonth`.
 *
 * Months without the requested day (a 31st in February) are skipped rather
 * than clamped: clamping silently moves the user's chosen debit day.
 */
export function getFirstInstallmentDate(
  dayOfMonth: number,
  now: Date = new Date(),
): Date {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const cutoff = new Date(today);
  cutoff.setDate(cutoff.getDate() + FIRST_INSTALLMENT_BUFFER_DAYS);

  for (let monthOffset = 0; monthOffset < MAX_MONTHS_AHEAD; monthOffset += 1) {
    const candidate = new Date(
      today.getFullYear(),
      today.getMonth() + monthOffset,
      dayOfMonth,
    );
    candidate.setHours(0, 0, 0, 0);
    // Date rolls over for a day the month does not have (31 Feb → 3 Mar).
    if (candidate.getDate() !== dayOfMonth) continue;
    if (candidate >= cutoff) return candidate;
  }

  return new Date(
    today.getFullYear(),
    today.getMonth() + MAX_MONTHS_AHEAD + 1,
    dayOfMonth,
  );
}

/** `YYYY-MM-DD` in local time — the format the upsert endpoint expects. */
export function formatStartDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Default SIP day: far enough out that the mandate has time to register. */
export function getDefaultSipDay(now: Date = new Date()): number {
  const target = new Date(now);
  target.setDate(target.getDate() + FIRST_INSTALLMENT_BUFFER_DAYS + 1);
  return target.getDate();
}

/** Sorted, de-duped, 1–31 only. Anything else the backend sent is dropped. */
export function normalizeAllowedDates(
  allowedDates: number[] | null | undefined,
): number[] {
  if (!Array.isArray(allowedDates)) return [];
  return Array.from(
    new Set(
      allowedDates.filter(
        (day) => Number.isInteger(day) && day >= 1 && day <= 31,
      ),
    ),
  ).sort((a, b) => a - b);
}

/**
 * The day to actually use: the chosen one when the fund allows it, otherwise
 * the first day it does allow. A fund with no restriction takes any day.
 */
export function resolveAllowedSipDay(
  day: number,
  allowedDates: number[] | null | undefined,
): number {
  const allowed = normalizeAllowedDates(allowedDates);
  if (!allowed.length) return day;
  return allowed.includes(day) ? day : allowed[0];
}
