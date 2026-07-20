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
