import { ApiError, NetworkError, TimeoutError } from '@/api/errors';
import type { NomineeItem, NomineeRecord } from '@/api/types/wealth';
import {
  isValidIndianMobile,
  parseIsoDate,
  toIsoDate,
  validateEmailAddress,
  validatePan,
} from '@/lib/utils';
import {
  evenSplit,
  shareOfRow,
  splitError,
  type NomineeSplitRow,
} from './nominee-split';

export const NOMINEE_COPY = {
  NAME: "Enter the nominee's name: 2 to 40 letters and spaces.",
  DATE_OF_BIRTH_FORMAT: 'Enter the date of birth as YYYY-MM-DD.',
  DATE_OF_BIRTH_AGE: 'The nominee must be between 18 and 100 years old.',
  RELATIONSHIP: 'Choose how the nominee is related to you.',
  PAN: "Enter the nominee's PAN, like ABCDE1234F.",
  EMAIL: 'Enter a valid email address of up to 254 characters.',
  PHONE: 'Enter a 10-digit Indian mobile number without +91.',
  ADDRESS: 'Address can be up to 110 characters.',
  PINCODE: 'Enter the 6-digit pincode for this address.',
} as const;

export const NOMINEE_RELATIONSHIP_OPTIONS = [
  { value: 'spouse', label: 'Spouse' },
  { value: 'father', label: 'Father' },
  { value: 'mother', label: 'Mother' },
  { value: 'son', label: 'Son' },
  { value: 'daughter', label: 'Daughter' },
  { value: 'brother', label: 'Brother' },
  { value: 'sister', label: 'Sister' },
  { value: 'grand_father', label: 'Grandfather' },
  { value: 'grand_mother', label: 'Grandmother' },
  { value: 'grand_son', label: 'Grandson' },
  { value: 'grand_daughter', label: 'Granddaughter' },
  { value: 'father_in_law', label: 'Father-in-law' },
  { value: 'mother_in_law', label: 'Mother-in-law' },
  { value: 'son_in_law', label: 'Son-in-law' },
  { value: 'daughter_in_law', label: 'Daughter-in-law' },
  { value: 'brother_in_law', label: 'Brother-in-law' },
  { value: 'sister_in_law', label: 'Sister-in-law' },
  { value: 'uncle', label: 'Uncle' },
  { value: 'aunt', label: 'Aunt' },
  { value: 'nephew', label: 'Nephew' },
  { value: 'niece', label: 'Niece' },
  {
    value: 'court_appointed_legal_guardian',
    label: 'Court-appointed legal guardian',
  },
  { value: 'others', label: 'Other' },
] as const;

const RELATIONSHIP_VALUES = new Set<string>(
  NOMINEE_RELATIONSHIP_OPTIONS.map((option) => option.value),
);

const RELATIONSHIP_LABELS = new Map<string, string>(
  NOMINEE_RELATIONSHIP_OPTIONS.map((option) => [option.value, option.label]),
);

export function relationshipLabel(value: string | undefined | null): string {
  if (!value) return '—';
  const known = RELATIONSHIP_LABELS.get(value);
  if (known) return known;
  const words = value.replace(/_/g, ' ').trim();
  return words ? words[0].toUpperCase() + words.slice(1) : '—';
}

export const NOMINEE_FIELDS = [
  'name',
  'dateOfBirth',
  'relationship',
  'pan',
  'email',
  'phone',
  'address',
  'pincode',
] as const;

export type NomineeField = (typeof NOMINEE_FIELDS)[number];

export type NomineeErrors = Partial<Record<NomineeField, string>>;

export interface NomineeDraft {
  name: string;

  dateOfBirth: string | null;
  relationship: string;
  pan: string;
  email: string;
  phone: string;
  address: string;
  pincode: string;
}

const NAME_MIN_LENGTH = 2;

const NAME_MAX_LENGTH = 40;

const NAME_PATTERN = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
const ADDRESS_MAX_LENGTH = 110;
const EMAIL_MAX_LENGTH = 254;

const MIN_NOMINEE_AGE = 18;
const MAX_NOMINEE_AGE = 100;

export function createNomineeDraft(): NomineeDraft {
  return {
    name: '',
    dateOfBirth: null,
    relationship: '',
    pan: '',
    email: '',
    phone: '',
    address: '',
    pincode: '',
  };
}

