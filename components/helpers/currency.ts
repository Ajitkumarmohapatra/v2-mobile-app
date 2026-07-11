export function sanitizeCurrency(value: string): string {
  // Remove everything except digits
  return value.replace(/[^\d]/g, '');
}

export function formatINRCurrency(
  value: string | number,
  withSymbol = false,
): string {
  if (!value && value !== 0) return '';

  // Parse the raw numeric value
  const num = Number(value);
  if (isNaN(num)) return '';

  const formatted = num.toLocaleString('en-IN');
  return withSymbol ? `₹ ${formatted}` : formatted;
}

export function parseCurrency(value: string): string {
  // Remove formatting (commas, currency symbol, spaces)
  return value.replace(/[₹,\s]/g, '');
}

export function validateCurrency(
  value: string,
  options?: { minValue?: number; maxValue?: number },
): string | null {
  if (!value) return null;

  const num = Number(value);
  if (isNaN(num)) return 'Invalid amount';

  if (options?.minValue !== undefined && num < options.minValue) {
    return `Minimum amount is ₹${options.minValue.toLocaleString('en-IN')}`;
  }
  if (options?.maxValue !== undefined && num > options.maxValue) {
    return `Maximum amount is ₹${options.maxValue.toLocaleString('en-IN')}`;
  }

  return null;
}
