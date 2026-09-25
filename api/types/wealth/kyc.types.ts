export interface EvaluateKycResponse {
  success?: boolean;
  kycNeeded: boolean;
  kycVerified?: boolean;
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
  | 'NONE'
  | 'START_KYC'
  | 'KYC_UNDER_REVIEW'
  | 'SIGNATURE_UPLOAD'
  | 'DIGILOCKER_REDIRECT'
  | 'ESIGN_REDIRECT';

export type WealthKycErrorCode =
  'MISSING_REQUIRED_FIELDS' | 'KYC_INELIGIBLE' | 'KYC_FAILED';

export interface WealthKycSnapshot {
  alreadyDone: boolean;
  kycVerified: boolean;
  nextStep: WealthKycNextStep;
  completedSteps: WealthKycNextStep[] | null;
  redirectUrl: string | null;
  missingFields: string[];
  errorCode: WealthKycErrorCode | null;
  reasonCode: string | null;

  message: string;
}

export type InitWealthKycResponse = WealthKycSnapshot;
export type WealthKycStatusResponse = WealthKycSnapshot;

export interface UploadSignatureResponse {
  success?: boolean;
  message?: string;
}

export interface UploadSignatureBase64Payload {
  signatureBase64: string;
}
