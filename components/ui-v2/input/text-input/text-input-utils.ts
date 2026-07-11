export type TextInputVariant = 'text' | 'numeric' | 'phone' | 'pan' | 'email';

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

export function sanitizeTextInputValue(
  variant: TextInputVariant,
  value: string,
) {
  if (variant === 'phone') return sanitizePhone(value);
  if (variant === 'numeric') return digitsOnly(value);
  if (variant === 'pan') return sanitizePan(value);
  return value;
}

export function getTextInputKeyboardType(
  variant: TextInputVariant,
): TextInputKeyboardType {
  if (variant === 'phone') return 'phone-pad';
  if (variant === 'numeric') return 'numeric';
  if (variant === 'email') return 'email-address';
  return 'default';
}

export function getTextInputAutoCapitalize(
  variant: TextInputVariant,
  autoCapitalize: TextInputAutoCapitalize | undefined,
): TextInputAutoCapitalize {
  if (autoCapitalize) return autoCapitalize;
  if (variant === 'pan') return 'characters';
  if (variant === 'email') return 'none';
  return 'sentences';
}

export function getTextInputTextContentType(variant: TextInputVariant) {
  if (variant === 'phone') return 'telephoneNumber';
  if (variant === 'email') return 'emailAddress';
  return undefined;
}

export function getTextInputAutoComplete(variant: TextInputVariant) {
  if (variant === 'phone') return 'tel';
  if (variant === 'email') return 'email';
  return undefined;
}
