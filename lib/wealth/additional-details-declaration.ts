export const INITIAL_PEP_DECLARATION_ACCEPTED = false;

export function canSubmitAdditionalDetails({
  declarationAccepted,
  detailsComplete,
  submitting,
}: {
  declarationAccepted: boolean;
  detailsComplete: boolean;
  submitting: boolean;
}) {
  return detailsComplete && declarationAccepted && !submitting;
}
