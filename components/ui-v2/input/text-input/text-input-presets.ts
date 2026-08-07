import {
  allow,
  clamp,
  collapseSpacesKeepingTail,
  collapseWhitespace,
  digitsOnly,
  flattenWhitespace,
  hasDisallowed,
  indianMobileDigits,
  pipe,
  titleCase,
  trim,
  upperCase,
} from './text-input-sanitizers';
import type {
  FieldStatus,
  TextInputPreset,
  TextInputVariant,
} from './text-input-types';
import {
  emailValidator,
  exactLengthValidator,
  maxLengthValidator,
  minLengthValidator,
  mobileValidator,
  panCompletionValidator,
  panStructureValidator,
  patternValidator,
} from './text-input-validators';

const ACCOUNT_NUMBER_MIN = 9;
const ACCOUNT_NUMBER_MAX = 18;
const IFSC_LENGTH = 11;
const PINCODE_LENGTH = 6;
const AADHAAR_LAST_FOUR_LENGTH = 4;
const PAN_LENGTH = 10;
const HOLDER_NAME_MAX = 100;
const ADDRESS_MAX = 100;
const ADDRESS_MIN = 10;

/** Mirrors `lib/wealth/bank-account-input`, which owns the submit-time rule. */
const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PINCODE_PATTERN = /^[1-9]\d{5}$/;

/** Reached when the value is either nothing or everything it needs to be. */
function lengthCompleteness(exact: number) {
  return (value: string): Exclude<FieldStatus, 'invalid'> => {
    if (!value) return 'empty';
    return value.length === exact ? 'valid' : 'incomplete';
  };
}

function rangeCompleteness(min: number) {
  return (value: string): Exclude<FieldStatus, 'invalid'> => {
    if (!value) return 'empty';
    return value.length >= min ? 'valid' : 'incomplete';
  };
}

function textCompleteness(value: string): Exclude<FieldStatus, 'invalid'> {
  return value.trim() ? 'valid' : 'empty';
}

const textPreset: TextInputPreset = {
  completeness: textCompleteness,
  keyboard: {
    keyboardType: 'default',
    autoCapitalize: 'sentences',
  },
};

/**
 * A legal name, taken exactly as the user's Aadhaar spells it.
 *
 * Deliberately unfiltered: names carry diacritics, and an allow-list here would
 * quietly delete characters out of somebody's actual name. Whitespace is tidied
 * on blur only, so typing between two words is never fought.
 */
const fullNamePreset: TextInputPreset = {
  format: collapseWhitespace,
  completeness: textCompleteness,
  keyboard: {
    keyboardType: 'default',
    autoCapitalize: 'words',
    autoComplete: 'name',
    textContentType: 'name',
    autoCorrect: false,
  },
};

/**
 * A name that goes to the RTA verbatim, where the provider accepts letters and
 * spaces only. Title-casing waits for blur — applied per keystroke it would
 * rewrite text in front of the caret on every character.
 */
const kycNamePreset: TextInputPreset = {
  sanitize: pipe(allow('A-Za-z '), collapseSpacesKeepingTail),
  format: titleCase,
  completeness: textCompleteness,
  charsetMessage: 'Use letters and spaces only',
  charsetTest: (raw) => hasDisallowed('A-Za-z ', raw),
  keyboard: {
    keyboardType: 'default',
    autoCapitalize: 'words',
    autoCorrect: false,
  },
};

/** Core-server's own account-holder rule (`bank-account.constants`). */
const holderNamePreset: TextInputPreset = {
  sanitize: pipe(
    allow("A-Za-z .'-"),
    collapseSpacesKeepingTail,
    clamp(HOLDER_NAME_MAX),
  ),
  format: titleCase,
  completeness: rangeCompleteness(2),
  requiredMessage: 'Enter the account holder name',
  charsetMessage: 'Use letters, spaces, apostrophes and hyphens only',
  charsetTest: (raw) => hasDisallowed("A-Za-z .'-", raw),
  validators: [
    minLengthValidator(2, 'Enter the full name as shown in bank records'),
    maxLengthValidator(
      HOLDER_NAME_MAX,
      `Name can be up to ${HOLDER_NAME_MAX} characters`,
    ),
  ],
  keyboard: {
    keyboardType: 'default',
    autoCapitalize: 'words',
    autoComplete: 'name',
    autoCorrect: false,
  },
};

