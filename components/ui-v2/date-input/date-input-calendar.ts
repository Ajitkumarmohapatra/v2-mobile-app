const DEFAULT_DOB_YEARS = 120;

interface DateInputParts {
  day: string;
  month: string;
  year: string;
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
