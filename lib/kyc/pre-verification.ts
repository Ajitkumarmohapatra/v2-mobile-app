import type {
  WealthPreVerificationField,
  WealthPreVerificationResponse,
} from '@/api/types/wealth';

export type PanVerificationFieldKey = 'pan' | 'name' | 'dob';

/** Mask phone for PAN conflict copy: `+91.....362`. */
export function maskPhoneForPanConflict(
  value: string | null | undefined,
): string {
  const digits = (value ?? '').replace(/\D/g, '').slice(-10);
  if (digits.length < 3) return '+91.....***';
  return `+91.....${digits.slice(-3)}`;
}

export function getLinkedPhoneFromPreVerification(
  result: WealthPreVerificationResponse,
): string {
  const reason = result.pan?.reason ?? result.error ?? '';
  const maskedMatch = reason.match(
    /\+?91[\s.]*(?:\*{3,5}|\.\.\.\.\.)[\s.]*\d{3}/i,
  );
  if (maskedMatch) {
    return maskedMatch[0].replace(/\s/g, '').replace(/^91/, '+91');
  }

  const digits = reason.replace(/\D/g, '');
  if (digits.length >= 10) {
    return maskPhoneForPanConflict(digits.slice(-10));
  }

  return '+91.....***';
}

export function isPanAlreadyInUse(
  result: WealthPreVerificationResponse,
): boolean {
  const code = (result.pan?.code ?? '').toUpperCase();
  const reason = (result.pan?.reason ?? result.error ?? '').toLowerCase();

  if (
    code.includes('ALREADY') ||
    code.includes('DUPLICATE') ||
    code.includes('IN_USE') ||
    code.includes('LINKED')
  ) {
    return true;
  }

  return (
    reason.includes('already in use') ||
    (reason.includes('already') && reason.includes('pan'))
  );
}

export function isPanNotFound(result: WealthPreVerificationResponse): boolean {
  if (isPanAlreadyInUse(result)) return false;

  const code = (result.pan?.code ?? '').toUpperCase();
  const reason = (result.pan?.reason ?? result.error ?? '').toLowerCase();

  if (
    code.includes('NOT_FOUND') ||
    code.includes('NOTFOUND') ||
    code.includes('NO_RECORD') ||
    code.includes('INVALID_PAN')
  ) {
    return true;
  }

  if (
    reason.includes('not found') ||
    reason.includes('not showing up') ||
    (reason.includes('nsdl') && reason.includes('record'))
  ) {
    return true;
  }

  return result.panVerified === false && result.pan?.status === 'failed';
}

/** Auto-fetch from phone returned complete verified PAN, name, and DOB. */
export function isPanDetailsFetched(
  result: WealthPreVerificationResponse | null | undefined,
): boolean {
  if (!result?.success || !result.panVerified) return false;

  return (
    result.pan?.status === 'verified' &&
    result.name?.status === 'verified' &&
    result.dob?.status === 'verified'
  );
}

/** PAN was pulled from phone but one or more fields failed verification. */
export function isPanDetailsFetchedButNotVerified(
  result: WealthPreVerificationResponse | null | undefined,
): boolean {
  if (!result?.success || isPanDetailsFetched(result)) return false;

  return result.pan?.status === 'verified' || result.panVerified === true;
}

export function isNameMismatch(
  result: WealthPreVerificationResponse | null | undefined,
): boolean {
  if (!result) return false;

  return (
    result.panVerified === true &&
    Boolean(result.name?.status) &&
    result.name.status !== 'verified'
  );
}

export function getNameMismatchMessage(
  result: WealthPreVerificationResponse,
): string {
  const reason = result.name?.reason?.trim();
  if (reason) return reason;

  return 'Name mismatch found, please enter your full name as per aadhaar';
}

function isFieldUnverified(
  field: WealthPreVerificationField | null | undefined,
): boolean {
  return Boolean(field?.status && field.status !== 'verified');
}

export function isDobMismatch(
  result: WealthPreVerificationResponse | null | undefined,
): boolean {
  if (!result) return false;

  return result.panVerified === true && isFieldUnverified(result.dob);
}

export function getDobMismatchMessage(
  result: WealthPreVerificationResponse,
): string {
  const reason = result.dob?.reason?.trim();
  if (reason) return reason;

  return 'Date of birth does not match NSDL records';
}

export function getPanFieldErrorMessage(
  result: WealthPreVerificationResponse,
): string | undefined {
  if (isPanAlreadyInUse(result)) return undefined;

  if (isPanNotFound(result)) {
    return "This PAN number isn't showing up in the NSDL records. Double-check the number for a typo and try again.";
  }

  if (!isFieldUnverified(result.pan)) return undefined;

  return result.pan?.reason?.trim() || 'PAN verification failed';
}

/** Map pre-verification API result to inline field errors. */
export function getFieldErrorsFromPreVerification(
  result: WealthPreVerificationResponse | null | undefined,
): Partial<Record<PanVerificationFieldKey, string>> {
  if (!result) return {};

  const errors: Partial<Record<PanVerificationFieldKey, string>> = {};
  const panError = getPanFieldErrorMessage(result);
  if (panError) errors.pan = panError;

  if (isNameMismatch(result)) {
    errors.name = getNameMismatchMessage(result);
  }

  if (isDobMismatch(result)) {
    errors.dob = getDobMismatchMessage(result);
  }

  return errors;
}