const emailPreset: TextInputPreset = {
  // Spaces are the only thing stripped: an address is otherwise free-form, and
  // an allow-list here would break perfectly legal local parts.
  sanitize: (raw) => raw.replace(/\s+/g, ''),
  format: trim,
  completeness: (value) => (value ? 'incomplete' : 'empty'),
  requiredMessage: 'Enter your email address',
  validators: [emailValidator()],
  keyboard: {
    keyboardType: 'email-address',
    autoCapitalize: 'none',
    autoComplete: 'email',
    textContentType: 'emailAddress',
    autoCorrect: false,
    spellCheck: false,
  },
};

const mobilePreset: TextInputPreset = {
  sanitize: indianMobileDigits,
  completeness: lengthCompleteness(10),
  requiredMessage: 'Enter your mobile number',
  validators: [mobileValidator()],
  keyboard: {
    keyboardType: 'phone-pad',
    autoCapitalize: 'none',
    autoComplete: 'tel',
    textContentType: 'telephoneNumber',
    autoCorrect: false,
  },
};

const panPreset: TextInputPreset = {
  sanitize: pipe(upperCase, allow('A-Z0-9'), clamp(PAN_LENGTH)),
  completeness: lengthCompleteness(PAN_LENGTH),
  requiredMessage: 'Enter your PAN',
  charsetMessage: 'PAN is 10 letters and digits',
  charsetTest: (raw) => hasDisallowed('A-Z0-9', raw.toUpperCase()),
  validators: [panStructureValidator(), panCompletionValidator()],
  keyboard: {
    keyboardType: 'default',
    autoCapitalize: 'characters',
    autoCorrect: false,
    spellCheck: false,
  },
};

const ifscPreset: TextInputPreset = {
  sanitize: pipe(upperCase, allow('A-Z0-9'), clamp(IFSC_LENGTH)),
  completeness: lengthCompleteness(IFSC_LENGTH),
  requiredMessage: 'Enter the IFSC code',
  charsetMessage: 'IFSC code can contain letters and digits only',
  charsetTest: (raw) => hasDisallowed('A-Z0-9', raw.toUpperCase()),
  validators: [
    exactLengthValidator(IFSC_LENGTH, `IFSC code is ${IFSC_LENGTH} characters`),
    patternValidator(IFSC_PATTERN, 'Enter a valid IFSC code'),
  ],
  keyboard: {
    keyboardType: 'default',
    autoCapitalize: 'characters',
    autoCorrect: false,
    spellCheck: false,
  },
};

/**
 * Kept as a string, never a number: an account number is an identifier, so
 * leading zeros are part of it and must survive every edit.
 */
const accountNumberPreset: TextInputPreset = {
  sanitize: pipe(digitsOnly, clamp(ACCOUNT_NUMBER_MAX)),
  completeness: rangeCompleteness(ACCOUNT_NUMBER_MIN),
  requiredMessage: 'Enter your account number',
  charsetMessage: 'Account number can contain digits only',
  charsetTest: (raw) => /\D/.test(raw),
  validators: [
    minLengthValidator(
      ACCOUNT_NUMBER_MIN,
      `Account number must be at least ${ACCOUNT_NUMBER_MIN} digits`,
    ),
  ],
  keyboard: {
    keyboardType: 'number-pad',
    autoCapitalize: 'none',
    autoCorrect: false,
  },
};

