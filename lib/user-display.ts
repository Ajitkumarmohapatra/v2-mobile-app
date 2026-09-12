import type { User } from '@/api/types/user.types';
import { format, isValid, parseISO } from 'date-fns';

const EMPTY_VALUE = '—';

function trimmed(value: string | null | undefined): string {
  return value?.trim() ?? '';
}

export function fullNameFromUser(
  user: Partial<User> | null | undefined,
): string {
  const name = [user?.firstName, user?.middleName, user?.lastName]
    .map(trimmed)
    .filter(Boolean)
    .join(' ');
  return name || EMPTY_VALUE;
}

/**
 * "Lokesh" → "LO", "Lokesh Kumar" → "LK", "Lokesh Kumar Reddy" → "LR".
 * Empty when no name is known, so callers can fall back to something else.
 */
export function userDisplayInitials(
  user: Partial<User> | null | undefined,
): string {
  const names = [user?.firstName, user?.middleName, user?.lastName]
    .map(trimmed)
    .filter(Boolean);
  if (names.length === 0) return '';
  if (names.length === 1) return names[0].slice(0, 2).toUpperCase();
  return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
}

export function formatIndiaMobile(value: string | null | undefined): string {
  const original = trimmed(value);
  if (!original) return EMPTY_VALUE;
  const digits = original.replace(/\D/g, '');
  const local =
    digits.length === 12 && digits.startsWith('91')
      ? digits.slice(2)
      : digits.length === 10
        ? digits
        : null;
  return local ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : original;
}

export function formatDateOfBirth(value: string | null | undefined): string {
  const source = trimmed(value);
  if (!source) return EMPTY_VALUE;
  const date = parseISO(source);
  return isValid(date) ? format(date, 'dd-MM-yyyy') : EMPTY_VALUE;
}
