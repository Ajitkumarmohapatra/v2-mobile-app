import {
  getInAppNavigationAction,
  type InAppNavigationAction,
} from '@/lib/navigation/in-app-browser';

export type KycStatusOutcome = 'pending' | 'resume' | 'success' | 'failure';
export type KycInitAction =
  'complete' | 'details' | 'signature' | 'redirect' | 'poll';
export type KycRedirectNavigationAction = InAppNavigationAction;

export interface KycInitDecisionInput {
  alreadyDone: boolean;
  nextStep: string;
  errorCode: string | null;
  missingFields: readonly string[];
}

export function getKycStatusOutcome(
  status: string | null | undefined,
): KycStatusOutcome {
  switch (status?.trim().toLowerCase()) {
    case 'submitted':
    case 'successful':
      return 'success';
    case 'rejected':
    case 'expired':
      return 'failure';
    case 'esign_required':
      return 'resume';
    default:
      return 'pending';
  }
}

export function getKycInitAction(input: KycInitDecisionInput): KycInitAction {
  if (input.alreadyDone) return 'complete';
  if (
    input.errorCode === 'MISSING_REQUIRED_FIELDS' ||
    input.missingFields.length > 0
  ) {
    return 'details';
  }
  if (input.nextStep === 'SIGNATURE_UPLOAD') return 'signature';
  if (
    input.nextStep === 'DIGILOCKER_REDIRECT' ||
    input.nextStep === 'ESIGN_REDIRECT'
  ) {
    return 'redirect';
  }
  return 'poll';
}

/**
 * Kept as the KYC-facing name; the rule itself is shared with every in-app
 * browser journey so there is one place that decides what may be navigated to.
 */
export const getKycRedirectNavigationAction = getInAppNavigationAction;