const pincodePreset: TextInputPreset = {
  sanitize: pipe(digitsOnly, clamp(PINCODE_LENGTH)),
  completeness: lengthCompleteness(PINCODE_LENGTH),
  requiredMessage: 'Enter your pin code',
  validators: [
    exactLengthValidator(PINCODE_LENGTH, 'Pin code is 6 digits'),
    patternValidator(PINCODE_PATTERN, 'Enter a valid pin code'),
  ],
  keyboard: {
    keyboardType: 'number-pad',
    autoCapitalize: 'none',
    autoComplete: 'postal-code',
    textContentType: 'postalCode',
    autoCorrect: false,
  },
};

const aadhaarLastFourPreset: TextInputPreset = {
  sanitize: pipe(digitsOnly, clamp(AADHAAR_LAST_FOUR_LENGTH)),
  completeness: lengthCompleteness(AADHAAR_LAST_FOUR_LENGTH),
  validators: [
    exactLengthValidator(
      AADHAAR_LAST_FOUR_LENGTH,
      'Enter the last 4 digits of your Aadhaar',
    ),
  ],
  keyboard: {
    keyboardType: 'number-pad',
    autoCapitalize: 'none',
    autoCorrect: false,
  },
};

/**
 * The KYC address line. Narrower than the provider's own ceiling on purpose,
 * so nothing is silently cut downstream by FP's `slice(0, 110)`.
 */
const addressPreset: TextInputPreset = {
  sanitize: pipe(
    flattenWhitespace,
    allow('a-zA-Z0-9 ,/-'),
    collapseSpacesKeepingTail,
    clamp(ADDRESS_MAX),
  ),
  format: trim,
  completeness: rangeCompleteness(ADDRESS_MIN),
  requiredMessage: 'Enter your address',
  charsetMessage:
    'Only letters, numbers, spaces, hyphens, commas and / are allowed',
  charsetTest: (raw) => hasDisallowed('a-zA-Z0-9 ,/-', flattenWhitespace(raw)),
  validators: [
    minLengthValidator(
      ADDRESS_MIN,
      `Address must be at least ${ADDRESS_MIN} characters`,
    ),
  ],
  keyboard: {
    keyboardType: 'default',
    autoCapitalize: 'words',
    autoComplete: 'street-address',
    multiline: true,
  },
};

const numericPreset: TextInputPreset = {
  sanitize: digitsOnly,
  completeness: (value) => (value ? 'valid' : 'empty'),
  keyboard: {
    keyboardType: 'number-pad',
    autoCapitalize: 'none',
    autoCorrect: false,
  },
};

/** Referral and promo codes: uppercase alphanumeric, length set by the screen. */
const codePreset: TextInputPreset = {
  sanitize: pipe(upperCase, allow('A-Z0-9')),
  completeness: (value) => (value ? 'valid' : 'empty'),
  keyboard: {
    keyboardType: 'default',
    autoCapitalize: 'characters',
    autoCorrect: false,
    spellCheck: false,
  },
};

const PRESETS: Record<TextInputVariant, TextInputPreset> = {
  text: textPreset,
  fullName: fullNamePreset,
  kycName: kycNamePreset,
  holderName: holderNamePreset,
  email: emailPreset,
  mobile: mobilePreset,
  pan: panPreset,
  ifsc: ifscPreset,
  accountNumber: accountNumberPreset,
  pincode: pincodePreset,
  aadhaarLastFour: aadhaarLastFourPreset,
  address: addressPreset,
  numeric: numericPreset,
  code: codePreset,
};

export function getTextInputPreset(
  variant: TextInputVariant = 'text',
): TextInputPreset {
  return PRESETS[variant] ?? textPreset;
}

export const TEXT_INPUT_LIMITS = {
  accountNumberMin: ACCOUNT_NUMBER_MIN,
  accountNumberMax: ACCOUNT_NUMBER_MAX,
  ifscLength: IFSC_LENGTH,
  pincodeLength: PINCODE_LENGTH,
  aadhaarLastFourLength: AADHAAR_LAST_FOUR_LENGTH,
  panLength: PAN_LENGTH,
  holderNameMax: HOLDER_NAME_MAX,
  addressMax: ADDRESS_MAX,
  addressMin: ADDRESS_MIN,
} as const;
