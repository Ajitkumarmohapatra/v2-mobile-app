import type { WealthKycSnapshot } from '@/api/types/wealth';
import {
  getInAppNavigationAction,
  type InAppNavigationAction,
} from '@/lib/navigation/in-app-browser';

export type KycState =
  | 'complete'
  | 'failed'
  | 'blocked'
  | 'details'
  | 'signature'
  | 'redirect'
  | 'settling'
  | 'restart';

export type KycRedirectNavigationAction = InAppNavigationAction;

export interface KycResolveOptions {
  journeyCompleted?: boolean;
}

export function resolveKycState(
  snapshot: WealthKycSnapshot,
  { journeyCompleted = false }: KycResolveOptions = {},
): KycState {
  if (snapshot.alreadyDone) return 'complete';
  if (snapshot.errorCode === 'KYC_FAILED') return 'failed';
  if (snapshot.errorCode === 'KYC_INELIGIBLE') return 'blocked';
  if (
    snapshot.errorCode === 'MISSING_REQUIRED_FIELDS' ||
    snapshot.missingFields.length > 0
  ) {
    return 'details';
  }

  switch (snapshot.nextStep) {
    case 'START_KYC':
      return 'restart';
    case 'SIGNATURE_UPLOAD':
      return 'signature';
    case 'KYC_UNDER_REVIEW':
      return 'settling';
    case 'DIGILOCKER_REDIRECT':
      return hasKycRedirectUrl(snapshot.redirectUrl) ? 'redirect' : 'settling';
    case 'ESIGN_REDIRECT':
      return journeyCompleted || !hasKycRedirectUrl(snapshot.redirectUrl)
        ? 'settling'
        : 'redirect';
    default:
      return journeyCompleted || isDigilockerDone(snapshot)
        ? 'settling'
        : 'restart';
  }
}

export function isDigilockerDone(snapshot: WealthKycSnapshot): boolean {
  return snapshot.completedSteps?.includes('DIGILOCKER_REDIRECT') === true;
}

export function isKycStateSettled(state: KycState): boolean {
  return state === 'complete' || state === 'failed' || state === 'blocked';
}

export function isKycJourneyTerminal(snapshot: WealthKycSnapshot): boolean {
  return isKycStateSettled(resolveKycState(snapshot));
}

export const getKycRedirectNavigationAction = getInAppNavigationAction;

export function hasKycRedirectUrl(url: string | null): boolean {
  try {
    return Boolean(url && new URL(url).protocol === 'https:');
  } catch {
    return false;
  }
}

export function kycFailureCopy(
  snapshot: WealthKycSnapshot,
): string | undefined {
  switch (snapshot.errorCode) {
    case 'KYC_FAILED':
      return snapshot.reasonCode === 'form_expired'
        ? 'Your KYC session expired before it was finished. Start again to continue.'
        : 'Your KYC could not be completed. Start again, or contact support if it happens again.';
    case 'KYC_INELIGIBLE':
      return "We couldn't start KYC for this PAN. Contact support and we'll help you finish it.";
    default:
      return undefined;
  }
}
