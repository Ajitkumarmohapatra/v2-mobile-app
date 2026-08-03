import { z } from 'zod';

/**
 * Shared zod schemas / validators. Add request and response schemas next to the
 * api service that uses them; keep only cross-cutting primitives here.
 */

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
/** Every prefix of a valid PAN: letters → digits → letter, positionally. */
const PAN_PREFIX_REGEX =
  /^([A-Z]{0,5}|[A-Z]{5}[0-9]{0,4}|[A-Z]{5}[0-9]{4}[A-Z])$/;

export const phoneSchema = z
  .string()
  .regex(INDIAN_MOBILE_REGEX, 'Enter a valid 10-digit mobile number');

export const emailSchema = z.string().email('Enter a valid email');

export const panSchema = z.string().regex(PAN_REGEX, 'Enter a valid PAN');

export function isValidIndianMobile(digits: string): boolean {
  return INDIAN_MOBILE_REGEX.test(digits);
}

export function validateEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Indian PAN: 5 letters + 4 digits + 1 letter (e.g. ABCDE1234F). */
export function validatePan(value: string): boolean {
  return PAN_REGEX.test(value.trim().toUpperCase());
}

/**
 * True while the partially-typed value can still become a valid PAN. Use for
 * per-keystroke feedback; `validatePan` only passes on the complete 10 chars.
 */
export function isPartialPan(value: string): boolean {
  return PAN_PREFIX_REGEX.test(value.trim().toUpperCase());
}

export function sanitizePan(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
}

export function safeParse<T>(schema: z.ZodType<T>, value: unknown) {
  return schema.safeParse(value);
}
