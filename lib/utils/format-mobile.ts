/** Display Indian mobile as `+91 93528 12654` for onboarding copy. */
export function formatMobileDisplay(value: string | null | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '').slice(-10);
  if (digits.length === 0) return '+91 ••••• •••••';
  if (digits.length <= 5) return `+91 ${digits}`;
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

/**
 * Format a mobile number to E.164 for CleverTap's `Phone` key.
 * Defaults to India (+91) for bare 10-digit numbers; passes through values that
 * already carry a country code. Returns null when not formattable.
 */
export function formatMobileE164(
  value: string | null | undefined,
): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  if (raw.startsWith('+')) return raw.replace(/\s/g, '');

  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length > 10) return `+${digits}`;
  return null;
}