export function draftFromRecord(record: NomineeRecord): NomineeDraft {
  const iso = record.date_of_birth?.slice(0, 10);
  return {
    name: record.name ?? '',
    dateOfBirth: iso && parseIsoDate(iso) ? iso : null,
    relationship: record.relationship ?? '',
    pan: record.pan ?? '',
    email: record.email_address ?? '',
    phone: record.phone_number ?? '',
    address: record.address ?? '',
    pincode: record.pincode ?? '',
  };
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function subtractYears(date: Date, years: number) {
  const targetYear = date.getFullYear() - years;
  const targetMonth = date.getMonth();
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  return new Date(targetYear, targetMonth, Math.min(date.getDate(), lastDay));
}

export function getNomineeDobRange(today = new Date()) {
  const normalized = startOfDay(today);
  return {
    minDate: subtractYears(normalized, MAX_NOMINEE_AGE),
    maxDate: subtractYears(normalized, MIN_NOMINEE_AGE),
  };
}

export function getNomineeDobError(
  iso: string | null,
  today = new Date(),
): string | undefined {
  if (!iso) return NOMINEE_COPY.DATE_OF_BIRTH_FORMAT;
  const birthDate = parseIsoDate(iso);
  if (!birthDate) return NOMINEE_COPY.DATE_OF_BIRTH_FORMAT;
  const { minDate, maxDate } = getNomineeDobRange(today);
  if (birthDate > maxDate || birthDate < minDate)
    return NOMINEE_COPY.DATE_OF_BIRTH_AGE;
  return undefined;
}

export function validateNominee(draft: NomineeDraft): NomineeErrors {
  const errors: NomineeErrors = {};

  const name = draft.name.trim().replace(/\s+/g, ' ');
  if (
    name.length < NAME_MIN_LENGTH ||
    name.length > NAME_MAX_LENGTH ||
    !NAME_PATTERN.test(name)
  ) {
    errors.name = NOMINEE_COPY.NAME;
  }

  const dobError = getNomineeDobError(draft.dateOfBirth);
  if (dobError) errors.dateOfBirth = dobError;

  if (!RELATIONSHIP_VALUES.has(draft.relationship))
    errors.relationship = NOMINEE_COPY.RELATIONSHIP;

  if (!validatePan(draft.pan.trim())) errors.pan = NOMINEE_COPY.PAN;

  const email = draft.email.trim();
  if (
    email &&
    (!validateEmailAddress(email) || email.length > EMAIL_MAX_LENGTH)
  )
    errors.email = NOMINEE_COPY.EMAIL;

  const phone = draft.phone.trim();
  if (phone && !isValidIndianMobile(phone)) errors.phone = NOMINEE_COPY.PHONE;

  if (draft.address.trim().length > ADDRESS_MAX_LENGTH)
    errors.address = NOMINEE_COPY.ADDRESS;

  if (draft.address.trim() && !/^\d{6}$/.test(draft.pincode.trim()))
    errors.pincode = NOMINEE_COPY.PINCODE;

  return errors;
}

export function toNomineeItem(draft: NomineeDraft, share: number): NomineeItem {
  const nomineeToSave: NomineeItem = {
    name: draft.name.trim().replace(/\s+/g, ' '),
    date_of_birth: draft.dateOfBirth ?? '',
    relationship: draft.relationship,
    allocation_percentage: share,
  };

  const pan = draft.pan.trim().toUpperCase();
  if (pan) nomineeToSave.pan = pan;

  const email = draft.email.trim();
  if (email) nomineeToSave.email_address = email;

  const phone = draft.phone.trim();
  if (phone) nomineeToSave.phone_number = phone;

  const address = draft.address.trim().replace(/\s+/g, ' ');
  if (address) {
    nomineeToSave.address = address;
    nomineeToSave.pincode = draft.pincode.trim();
  }

  return nomineeToSave;
}

export function nomineeDobToDate(iso: string | null): Date | undefined {
  const parsed = iso ? parseIsoDate(iso) : null;
  return parsed ?? undefined;
}

export function dateToNomineeDob(date: Date | null): string | null {
  return date ? toIsoDate(date) : null;
}

export function buildNomineeList({
  records,
  split,
  subjectKey,
  draft,
}: {
  records: NomineeRecord[];
  split: NomineeSplitRow[];
  subjectKey: string;
  draft: NomineeDraft;
}): NomineeItem[] {
  if (splitError(split)) throw new Error('Invalid nominee split');
  return split.map((row) => {
    const share = shareOfRow(split, row.key);
    if (row.key === subjectKey) {
      const existing = records.find((record) => record.id === subjectKey);
      return {
        ...toNomineeItem(draft, share),
        ...(existing && { id: existing.id }),
      };
    }
    const record = records.find((entry) => entry.id === row.key);
    if (!record)
      throw new Error('Nominees changed. Reopen the form before saving.');
    return { ...record, allocation_percentage: share };
  });
}

export function buildNomineeListAfterRemoval(
  records: NomineeRecord[],
  id: string,
): NomineeItem[] {
  const remaining = records.filter((record) => record.id !== id);
  const shares = evenSplit(100, remaining.length);
  return remaining.map((record, index) => ({
    ...record,
    allocation_percentage: shares[index],
  }));
}

export interface NomineeSaveError {
  message: string;
  fieldErrors?: NomineeErrors;
  outcomeUnknown?: boolean;
}

export function isNomineeSaveOutcomeUnknown(cause: unknown): boolean {
  return (
    cause instanceof NetworkError ||
    cause instanceof TimeoutError ||
    (cause instanceof ApiError && (cause.status ?? 0) >= 500)
  );
}

function isErrorObject(
  errorDetails: unknown,
): errorDetails is Record<string, unknown> {
  return (
    errorDetails !== null &&
    typeof errorDetails === 'object' &&
    !Array.isArray(errorDetails)
  );
}

function readFieldErrorMessage(errorMessage: unknown): string | undefined {
  if (typeof errorMessage === 'string') return errorMessage;
  if (Array.isArray(errorMessage)) {
    return errorMessage
      .filter((message) => typeof message === 'string')
      .join(' ');
  }
  return undefined;
}

const SERVER_FIELDS: Record<string, NomineeField> = {
  name: 'name',
  date_of_birth: 'dateOfBirth',
  relationship: 'relationship',
  pan: 'pan',
  email_address: 'email',
  phone_number: 'phone',
  address: 'address',
  pincode: 'pincode',
};

export function readNomineeSaveError(
  cause: unknown,
  subjectIndex: number,
  nomineeNames: string[],
): NomineeSaveError {
  if (isNomineeSaveOutcomeUnknown(cause)) {
    return {
      outcomeUnknown: true,
      message:
        "We couldn't confirm your change. Check the refreshed nominees before trying again.",
    };
  }

  const errorResponse =
    cause instanceof ApiError && isErrorObject(cause.data)
      ? cause.data
      : undefined;
  const httpStatus = cause instanceof ApiError ? cause.status : undefined;
  const fallbackError = {
    message: "We couldn't save your nominees. Please try again.",
  };

  if (httpStatus === 404) {
    return {
      message:
        'Start investing first — a nominee is added to your investment account, and yours is not open yet.',
    };
  }
  if (httpStatus === 400 && typeof errorResponse?.message === 'string') {
    return { message: errorResponse.message };
  }
  if (httpStatus !== 422 || !errorResponse) return fallbackError;

  if (
    Array.isArray(errorResponse.errors) &&
    typeof errorResponse.message === 'string'
  ) {
    return {
      message: `The registrar couldn't accept these details: ${errorResponse.message}`,
    };
  }
  if (!isErrorObject(errorResponse.errors)) return fallbackError;

  const nomineeErrors = errorResponse.errors.nominees;
  if (typeof nomineeErrors === 'string')
    return { message: 'You can have up to 3 nominees.' };
  if (!isErrorObject(nomineeErrors)) return fallbackError;

  const otherNomineeIndex = Object.keys(nomineeErrors).find(
    (index) => /^\d+$/.test(index) && Number(index) !== subjectIndex,
  );
  if (otherNomineeIndex !== undefined) {
    const nomineeName = nomineeNames[Number(otherNomineeIndex)] || 'A nominee';
    return {
      message: `${nomineeName}'s saved details need updating before you can save. Edit ${nomineeName} first.`,
    };
  }

  const subjectErrors = nomineeErrors[String(subjectIndex)];
  if (!isErrorObject(subjectErrors)) return fallbackError;

  const fieldErrors: NomineeErrors = {};
  for (const [serverField, errorDetails] of Object.entries(subjectErrors)) {
    const formField = SERVER_FIELDS[serverField];
    const errorMessage = readFieldErrorMessage(errorDetails);
    if (formField && errorMessage) fieldErrors[formField] = errorMessage;
  }
  if (Object.keys(fieldErrors).length === 0) return fallbackError;
  return { message: 'Check the highlighted details.', fieldErrors };
}
