/**
 * What the field collects. Drives sanitization, keyboard, autofill and
 * capitalization — never the look of the field.
 */
export type TextInputType = 'text' | 'numeric' | 'phone' | 'pan' | 'email';

/**
 * How the field reads. Drives border, background and the tone of the message
 * below it — never what the field accepts.
 */
export type TextInputVariant = 'default' | 'success' | 'error' | 'warning';

export type TextInputKeyboardType =
  'default' | 'numeric' | 'phone-pad' | 'email-address';

export type TextInputAutoCapitalize =
  'none' | 'sentences' | 'words' | 'characters';

function digitsOnly(value: string) {
  return value.replace(/\D/g, '');
}

function sanitizePhone(value: string) {
  const digits = digitsOnly(value);
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits.slice(0, 10);
}

function sanitizePan(value: string) {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
}

export function sanitizeTextInputValue(type: TextInputType, value: string) {
  if (type === 'phone') return sanitizePhone(value);
  if (type === 'numeric') return digitsOnly(value);
  if (type === 'pan') return sanitizePan(value);
  return value;
}

export function getTextInputKeyboardType(
  type: TextInputType,
): TextInputKeyboardType {
  if (type === 'phone') return 'phone-pad';
  if (type === 'numeric') return 'numeric';
  if (type === 'email') return 'email-address';
  return 'default';
}

export function getTextInputAutoCapitalize(
  type: TextInputType,
  autoCapitalize: TextInputAutoCapitalize | undefined,
): TextInputAutoCapitalize {
  if (autoCapitalize) return autoCapitalize;
  if (type === 'pan') return 'characters';
  if (type === 'email') return 'none';
  return 'sentences';
}

export function getTextInputTextContentType(type: TextInputType) {
  if (type === 'phone') return 'telephoneNumber';
  if (type === 'email') return 'emailAddress';
  return undefined;
}

export function getTextInputAutoComplete(type: TextInputType) {
  if (type === 'phone') return 'tel';
  if (type === 'email') return 'email';
  return undefined;
}
