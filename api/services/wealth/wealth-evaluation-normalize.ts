import type {
  AdditionalDetailField,
  AdditionalDetailsEvaluationResponse,
  EvaluateKycResponse,
  WealthKycErrorCode,
  WealthKycNextStep,
  WealthKycSnapshot,
} from '@/api/types/wealth';

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

function isTruthy(v: unknown): boolean {
  return v === true || v === 'true' || v === 1 || v === '1';
}

function isFalsy(v: unknown): boolean {
  return v === false || v === 'false' || v === 0 || v === '0';
}

const WEALTH_KYC_NEXT_STEPS = new Set<string>([
  'NONE',
  'START_KYC',
  'KYC_UNDER_REVIEW',
  'SIGNATURE_UPLOAD',
  'DIGILOCKER_REDIRECT',
  'ESIGN_REDIRECT',
]);

const WEALTH_KYC_ERROR_CODES = new Set<string>([
  'MISSING_REQUIRED_FIELDS',
  'KYC_INELIGIBLE',
  'KYC_FAILED',
]);

function isKycNextStep(step: unknown): step is WealthKycNextStep {
  return typeof step === 'string' && WEALTH_KYC_NEXT_STEPS.has(step);
}

function isKycErrorCode(errorCode: unknown): errorCode is WealthKycErrorCode {
  return typeof errorCode === 'string' && WEALTH_KYC_ERROR_CODES.has(errorCode);
}

function normalizeOptionalBoolean(raw: unknown): boolean | undefined {
  if (isTruthy(raw)) return true;
  if (isFalsy(raw)) return false;
  return undefined;
}

function normalizeCompletedSteps(raw: unknown): WealthKycNextStep[] | null {
  if (raw === null) return null;
  if (!Array.isArray(raw)) return [];

  return raw.filter(isKycNextStep);
}

export function normalizeEvaluateKycResponse(
  raw: unknown,
): EvaluateKycResponse {
  const root = asRecord(raw);
  const nested = asRecord(root.data);
  const merged: Record<string, unknown> = { ...nested, ...root };

  const keys = [
    'kycNeeded',
    'kyc_needed',
    'isKycNeeded',
    'is_kyc_needed',
    'needsKyc',
    'needs_kyc',
  ];

  let kycNeeded: boolean | undefined;
  for (const k of keys) {
    if (!(k in merged)) continue;
    const v = merged[k];
    if (isTruthy(v)) {
      kycNeeded = true;
      break;
    }
    if (isFalsy(v)) {
      kycNeeded = false;
      break;
    }
  }
  if (kycNeeded === undefined) {
    throw new Error('Invalid KYC evaluation response');
  }

  return {
    success: typeof merged.success === 'boolean' ? merged.success : undefined,
    kycNeeded,
    kycVerified: normalizeOptionalBoolean(
      merged.kycVerified ?? merged.kyc_verified,
    ),
    error: typeof merged.error === 'string' ? merged.error : undefined,
  };
}

export function normalizeAdditionalDetailsEvaluationResponse(
  raw: unknown,
): AdditionalDetailsEvaluationResponse {
  const root = asRecord(raw);
  const nested = asRecord(root.data);
  const merged: Record<string, unknown> = { ...nested, ...root };

  const completeValue =
    merged.complete ?? merged.is_complete ?? merged.isComplete;
  const complete = normalizeOptionalBoolean(completeValue);

  let missingFields: AdditionalDetailField[] | undefined;
  if (Array.isArray(merged.missingFields)) {
    missingFields = merged.missingFields.filter(
      (field): field is AdditionalDetailField => typeof field === 'string',
    );
  } else if (Array.isArray(merged.missing_fields)) {
    missingFields = merged.missing_fields.filter(
      (field): field is AdditionalDetailField => typeof field === 'string',
    );
  }

  if (complete === undefined || missingFields === undefined) {
    throw new Error('Invalid additional-details evaluation response');
  }

  return {
    complete,
    missingFields,
  };
}

export function normalizeWealthKycSnapshot(raw: unknown): WealthKycSnapshot {
  const root = asRecord(raw);
  const nested = asRecord(root.data);
  const merged: Record<string, unknown> = { ...nested, ...root };

  const rawNextStep = merged.nextStep ?? merged.next_step;
  const nextStep = isKycNextStep(rawNextStep) ? rawNextStep : undefined;
  const alreadyDone = normalizeOptionalBoolean(
    merged.alreadyDone ?? merged.already_done,
  );

  if (nextStep === undefined && alreadyDone === undefined) {
    throw new Error('Invalid KYC response');
  }

  const reasonRaw = merged.reasonCode ?? merged.reason_code;
  const codeRaw = merged.errorCode ?? merged.error_code;
  const redirectRaw = merged.redirectUrl ?? merged.redirect_url;
  const missingRaw = merged.missingFields ?? merged.missing_fields;

  return {
    alreadyDone: alreadyDone ?? false,
    kycVerified: isTruthy(merged.kycVerified ?? merged.kyc_verified),
    reasonCode:
      typeof reasonRaw === 'string' && reasonRaw.trim()
        ? reasonRaw.trim()
        : null,
    nextStep: nextStep ?? 'NONE',
    completedSteps: normalizeCompletedSteps(
      merged.completedSteps ?? merged.completed_steps,
    ),
    redirectUrl: typeof redirectRaw === 'string' ? redirectRaw : null,
    missingFields: Array.isArray(missingRaw)
      ? missingRaw.filter((field): field is string => typeof field === 'string')
      : [],
    errorCode: isKycErrorCode(codeRaw) ? codeRaw : null,
    message: typeof merged.message === 'string' ? merged.message : '',
  };
}
