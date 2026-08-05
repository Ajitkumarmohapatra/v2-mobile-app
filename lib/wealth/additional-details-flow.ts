export type AdditionalDetailsStage = 'mcq' | 'personal' | 'kyc' | 'blocked';

export interface ClassifiedAdditionalDetailFields {
  mcq: string[];
  personal: string[];
  unsupported: string[];
}

const MCQ_FIELD_ORDER = [
  'marital_status',
  'gender',
  'income_slab',
  'occupation_type',
  'source_of_wealth',
  'pep_details',
] as const;

const PERSONAL_FIELD_ORDER = [
  'aadhaar_number',
  'address',
  'father_name',
  'spouse_name',
] as const;

const KNOWN_FIELDS = new Set<string>([
  ...MCQ_FIELD_ORDER,
  ...PERSONAL_FIELD_ORDER,
]);

export function classifyAdditionalDetailFields(
  fields: readonly string[],
): ClassifiedAdditionalDetailFields {
  const unique = [
    ...new Set(fields.map((field) => field.trim()).filter(Boolean)),
  ];

  const requested = new Set(unique);
  return {
    mcq: MCQ_FIELD_ORDER.filter((field) => requested.has(field)),
    personal: PERSONAL_FIELD_ORDER.filter((field) => requested.has(field)),
    unsupported: unique.filter((field) => !KNOWN_FIELDS.has(field)),
  };
}

export function resolveAdditionalDetailsStage(
  fields: ClassifiedAdditionalDetailFields,
): AdditionalDetailsStage {
  if (fields.unsupported.length > 0) return 'blocked';
  if (fields.mcq.length > 0) return 'mcq';
  if (fields.personal.length > 0) return 'personal';
  return 'kyc';
}

/**
 * Where the user goes once an additional-details step is done.
 *
 * `'unknown'` means a gate has not been read yet — callers must wait rather
 * than pick a screen.
 */
export type AdditionalDetailsNextStep =
  AdditionalDetailsStage | 'consent' | 'unknown';

/**
 * The two gates in this flow answer independent questions:
 *   - additional details — `GET /wealth/additional-details/evaluation`
 *   - KYC                — `GET /wealth/kyc/evaluation`
 *
 * Neither answer implies the other. A user can owe additional details with KYC
 * already done, or owe KYC with every detail on file. Treating them as one gate
 * is what sent users who had finished the details step to a KYC screen with no
 * step left to take.
 *
 * `kycNeeded` is therefore consulted only once the details gate is genuinely
 * satisfied — so a slow KYC read never stalls a user who still owes details —
 * and an unread gate is reported as `'unknown'`, never guessed.
 */
export function resolveAdditionalDetailsNextStep(input: {
  missingFields: readonly string[] | null | undefined;
  kycNeeded: boolean | null | undefined;
}): AdditionalDetailsNextStep {
  if (input.missingFields == null) return 'unknown';
  const stage = resolveAdditionalDetailsStage(
    classifyAdditionalDetailFields(input.missingFields),
  );
  if (stage !== 'kyc') return stage;
  if (input.kycNeeded == null) return 'unknown';
  return input.kycNeeded ? 'kyc' : 'consent';
}
