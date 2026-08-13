/** Mandatory: the user vouches for the answers above and for being a resident. */
export const INITIAL_ACCURACY_ACCEPTED = false;

export const INITIAL_POLITICALLY_EXPOSED = false;

export function canSubmitAdditionalDetails({
  accuracyAccepted,
  detailsComplete,
  submitting,
}: {
  accuracyAccepted: boolean;
  detailsComplete: boolean;
  submitting: boolean;
}) {
  return detailsComplete && accuracyAccepted && !submitting;
}
