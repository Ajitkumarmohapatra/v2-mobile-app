import type { WealthPreVerificationResponse } from '@/api/types/wealth';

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
