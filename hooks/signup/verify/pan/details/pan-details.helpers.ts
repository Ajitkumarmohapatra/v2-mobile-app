import { ApiError } from '@/api/errors';
import type { UpdateUserDto, User } from '@/api/types/user.types';
import { errorCopy, getErrorCode } from '@/lib/errors';
import { normalizeIsoDate } from '@/lib/utils';

export interface SplitName {
  firstName: string;
  middleName: string | null;
  lastName: string | null;
}

/** Which input the failure belongs to; null when no single field is at fault. */
export type PanErrorField = 'pan' | 'name' | 'dob';

export type PanVerificationErrorKind =
  | 'duplicate'
  | 'session'
  | 'already_verified'
  | 'pending'
  | 'pan_mismatch'
  | 'pan_invalid'
  | 'pan_not_found'
  | 'pan_missing'
  | 'pan_lookup_empty'
  | 'identity_incomplete'
  | 'pan_unverified'
  | 'pan_unconfirmed'
  | 'name_mismatch'
  | 'name_invalid'
  | 'name_not_found'
  | 'name_missing'
  | 'name_unverified'
  | 'dob_mismatch'
  | 'dob_invalid'
  | 'dob_not_found'
  | 'dob_missing'
  | 'dob_unverified'
  | 'generic';

