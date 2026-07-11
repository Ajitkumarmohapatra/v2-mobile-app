export function sanitizeIFSC(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 11);
}

// Alias for backward compatibility
export const formatIFSC = sanitizeIFSC;

export function isValidIFSC(value: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value);
}

export function parseIFSC(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validateIFSC(value: string): string | null {
  if (!value) return null;

  const cleaned = parseIFSC(value);
  if (cleaned.length === 0) return null;
  if (cleaned.length !== 11) return 'IFSC code must be 11 characters';
  if (!isValidIFSC(cleaned)) return 'Invalid IFSC format (e.g., HDFC0001234)';

  return null;
}
