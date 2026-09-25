export type AdditionalDetailsStage = 'personal' | 'mcq' | 'kyc' | 'blocked';

export type AdditionalDetailsStep = 'personal' | 'mcq' | 'kyc' | 'consent';

export interface ClassifiedAdditionalDetailFields {
  personal: string[];
  mcq: string[];
  unsupported: string[];
}

const PERSONAL_FIELD_ORDER = [
  'father_name',
  'spouse_name',
  'aadhaar_number',
  'address',
] as const;

const MCQ_FIELD_ORDER = [
  'gender',
  'marital_status',
  'income_slab',
  'occupation_type',
  'source_of_wealth',
  'pep_details',
] as const;

const CANONICAL_FIELDS: Record<string, string> = {
  gender: 'gender',
  maritalstatus: 'marital_status',
  occupationtype: 'occupation_type',
  occupation: 'occupation_type',
  sourceofwealth: 'source_of_wealth',
  incomeslab: 'income_slab',
  annualincome: 'income_slab',
  pepdetails: 'pep_details',
  fathername: 'father_name',
  fathernameasperpan: 'father_name',
  spousename: 'spouse_name',
  aadhaarnumber: 'aadhaar_number',
  aadhaarlastfour: 'aadhaar_number',
  aadhaarlast4: 'aadhaar_number',
  address: 'address',
  addressline1: 'address',
  addressline2: 'address',
  houseno: 'address',
  arealocality: 'address',
  landmark: 'address',
  city: 'address',
  state: 'address',
  district: 'address',
  pincode: 'address',
};

/** `FATHER_NAME`, `fatherName` and `father_name` are the same requirement. */
function canonicalize(field: string): string | null {
  return (
    CANONICAL_FIELDS[field.toLowerCase().replace(/[^a-z0-9]/g, '')] ?? null
  );
}

export function classifyAdditionalDetailFields(
  fields: readonly string[],
): ClassifiedAdditionalDetailFields {
  const requested = new Set<string>();
  const unsupported: string[] = [];

  for (const raw of fields) {
    const field = raw.trim();
    if (!field) continue;
    const canonical = canonicalize(field);
    if (canonical) requested.add(canonical);
    // Reported verbatim: the original spelling is what support has to look up.
    else if (!unsupported.includes(field)) unsupported.push(field);
  }

  return {
    personal: PERSONAL_FIELD_ORDER.filter((field) => requested.has(field)),
    mcq: MCQ_FIELD_ORDER.filter((field) => requested.has(field)),
    unsupported,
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
