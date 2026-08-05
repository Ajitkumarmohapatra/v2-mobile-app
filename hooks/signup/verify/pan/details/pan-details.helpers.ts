import type { UpdateUserDto, User } from '@/api/types/user.types';
import { errorCopy } from '@/lib/errors';
import { normalizeIsoDate } from '@/lib/utils';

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

/**
 * True when the profile on file already carries exactly this identity.
 *
 * Submitting persists name/DOB/PAN before it verifies, so a second attempt
 * re-sends values the server already holds. That write is one more request
 * against a rate-limited route for no change, and after a 429 it is the call
 * standing between the user and the retry they actually want.
 */
export function isIdentityAlreadySaved(
  profile: User | null | undefined,
  payload: UpdateUserDto,
): boolean {
  if (!profile) return false;

  const same = (left?: string | null, right?: string | null): boolean =>
    (left ?? '').trim().toUpperCase() === (right ?? '').trim().toUpperCase();

  return (
    same(profile.firstName, payload.firstName) &&
    same(profile.middleName, payload.middleName) &&
    same(profile.lastName, payload.lastName) &&
    same(normalizeIsoDate(profile.dateOfBirth), payload.dateOfBirth) &&
    same(profile.panNumber, payload.panNumber)
  );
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
 * Backend currently returns plain error strings for identity mismatches, so
 * matching is limited to classification. User-facing copy stays app-owned.
 */
export function getPanVerificationError(error: unknown): PanVerificationError {
  const backendMessage =
    error instanceof Error && error.message.trim() ? error.message.trim() : '';
  const normalized = backendMessage.toLowerCase();

  // `NotFoundException('User not found')` also contains "not found" — it is a
  // session/account problem, not a bad PAN, so it must not open the
  // PAN-not-found popup. Checked before the generic "not found" branch below.
  if (normalized.includes('user not found')) {
    return {
      kind: 'generic',
      message: 'Your session has expired. Please sign in again.',
    };
  }

  if (
    normalized.includes('another user') ||
    normalized.includes('already linked') ||
    normalized.includes('already in use')
  ) {
    return {
      kind: 'duplicate',
      message: 'This PAN is already linked to another BlinkMoney account.',
    };
  }
  if (normalized.includes('date of birth')) {
    return {
      kind: 'dob',
      message:
        "Date of birth doesn't match the PAN record. Check it and try again.",
    };
  }
  if (normalized.includes('name is required')) {
    return { kind: 'name', message: 'Enter your full name as shown on PAN.' };
  }
  if (
    normalized.includes('does not match the identity') ||
    normalized.includes('details do not match')
  ) {
    return {
      kind: 'identity',
      message:
        "Your name doesn't match the PAN record. Enter it exactly as shown on PAN.",
    };
  }
  if (
    normalized.includes('not found') ||
    normalized.includes('could not be found') ||
    normalized.includes('invalid pan')
  ) {
    return {
      kind: 'pan_not_found',
      message: 'PAN not found. Check the number and try again.',
    };
  }
  return {
    kind: 'generic',
    message: errorCopy(error, {
      api: 'users/pan/verify',
      fallback: "We couldn't verify your PAN right now. Please try again.",
    }),
  };
}
