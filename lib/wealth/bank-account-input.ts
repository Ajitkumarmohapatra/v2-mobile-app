/**
 * Field rules for the add/edit bank account screen.
 *
 * They live here, not in the hook, so one set of allow-lists guards typing,
 * pasting, predictive text and OS autofill alike — every one of those paths
 * lands in `onChangeText`, so sanitizing there is what makes the rules
 * unbypassable — and so they can be exercised without mounting the screen.
 *
 * Each field is an allow-list rather than a block-list: emoji, combining marks
 * and every other multi-byte codepoint fall out for free, which no
 * emoji-range regex can promise as Unicode keeps growing.
 */

export const HOLDER_NAME_MIN_LENGTH = 2;
export const HOLDER_NAME_MAX_LENGTH = 100;
export const ACCOUNT_NUMBER_MIN_LENGTH = 9;
export const ACCOUNT_NUMBER_MAX_LENGTH = 18;
export const IFSC_LENGTH = 11;

/** Core-server's own account-holder rule (`bank-account.constants`). */
export const HOLDER_NAME_REGEX = /^[A-Za-z .'-]+$/;
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const HOLDER_NAME_DISALLOWED = /[^A-Za-z .'-]/g;
const IFSC_DISALLOWED = /[^A-Za-z0-9]/g;
const NON_DIGIT = /\D/g;
const DIGITS_ONLY_REGEX = /^\d+$/;

export const bankInputCopy = {
  holderNameRequired: 'Enter the account holder name',
  holderNameShort: 'Enter the full name as shown in bank records',
  holderNameCharset: 'Use letters, spaces, apostrophes and hyphens only',
  holderNameLong: `Name can be up to ${HOLDER_NAME_MAX_LENGTH} characters`,
  accountNumberRequired: 'Enter your account number',
  accountNumberCharset: 'Account number can contain digits only',
  accountNumberShort: `Account number must be at least ${ACCOUNT_NUMBER_MIN_LENGTH} digits`,
  accountNumberLong: `Account number can be up to ${ACCOUNT_NUMBER_MAX_LENGTH} digits`,
  reAccountNumberRequired: 'Re-enter the account number',
  reAccountNumberMismatch: 'Account numbers do not match',
  ifscRequired: 'Enter the IFSC code',
  ifscCharset: 'IFSC code can contain letters and digits only',
  ifscLength: `IFSC code is ${IFSC_LENGTH} characters`,
  ifscInvalid: 'Enter a valid IFSC code',
} as const;

export interface SanitizedInput {
  /** What the field should now hold. Never longer than the field's max. */
  value: string;
  /**
   * Set when the raw input lost something — a blocked character or an
   * overflowing tail. Shown straight away so a bad paste is visible at the
   * moment it happens rather than at submit.
   */
  error?: string;
}

/**
 * Title-case a typed name the way core-server stores it, without fighting the
 * user mid-word: a trailing space is preserved so the next word can be typed.
 */
export function normalizeHolderName(value: string): string {
  const collapsed = value.replace(/\s+/g, ' ').replace(/^\s/, '');
  const hasTrailingSpace = collapsed.endsWith(' ');
  const normalized = collapsed
    .trim()
    .toLowerCase()
    .replace(
      /(^|[\s.'-])([a-z])/g,
      (_match, separator: string, letter: string) =>
        `${separator}${letter.toUpperCase()}`,
    );
  return hasTrailingSpace && normalized ? `${normalized} ` : normalized;
}

export function sanitizeHolderNameInput(raw: string): SanitizedInput {
  const allowed = raw.replace(HOLDER_NAME_DISALLOWED, '');
  const normalized = normalizeHolderName(allowed);
  const value = normalized.slice(0, HOLDER_NAME_MAX_LENGTH);
  if (allowed !== raw) return { value, error: bankInputCopy.holderNameCharset };
  if (value !== normalized)
    return { value, error: bankInputCopy.holderNameLong };
  return { value };
}

/**
 * Digits only, kept as a string: an account number is an identifier, so
 * leading zeros are part of it and must survive every edit.
 */
export function sanitizeAccountNumberInput(raw: string): SanitizedInput {
  const digits = raw.replace(NON_DIGIT, '');
  const value = digits.slice(0, ACCOUNT_NUMBER_MAX_LENGTH);
  if (digits !== raw)
    return { value, error: bankInputCopy.accountNumberCharset };
  if (value !== digits)
    return { value, error: bankInputCopy.accountNumberLong };
  return { value };
}

/** Lowercase is normalized up, not rejected — people type IFSCs in lowercase. */
export function sanitizeIfscInput(raw: string): SanitizedInput {
  const allowed = raw.replace(IFSC_DISALLOWED, '');
  const upper = allowed.toUpperCase();
  const value = upper.slice(0, IFSC_LENGTH);
  if (allowed !== raw) return { value, error: bankInputCopy.ifscCharset };
  if (value !== upper) return { value, error: bankInputCopy.ifscLength };
  return { value };
}

export function validateHolderName(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return bankInputCopy.holderNameRequired;
  if (!HOLDER_NAME_REGEX.test(trimmed)) return bankInputCopy.holderNameCharset;
  if (trimmed.length < HOLDER_NAME_MIN_LENGTH)
    return bankInputCopy.holderNameShort;
  if (trimmed.length > HOLDER_NAME_MAX_LENGTH)
    return bankInputCopy.holderNameLong;
  return undefined;
}

export function validateAccountNumber(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return bankInputCopy.accountNumberRequired;
  if (!DIGITS_ONLY_REGEX.test(trimmed))
    return bankInputCopy.accountNumberCharset;
  if (trimmed.length < ACCOUNT_NUMBER_MIN_LENGTH)
    return bankInputCopy.accountNumberShort;
  if (trimmed.length > ACCOUNT_NUMBER_MAX_LENGTH)
    return bankInputCopy.accountNumberLong;
  return undefined;
}

/**
 * The confirmation field. While the user is still typing it, a shorter entry
 * is not yet a mismatch — only a prefix that has already diverged is. `final`
 * (blur and submit) drops that grace.
 */
export function validateReAccountNumber(
  accountNumber: string,
  reAccountNumber: string,
  options: { final?: boolean } = {},
): string | undefined {
  const entered = reAccountNumber.trim();
  const target = accountNumber.trim();
  if (!entered)
    return options.final ? bankInputCopy.reAccountNumberRequired : undefined;
  if (!options.final && entered.length < target.length) {
    return target.startsWith(entered)
      ? undefined
      : bankInputCopy.reAccountNumberMismatch;
  }
  return entered === target ? undefined : bankInputCopy.reAccountNumberMismatch;
}

export function validateIfsc(value: string): string | undefined {
  const trimmed = value.trim().toUpperCase();
  if (!trimmed) return bankInputCopy.ifscRequired;
  if (trimmed.length !== IFSC_LENGTH) return bankInputCopy.ifscLength;
  if (!IFSC_REGEX.test(trimmed)) return bankInputCopy.ifscInvalid;
  return undefined;
}
