import type {
  AdditionalDetailField,
  AdditionalDetailsEvaluationResponse,
  EvaluateKycResponse,
  WealthKycNextStep,
  WealthKycStatusResponse,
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

const WEALTH_KYC_NEXT_STEPS = new Set<WealthKycNextStep>([
  'NONE',
  'SIGNATURE_UPLOAD',
  'DIGILOCKER_REDIRECT',
  'ESIGN_REDIRECT',
]);

function normalizeCompletedSteps(raw: unknown): WealthKycNextStep[] | null {
  if (raw === null) return null;
  if (!Array.isArray(raw)) return [];

  return raw.filter(
    (step): step is WealthKycNextStep =>
      typeof step === 'string' &&
      WEALTH_KYC_NEXT_STEPS.has(step as WealthKycNextStep),
  );
}

/**
 * Backend may return camelCase, snake_case, or nest under `data`.
 * Without this, `kycNeeded` / `complete` stay undefined and routing never runs.
 */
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
  const complete = isTruthy(completeValue)
    ? true
    : isFalsy(completeValue)
      ? false
      : undefined;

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

/**
 * FP-shaped status may expose `requirements` as string[] or
 * `{ fields_needed: string[] }` (see wealth KYC controller).
 */
export function normalizeWealthKycStatusResponse(
  raw: unknown,
): WealthKycStatusResponse {
  const root = asRecord(raw);
  const nested = asRecord(root.data);
  const merged: Record<string, unknown> = { ...nested, ...root };

  const status = typeof merged.status === 'string' ? merged.status.trim() : '';
  if (!status) throw new Error('Invalid KYC status response');

  let requirements: string[] = [];
  const reqRaw = merged.requirements;
  if (Array.isArray(reqRaw)) {
    requirements = reqRaw as string[];
  } else if (reqRaw && typeof reqRaw === 'object' && !Array.isArray(reqRaw)) {
    const reqObj = reqRaw as Record<string, unknown>;
    const fields = reqObj.fields_needed ?? reqObj.fieldsNeeded;
    if (Array.isArray(fields)) {
      requirements = fields as string[];
    }
  }

  const completedSteps = normalizeCompletedSteps(
    merged.completedSteps ?? merged.completed_steps,
  );

  return { status, requirements, completedSteps };
}
