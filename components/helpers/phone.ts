export function sanitizePhone(value: string): string {
  return value.replace(/\D/g, '').slice(0, 10);
}

export function isValidIndianPhone(value: string): boolean {
  return /^[6-9]\d{9}$/.test(value);
}

export function formatPhoneReadable(value: string): string {
  if (!value) return '';
  // Format as XXX XXX XXXX
  const digits = value.replace(/\D/g, '');
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 10)}`;
}

export function parsePhone(value: string): string {
  // Remove all non-digits
  return value.replace(/\D/g, '');
}

export function validatePhone(value: string): string | null {
  if (!value) return null;

  const digits = value.replace(/\D/g, '');
  if (digits.length === 0) return null;
  if (digits.length !== 10) return 'Phone number must be 10 digits';
  if (!isValidIndianPhone(digits)) return 'Invalid Indian phone number';

  return null;
}
