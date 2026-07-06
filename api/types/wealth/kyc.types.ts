export interface EvaluateKycResponse {
  success?: boolean;
  kycNeeded: boolean;
  error?: string;
}

export type WealthPreVerificationStatus =
  'verified' | 'failed' | 'pending' | string;

export interface WealthPreVerificationField {
  status: WealthPreVerificationStatus;
  reason?: string | null;
  code?: string | null;
}

export interface WealthPreVerificationResponse {
  success: boolean;
  panVerified: boolean;
  pan: WealthPreVerificationField;
  name: WealthPreVerificationField;
  dob: WealthPreVerificationField;
  bank: WealthPreVerificationField | null;
  error?: string;
}

export type AdditionalDetailField =
  | 'aadhaar_number'
  | 'gender'
  | 'date_of_birth'
  | 'marital_status'
  | 'occupation_type'
  | 'source_of_wealth'
  | 'income_slab'
  | 'pep_details'
  | 'address'
  | 'father_name'
  | 'mother_name'
  | 'spouse_name'
  | string;

export interface AdditionalDetailsEvaluationResponse {
  complete: boolean;
  missingFields: AdditionalDetailField[];
}

export type WealthKycNextStep =
  'NONE' | 'SIGNATURE_UPLOAD' | 'DIGILOCKER_REDIRECT' | 'ESIGN_REDIRECT';

export interface InitWealthKycResponse {
  alreadyDone: boolean;
  nextStep: WealthKycNextStep;
  completedSteps: WealthKycNextStep[] | null;
  redirectUrl: string | null;
  missingFields: string[];
  errorCode: string | null;
  message: string;
}

export type WealthKycStatus =
  | 'pending'
  | 'esign_required'
  | 'submitted'
  | 'successful'
  | 'rejected'
  | 'expired'
  | string;

export interface WealthKycStatusResponse {
  status: WealthKycStatus;
  requirements: string[];
  completedSteps: WealthKycNextStep[] | null;
}

export interface WealthKycRedirectResponse {
  status?: string;
  redirectUrl: string | null;
}

export interface UploadSignatureResponse {
  success?: boolean;
  message?: string;
}

export interface UploadSignatureBase64Payload {
  signatureBase64: string;
}
