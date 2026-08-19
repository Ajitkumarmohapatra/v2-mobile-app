/**
 * The additional-details step is three screens, always in this order:
 *
 *   address → personal → mcq ("a few last details") → KYC/consent
 *
 * Each one is shown only when the backend still asks for something it owns, so
 * a user who owes nothing on a screen never sees it. The split is presentational
 * only: every field keeps the backend attribute it always had, and the address
 * screen's three inputs are joined back into `addressLine1` before submission.
 */
export type AdditionalDetailsStage =
  'address' | 'personal' | 'mcq' | 'kyc' | 'blocked';

/**
 * A step this flow can hand a user to. The three collecting stages plus the two
 * "details are done" outcomes, which are the KYC gate's answer alone.
 */
export type AdditionalDetailsStep =
  'address' | 'personal' | 'mcq' | 'kyc' | 'consent';

export interface ClassifiedAdditionalDetailFields {
  address: string[];
  personal: string[];
  mcq: string[];
  unsupported: string[];
}

/** Screen 1. `city`, `pincode`, … all canonicalize to this one requirement. */
const ADDRESS_FIELD_ORDER = ['address'] as const;

/** Screen 2 — the personal-detail text fields, plus marital status. */
const PERSONAL_FIELD_ORDER = [
  'date_of_birth',
  'marital_status',
  'father_name',
  'mother_name',
  'spouse_name',
  'aadhaar_number',
] as const;

/** Screen 3 — the remaining multiple-choice answers and the PEP declaration. */
const MCQ_FIELD_ORDER = [
  'gender',
  'income_slab',
  'occupation_type',
  'source_of_wealth',
  'pep_details',
] as const;

/**
 * Backend names one requirement several ways — snake_case, camelCase, SCREAMING
 * case, an abbreviation, or one of the parts a single screen field covers
 * (`city`, `pincode`, … are all "address"). Anything this map does not know is
 * reported as unsupported, which blocks the user and routes them to support —
 * so a spelling this app can in fact collect must never fall through it.
 */
const CANONICAL_FIELDS: Record<string, string> = {
  dateofbirth: 'date_of_birth',
  dob: 'date_of_birth',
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
  mothername: 'mother_name',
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
    address: ADDRESS_FIELD_ORDER.filter((field) => requested.has(field)),
    personal: PERSONAL_FIELD_ORDER.filter((field) => requested.has(field)),
    mcq: MCQ_FIELD_ORDER.filter((field) => requested.has(field)),
    unsupported,
  };
}

/** The first screen with something left to collect, in flow order. */
export function resolveAdditionalDetailsStage(
  fields: ClassifiedAdditionalDetailFields,
): AdditionalDetailsStage {
  if (fields.unsupported.length > 0) return 'blocked';
  if (fields.address.length > 0) return 'address';
  if (fields.personal.length > 0) return 'personal';
  if (fields.mcq.length > 0) return 'mcq';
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
