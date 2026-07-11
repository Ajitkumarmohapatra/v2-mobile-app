export function sanitizePAN(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
}

// Alias for backward compatibility
export const formatPAN = sanitizePAN;

export function isValidPAN(value: string): boolean {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value);
}

export function parsePAN(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validatePAN(value: string): string | null {
  if (!value) return null;

  const cleaned = parsePAN(value);
  if (cleaned.length === 0) return null;
  if (cleaned.length !== 10) return 'PAN must be 10 characters';
  if (!isValidPAN(cleaned)) return 'Invalid PAN format (e.g., ABCDE1234F)';

  return null;
}
