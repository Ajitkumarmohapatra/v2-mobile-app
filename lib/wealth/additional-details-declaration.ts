export const INITIAL_ACCURACY_ACCEPTED = true;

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