export interface PanVerificationError {
  kind: PanVerificationErrorKind;
  /** Field to mark and shake, or null for a screen-level failure. */
  field: PanErrorField | null;
  /** Callout headline — names the thing that is wrong. */
  title: string;
  /** Callout body — says what to do about it. */
  message: string;
  /** Short line under the offending input. */
  fieldMessage?: string;
  /** Masked mobile owning a duplicate PAN, when the backend supplies it. */
  linkedPhone?: string | null;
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

type PanErrorReason =
  'mismatch' | 'invalid' | 'not_found' | 'missing' | 'pending';

type PanErrorCopy = Omit<PanVerificationError, 'kind' | 'linkedPhone'>;

/**
 * One entry per outcome core-server can produce, so every failure names the
 * thing that is actually wrong instead of falling into one shared line.
 */
const ERROR_COPY: Record<PanVerificationErrorKind, PanErrorCopy> = {
  /**
   * Marks the PAN even though the number itself is fine: the popup is dismissed
   * by "Change PAN", and the field it sends the user to has to still be the one
   * carrying the error once the popup is gone.
   */
  duplicate: {
    field: 'pan',
    title: 'This PAN is already in use',
    message:
      'This PAN is already linked to another BlinkMoney account. Log in with that number, or use a different PAN.',
    fieldMessage: 'Already linked to another BlinkMoney account',
  },
  session: {
    field: null,
    title: 'Your session has expired',
    message: 'Please sign in again to continue.',
  },
  already_verified: {
    field: null,
    title: 'This PAN is already verified',
    message: 'Your PAN is verified on this account. Continue to the next step.',
  },
  pending: {
    field: null,
    title: 'Verification is taking longer than usual',
    message:
      'The PAN records are slow to respond right now. Wait a moment and tap Verify PAN again.',
  },
  pan_mismatch: {
    field: 'pan',
    title: "This PAN doesn't match your details",
    message:
      'This PAN is registered to a different name or date of birth. Check the PAN number, or correct the name and date of birth below.',
    fieldMessage: "Doesn't match the name and date of birth entered",
  },
  pan_invalid: {
    field: 'pan',
    title: 'This PAN number is invalid',
    message:
      'A PAN is 10 characters — five letters, four digits, then one letter (eg. ABCDE1234F). Check it against your PAN card.',
    fieldMessage: 'Invalid PAN number. eg. ABCDE1234F',
  },
  pan_not_found: {
    field: 'pan',
    title: 'PAN not found',
    message:
      "This PAN number isn't in the NSDL records. Even one wrong character fails the lookup — check every character and try again.",
    fieldMessage: 'PAN not found in NSDL records',
  },
  pan_missing: {
    field: 'pan',
    title: 'Enter your PAN',
    message: 'We need your PAN number to run the KYC check.',
    fieldMessage: 'Enter your PAN',
  },
  /**
   * The users-service catch-all: pre-verification came back with nothing to
   * say. No single field is at fault, so no input is marked — pointing at the
   * PAN here would blame the user for our own failed lookup.
   * Backend: `We couldn't verify your PAN right now. Please try again.`
   */
  pan_unverified: {
    field: null,
    title: "We couldn't verify your PAN",
    message:
      'The PAN records did not confirm this PAN. Check the number against your PAN card and try again.',
  },
  /**
   * The backend's *per-field* PAN fallback — pre-verification named the PAN as
   * the field that failed, it just had no code for why.
   * Backend: `We couldn't verify your pan. Please check the details and try again.`
   */
  pan_unconfirmed: {
    field: 'pan',
    title: "We couldn't verify this PAN",
    message:
      'The PAN records did not confirm this PAN number. Check every character against your PAN card and try again.',
    fieldMessage: 'Check this against your PAN card',
  },
  /**
   * Decentro had no PAN registered against the name and mobile on file. Nothing
   * the user typed is wrong — they have not typed anything yet — so no input is
   * marked and the copy sends them to the form.
   * Backend: `No PAN returned for the user from Decentro`.
   */
  pan_lookup_empty: {
    field: null,
    title: "We couldn't find your PAN",
    message:
      "No PAN is registered against your mobile number. Enter your PAN details below and we'll verify them for you.",
  },
  /**
   * `/users/populate-details` looks a PAN up by the name and mobile already on
   * the user row, so a row missing either cannot be looked up at all.
   * Backend: `Name not on file` / `Mobile not on file`.
   */
  identity_incomplete: {
    field: null,
    title: "We couldn't fetch your PAN",
    message:
      "We don't have enough on file to look up your PAN automatically. Enter your PAN details below and we'll verify them.",
  },
  name_mismatch: {
    field: 'name',
    title: "This name doesn't match your PAN",
    message:
      'Enter your name exactly as printed on your PAN card — same spelling, and the middle name if it is on the card.',
    fieldMessage: "Doesn't match the name on this PAN",
  },
  name_invalid: {
    field: 'name',
    title: 'This name is invalid',
    message:
      'Use the name as printed on your PAN card — letters only, no initials, digits or extra punctuation.',
    fieldMessage: 'Enter your name as printed on PAN',
  },
  name_not_found: {
    field: 'name',
    title: 'No PAN record for this name',
    message:
      "We couldn't find a PAN record under this name. Check the spelling against your PAN card and try again.",
    fieldMessage: 'No PAN record found for this name',
  },
  name_missing: {
    field: 'name',
    title: 'Enter your full name',
    message: 'We need your name as printed on your PAN card to verify it.',
    fieldMessage: 'Enter your full name as shown on PAN',
  },
  name_unverified: {
    field: 'name',
    title: "We couldn't verify this name",
    message:
      'The PAN records did not confirm this name. Check it against your PAN card and try again.',
    fieldMessage: 'Check this against your PAN card',
  },
  dob_mismatch: {
    field: 'dob',
    title: "This date of birth doesn't match your PAN",
    message:
      'Enter the date of birth registered against this PAN, exactly as printed on your PAN card.',
    fieldMessage: "Doesn't match the date of birth on this PAN",
  },
  dob_invalid: {
    field: 'dob',
    title: 'This date of birth is invalid',
    message: 'Enter your date of birth as DD-MM-YYYY.',
    fieldMessage: 'Enter a valid date of birth',
  },
  dob_not_found: {
    field: 'dob',
    title: 'No PAN record for this date of birth',
    message:
      "We couldn't find a PAN record with this date of birth. Check it against your PAN card and try again.",
    fieldMessage: 'No PAN record for this date of birth',
  },
  dob_missing: {
    field: 'dob',
    title: 'Enter your date of birth',
    message: 'We need your date of birth to verify your PAN.',
    fieldMessage: 'Enter your date of birth',
  },
  dob_unverified: {
    field: 'dob',
    title: "We couldn't verify this date of birth",
    message:
      'The PAN records did not confirm this date of birth. Check it against your PAN card and try again.',
    fieldMessage: 'Check this against your PAN card',
  },
  generic: {
    field: null,
    title: "We couldn't verify your PAN",
    message: 'Please try again.',
  },
};

/**
 * Which field the backend is complaining about.
 *
 * PAN wins over name because `PAN does not match the identity records for the
 * provided name and mobile` names both — and it is the PAN that is wrong.
 */
function detectField(normalized: string): PanErrorField | null {
  if (/date of birth|\bdob\b/.test(normalized)) return 'dob';
  if (/\bpan\b/.test(normalized)) return 'pan';
  if (/\bname\b/.test(normalized)) return 'name';
  return null;
}

function detectReason(normalized: string): PanErrorReason | null {
  if (normalized.includes('taking longer than expected')) return 'pending';
  if (/does not match|do not match|doesn't match|mismatch/.test(normalized)) {
    return 'mismatch';
  }
  if (/is invalid|invalid pan|must be a valid/.test(normalized)) {
    return 'invalid';
  }
  if (/could not be found|not found/.test(normalized)) return 'not_found';
  if (/is required/.test(normalized)) return 'missing';
  return null;
}

function resolve(
  kind: PanVerificationErrorKind,
  extra?: Partial<PanVerificationError>,
): PanVerificationError {
  return { kind, ...ERROR_COPY[kind], ...extra };
}

/** Masked mobile the backend attaches to a `PAN_ALREADY_IN_USE` body. */
function readLinkedPhone(error: unknown): string | null {
  if (!(error instanceof ApiError) || !error.data) return null;
  const masked = (error.data as { maskedMobile?: unknown }).maskedMobile;
  return typeof masked === 'string' && masked.trim() ? masked.trim() : null;
}

/**
 * Maps a PAN failure to a named UI outcome.
 *
 * `/users/pan/verify` reports a failed check as a field-labelled sentence —
 * `"<PAN|Name|Date of birth> <does not match our records|is invalid|could not
 * be found>. Please check and try again."` — built by the wealth service from
 * the per-field pre-verification status, plus a handful of fixed strings thrown
 * by the users service itself. Both shapes are classified here into the field
 * at fault and why, so the screen can point at the right input. User-facing
 * copy stays app-owned; the backend string is never displayed.
 */
export function getPanVerificationError(error: unknown): PanVerificationError {
  const backendMessage =
    error instanceof Error && error.message.trim() ? error.message.trim() : '';
  const normalized = backendMessage.toLowerCase();

  // `NotFoundException('User not found')` also contains "not found" — it is a
  // session/account problem, not a bad PAN, so it must not open the
  // PAN-not-found popup. Checked before every "not found" branch below.
  if (normalized.includes('user not found')) return resolve('session');

  if (
    getErrorCode(error) === 'PAN_ALREADY_IN_USE' ||
    normalized.includes('another user') ||
    normalized.includes('already linked') ||
    normalized.includes('already in use')
  ) {
    const linkedPhone = readLinkedPhone(error);
    return resolve('duplicate', {
      linkedPhone,
      // The owning number is the whole answer when the backend supplies it —
      // "another account" leaves the user guessing which one.
      message: linkedPhone
        ? `This PAN is already linked to the BlinkMoney account on ${linkedPhone}. Log in with that number, or use a different PAN.`
        : ERROR_COPY.duplicate.message,
    });
  }

  if (normalized.includes('already verified for this user')) {
    return resolve('already_verified');
  }

  const field = detectField(normalized);
  const reason = detectReason(normalized);

  if (reason === 'pending') return resolve('pending');
  if (field) {
    // `We couldn't verify your <field>. Please check the details and try again.`
    // is the backend naming a field with no code for why. Its PAN variant reads
    // almost exactly like the users-service catch-all
    // (`…your PAN right now. Please try again.`), and the two must not be
    // collapsed: one is a field the user can fix and belongs under the input,
    // the other is our lookup failing and belongs on the screen.
    if (field === 'pan' && reason === null) {
      return resolve(
        normalized.includes('please check the details')
          ? 'pan_unconfirmed'
          : 'pan_unverified',
      );
    }
    return resolve(
      `${field}_${reason ?? 'unverified'}` as PanVerificationErrorKind,
    );
  }

  return resolve('generic', {
    message: errorCopy(error, {
      api: 'users/pan/verify',
      fallback: "We couldn't verify your PAN right now. Please try again.",
    }),
  });
}

/**
 * Maps a `/users/populate-details` outcome to a named UI outcome.
 *
 * That endpoint answers `200 { success: false, reason }` for every failure it
 * survives, so the reason string is the only thing that says what happened.
 * Three reasons are its own precondition checks and mean the auto-fetch never
 * ran; anything else is a `verifyPan` failure it caught and stringified, which
 * the manual path's reader already classifies.
 *
 * Note the endpoint only ever persists the PAN it pulls once verification
 * succeeds — on every branch below the user row still has no PAN, so the form
 * is the next step whatever the reason says.
 */
export function getPanAutoFetchError(
  reason: string | undefined,
): PanVerificationError {
  const normalized = (reason ?? '').trim().toLowerCase();
  if (!normalized) return resolve('identity_incomplete');
  if (normalized.includes('no pan returned'))
    return resolve('pan_lookup_empty');
  if (normalized.includes('not on file')) return resolve('identity_incomplete');

  const mapped = getPanVerificationError(new Error(reason));
  // `PAN already verified` is this endpoint's own precondition line. It lacks
  // the `for this user` the verify path emits, so the shared reader files it as
  // a PAN failure — and it must not steal the duplicate-PAN message, which says
  // `already verified for another user` and is a different outcome entirely.
  if (mapped.kind !== 'duplicate' && normalized.includes('already verified')) {
    return resolve('already_verified');
  }
  return mapped;
}
