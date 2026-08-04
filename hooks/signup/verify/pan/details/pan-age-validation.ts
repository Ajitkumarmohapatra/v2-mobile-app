const MINIMUM_INVESTMENT_AGE = 18;
const MAXIMUM_INVESTMENT_AGE = 80;

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function subtractYearsClamped(date: Date, years: number) {
  const targetYear = date.getFullYear() - years;
  const targetMonth = date.getMonth();
  const lastDayOfTargetMonth = new Date(
    targetYear,
    targetMonth + 1,
    0,
  ).getDate();

  return new Date(
    targetYear,
    targetMonth,
    Math.min(date.getDate(), lastDayOfTargetMonth),
  );
}

function parseDateOfBirth(dateOfBirth: string) {
  const match = dateOfBirth.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const birthDate = new Date(year, month - 1, day);
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return null;
  }

  return startOfDay(birthDate);
}

export function getPanDobRange(today = new Date()) {
  const normalizedToday = startOfDay(today);
  return {
    minDate: subtractYearsClamped(normalizedToday, MAXIMUM_INVESTMENT_AGE),
    maxDate: subtractYearsClamped(normalizedToday, MINIMUM_INVESTMENT_AGE),
  };
}

export function isWithinInvestmentAge(
  dateOfBirth: string,
  today = new Date(),
): boolean {
  const birthDate = parseDateOfBirth(dateOfBirth);
  if (!birthDate) return false;

  const { minDate, maxDate } = getPanDobRange(today);
  return birthDate >= minDate && birthDate <= maxDate;
}

export function getInvestmentAgeError(
  dateOfBirth: string,
  today = new Date(),
): string | undefined {
  const birthDate = parseDateOfBirth(dateOfBirth);
  if (!birthDate) return 'Enter a valid date of birth';

  const { minDate, maxDate } = getPanDobRange(today);
  if (birthDate > maxDate) return 'You must be at least 18 years old';
  if (birthDate < minDate) return 'You must be 80 years old or younger';
  return undefined;
}
