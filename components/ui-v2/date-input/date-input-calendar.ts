const DEFAULT_DOB_YEARS = 120;

export interface DateInputParts {
  day: string;
  month: string;
  year: string;
}

export type DateInputPart = keyof DateInputParts;

function isLeapYear(year: number) {
  return year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
}

function getDaysInMonth(month: number, year: number | null) {
  if (month === 2) {
    if (year == null) return 29;
    return isLeapYear(year) ? 29 : 28;
  }
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

export function resolveNextDateParts(
  currentParts: DateInputParts,
  key: DateInputPart,
  nextValue: string,
) {
  const maxLength = key === 'year' ? 4 : 2;
  const sanitized = nextValue.replace(/\D/g, '').slice(0, maxLength);
  const nextParts = { ...currentParts, [key]: sanitized };

  if (nextParts.day.length === 2) {
    const day = Number(nextParts.day);
    if (day < 1 || day > 31) return currentParts;
  }

  if (nextParts.month.length === 2) {
    const month = Number(nextParts.month);
    if (month < 1 || month > 12) return currentParts;
  }

  if (nextParts.day.length === 2 && nextParts.month.length === 2) {
    const day = Number(nextParts.day);
    const month = Number(nextParts.month);
    const year = nextParts.year.length === 4 ? Number(nextParts.year) : null;
    if (day > getDaysInMonth(month, year)) return currentParts;
  }

  return nextParts;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function laterDate(first: Date, second: Date) {
  return first.getTime() >= second.getTime() ? first : second;
}

function earlierDate(first: Date, second: Date) {
  return first.getTime() <= second.getTime() ? first : second;
}

export function resolveDateInputRange(
  minDate: Date | null,
  maxDate: Date | null,
  today = new Date(),
) {
  const normalizedToday = startOfDay(today);
  const defaultMinDate = new Date(
    normalizedToday.getFullYear() - DEFAULT_DOB_YEARS,
    0,
    1,
  );
  const effectiveMaxDate = maxDate
    ? earlierDate(startOfDay(maxDate), normalizedToday)
    : normalizedToday;
  const requestedMinDate = minDate
    ? laterDate(startOfDay(minDate), defaultMinDate)
    : defaultMinDate;

  return {
    minDate: earlierDate(requestedMinDate, effectiveMaxDate),
    maxDate: effectiveMaxDate,
  };
}

export function getSelectableYears(minDate: Date, maxDate: Date) {
  const years: number[] = [];
  for (
    let year = maxDate.getFullYear();
    year >= minDate.getFullYear();
    year -= 1
  ) {
    years.push(year);
  }
  return years;
}

export function changeCalendarYear(
  visibleMonth: Date,
  year: number,
  minDate: Date,
  maxDate: Date,
) {
  const requestedMonth = new Date(year, visibleMonth.getMonth(), 1);
  const minimumMonth = startOfMonth(minDate);
  const maximumMonth = startOfMonth(maxDate);

  if (requestedMonth < minimumMonth) return minimumMonth;
  if (requestedMonth > maximumMonth) return maximumMonth;
  return requestedMonth;
}

export function resolveDatePartsInput(
  parts: DateInputParts,
  minDate: Date,
  maxDate: Date,
) {
  const formattedValue = `${parts.day}-${parts.month}-${parts.year}`;
  if (
    parts.day.length !== 2 ||
    parts.month.length !== 2 ||
    parts.year.length !== 4
  ) {
    return { date: null, formattedValue, status: 'incomplete' as const };
  }

  const day = Number(parts.day);
  const month = Number(parts.month);
  const year = Number(parts.year);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return { date: null, formattedValue, status: 'invalid' as const };
  }

  const normalizedDate = startOfDay(date);
  if (
    normalizedDate < startOfDay(minDate) ||
    normalizedDate > startOfDay(maxDate)
  ) {
    return { date: null, formattedValue, status: 'out-of-range' as const };
  }

  return { date: normalizedDate, formattedValue, status: 'valid' as const };
}
