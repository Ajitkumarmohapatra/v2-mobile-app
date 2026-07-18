import type { UpdateUserDto } from '@/api/types/user.types';

export interface SplitName {
  firstName: string;
  middleName: string | null;
  lastName: string | null;
}

export type PanVerificationErrorKind =
  'duplicate' | 'dob' | 'name' | 'identity' | 'pan_not_found' | 'generic';

export interface PanVerificationError {
  kind: PanVerificationErrorKind;
  message: string;
}

export function splitFullName(value: string): SplitName {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? '',
    middleName: parts.length > 2 ? parts.slice(1, -1).join(' ') : null,
    lastName: parts.length > 1 ? parts[parts.length - 1] : null,
  };
}

export function buildPanProfilePayload(
  fullName: string,
  dateOfBirth: string,
  panNumber: string,
): UpdateUserDto {
  return {
    ...splitFullName(fullName),
    dateOfBirth,
    panNumber: panNumber.trim().toUpperCase(),
  };
}

export function formatProfileName(
  profile:
    | {
        firstName?: string | null;
        middleName?: string | null;
        lastName?: string | null;
      }
    | null
    | undefined,
): string {
  if (!profile) return '';
  return [profile.firstName, profile.middleName, profile.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
}

/**
 * Maps a PAN failure to a UI outcome.
 *
 * Backend throws plain `BadRequestException` strings with no error codes (see
 * `users.service.ts` verifyPan), so message matching is the only option here.
 * Replace with code checks if `pan/verify` ever returns structured errors —
 * see api/mocks/users-pan-linked-account.get.md.
 */
export function getPanVerificationError(error: unknown): PanVerificationError {
  const message =
    error instanceof Error && error.message.trim()
      ? error.message.trim()
      : "We couldn't verify your PAN right now. Please try again.";
  const normalized = message.toLowerCase();

  // `NotFoundException('User not found')` also contains "not found" — it is a
  // session/account problem, not a bad PAN, so it must not open the
  // PAN-not-found popup. Checked before the generic "not found" branch below.
  if (normalized.includes('user not found')) {
    return { kind: 'generic', message };
  }

  if (
    normalized.includes('another user') ||
    normalized.includes('already linked') ||
    normalized.includes('already in use')
  ) {
    return { kind: 'duplicate', message };
  }
  if (normalized.includes('date of birth')) return { kind: 'dob', message };
  if (normalized.includes('name is required')) return { kind: 'name', message };
  if (
    normalized.includes('does not match the identity') ||
    normalized.includes('details do not match')
  ) {
    return { kind: 'identity', message };
  }
  if (
    normalized.includes('not found') ||
    normalized.includes('could not be found') ||
    normalized.includes('invalid pan')
  ) {
    return { kind: 'pan_not_found', message };
  }
  return { kind: 'generic', message };
}
