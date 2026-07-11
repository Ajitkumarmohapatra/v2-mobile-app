export const parseDate = (
  value: string | Date | null | undefined,
): Date | null => {
  if (!value) return null;
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return isNaN(parsed.getTime()) ? null : parsed;
};

export const formatDatePart = (value: string, maxLength: number): string => {
  return value.replace(/\D/g, '').slice(0, maxLength);
};

export const isValidDate = (
  day: string,
  month: string,
  year: string,
): boolean => {
  if (!day || !month || !year || year.length < 4) return false;

  const d = parseInt(day, 10);
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);

  if (m < 1 || m > 12) return false;
  if (d < 1 || d > 31) return false;

  // Check days in month
  const daysInMonth = new Date(y, m, 0).getDate();
  if (d > daysInMonth) return false;

  return true;
};

export const toISODate = (day: string, month: string, year: string): string => {
  const d = day.padStart(2, '0');
  const m = month.padStart(2, '0');
  return `${year}-${m}-${d}`;
};

/**
 * Formats a day number (1-31) to ordinal format (e.g., "1st", "2nd", "3rd", "4th")
 * @param day - The day number (1-31)
 * @returns Formatted string like "1st of the month", "2nd of the month", etc.
 */
export const formatDayOfMonth = (day: number): string => {
  if (day < 1 || day > 31) return '2nd';

  const suffix =
    day === 1 || day === 21 || day === 31
      ? 'st'
      : day === 2 || day === 22
        ? 'nd'
        : day === 3 || day === 23
          ? 'rd'
          : 'th';
  return `${day}${suffix}`;
};
