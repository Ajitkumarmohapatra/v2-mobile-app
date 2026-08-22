import {
  getInAppNavigationAction,
  type InAppNavigationAction,
} from '@/lib/navigation/in-app-browser';

export type KycStatusOutcome = 'pending' | 'resume' | 'success' | 'failure';
/** What the DigiLocker screen must do with a backend status. */
export type KycReturnResolution =
  'complete' | 'failed' | 'resume' | 'settling' | 'restart';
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

/**
 * Whether the in-app browser may close on this status.
 *
 * DigiLocker and e-sign are two hops of *one* provider journey, and core-server
 * drives the hand-off itself: its identity callback attaches the DigiLocker
 * proof — which flips the KYC request to `esign_required` — and then redirects
 * the same WebView on to the e-sign page. So `esign_required` means "keep
 * going", not "done": closing there strands the user one step short of a
 * finished KYC and drops them back on the authorize screen, where the only
 * offer left is to start DigiLocker over.
 *
 * Only a verdict ends the journey. Everything else is still in flight.
 */
export function isKycJourneyTerminal(
  status: string | null | undefined,
): boolean {
  const outcome = getKycStatusOutcome(status);
  return outcome === 'success' || outcome === 'failure';
}

export interface KycReturnInput {
  status: string | null | undefined;
  completedSteps: readonly string[] | null | undefined;
  /** @see WealthKycSessionSnapshot.journeyCompleted */
  journeyCompleted: boolean;
}

/**
 * The single rule for what a KYC status means to the screen behind the
 * provider journey.
 *
 * A status alone is not enough, because `esign_required` and `pending` each
 * mean two different things depending on how far the user already got:
 *
 * - `esign_required` after a finished journey is core-server's own record
 *   catching up (its e-sign callback writes `submitted`, and the next
 *   `fetchKycStatus` can briefly re-read `esign_required` from the provider).
 *   Treating that as "go and e-sign" sends the user to re-sign.
 * - `esign_required` after a DigiLocker hop the user backed out of really is
 *   e-sign waiting to be picked up.
 * - `pending` with DigiLocker already behind us is the provider still working;
 *   `pending` with nothing behind us is a KYC that has genuinely not started.
 *
 * `restart` is the only resolution that offers "Continue to DigiLocker", and
 * it is reachable only when the backend says nothing has been completed yet.
 */
export function resolveKycReturn(input: KycReturnInput): KycReturnResolution {
  const outcome = getKycStatusOutcome(input.status);
  if (outcome === 'success') return 'complete';
  if (outcome === 'failure') return 'failed';

  const digilockerDone =
    input.completedSteps?.includes('DIGILOCKER_REDIRECT') === true;

  if (outcome === 'resume') {
    return input.journeyCompleted ? 'settling' : 'resume';
  }
  return input.journeyCompleted || digilockerDone ? 'settling' : 'restart';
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
