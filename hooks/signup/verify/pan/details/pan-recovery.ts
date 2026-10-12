import { ApiError } from '@/api/errors';
import { getPanMismatchCopy } from './pan-details.helpers';

/**
 * One entry per failure reason `/users/pan/details` and `/users/pan/verify`
 * name in their error body. `upstream_error` is deliberately absent: a
 * transient provider outage belongs on the downtime screen, which
 * `shouldShowPanVerificationDowntime` already routes to from the same code.
 */
const PAN_RECOVERY_MESSAGES = {
  name_mismatch:
    "The name on your PAN doesn't match our records. Our support team will reach out to you.",
  dob_mismatch:
    "The date of birth on your PAN doesn't match our records. Our support team will reach out to you.",
  name_and_dob_mismatch:
    "The name and date of birth on your PAN don't match our records. Our support team will reach out to you.",
  aadhaar_not_linked:
    'Your PAN is not linked to your Aadhaar. Please link them on the income tax portal and come back to continue.',
  pan_invalid:
    "We couldn't find this PAN. Please check the number and try again.",
  attempts_exhausted:
    "We couldn't verify your PAN. Our support team will reach out to you.",
  identity_required:
    "We couldn't fetch the details for this PAN. Please enter your name and date of birth.",
  unknown:
    "We couldn't verify your PAN. Our support team will reach out to you.",
};

type PanRecoveryReason = keyof typeof PAN_RECOVERY_MESSAGES;

type PanMismatchReason = Extract<
  PanRecoveryReason,
  'name_mismatch' | 'dob_mismatch' | 'name_and_dob_mismatch'
>;

/**
 * A mismatch is something the user typed, so while the server still allows
 * another try it belongs under the input that is wrong — not on a dead-end
 * screen. Only an exhausted budget hands the user to support.
 */
const PAN_MISMATCH_FIELDS: Record<
  PanMismatchReason,
  { name?: string; dob?: string }
> = {
  name_mismatch: { name: getPanMismatchCopy('name_mismatch') },
  dob_mismatch: { dob: getPanMismatchCopy('dob_mismatch') },
  name_and_dob_mismatch: {
    name: getPanMismatchCopy('name_mismatch'),
    dob: getPanMismatchCopy('dob_mismatch'),
  },
};

/**
 * Callout for a mismatch raised before the name and date-of-birth inputs are
 * on screen — the lookup checked the name already on file, not one the user
 * typed, so there is no input to mark yet.
 */
const PAN_MISMATCH_LOOKUP_MESSAGE =
  'Enter your name and date of birth exactly as printed on your PAN card.';

function isMismatchReason(
  reason: PanRecoveryReason,
): reason is PanMismatchReason {
  return Object.hasOwn(PAN_MISMATCH_FIELDS, reason);
}

export interface PanRecoveryError {
  /**
   * Where the user goes next: back to the PAN-only field, on to typing their
   * name and date of birth too, to the inputs that did not match, or nowhere —
   * support takes it from here.
   */
  action: 'enter-pan' | 'manual' | 'fix-fields' | 'stop';
  message: string;
  /** On `fix-fields`: the line shown under each input that did not match. */
  fieldErrors?: { name?: string; dob?: string };
}

function isRecoveryReason(
  reason: string | undefined,
): reason is PanRecoveryReason {
  return Boolean(reason && Object.hasOwn(PAN_RECOVERY_MESSAGES, reason));
}

/** The server owns the three-PAN lifetime budget, so only it can say what is left. */
function hasAttemptLeft(error: ApiError): boolean {
  const data = error.data as { attemptsRemaining?: number } | undefined;
  return data?.attemptsRemaining !== 0;
}

export function getPanRecoveryError(error: unknown): PanRecoveryError | null {
  if (!(error instanceof ApiError) || !isRecoveryReason(error.errorCode)) {
    return null;
  }
  const reason = error.errorCode;
  const message = PAN_RECOVERY_MESSAGES[reason];
  if (reason === 'identity_required') return { action: 'manual', message };
  if (isMismatchReason(reason)) {
    return hasAttemptLeft(error)
      ? {
          action: 'fix-fields',
          message: PAN_MISMATCH_LOOKUP_MESSAGE,
          fieldErrors: PAN_MISMATCH_FIELDS[reason],
        }
      : { action: 'stop', message };
  }
  if (reason !== 'pan_invalid') return { action: 'stop', message };
  return hasAttemptLeft(error)
    ? { action: 'enter-pan', message }
    : { action: 'stop', message: PAN_RECOVERY_MESSAGES.attempts_exhausted };
}
