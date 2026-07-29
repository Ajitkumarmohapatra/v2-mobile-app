export function isAtLeastInvestmentAge(
  dateOfBirth: string,
  today = new Date(),
): boolean {
  const match = dateOfBirth.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const birthDate = new Date(year, month - 1, day);
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day ||
    birthDate.getTime() > today.getTime()
  ) {
    return false;
  }

  let age = today.getFullYear() - year;
  const monthDifference = today.getMonth() - birthDate.getMonth();
  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }
  return age >= 18;
}

export function getMinimumInvestmentAgeError(
  dateOfBirth: string,
  today = new Date(),
): string | undefined {
  return isAtLeastInvestmentAge(dateOfBirth, today)
    ? undefined
    : 'You must be 18 or older to invest';
}
