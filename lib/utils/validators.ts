import { z } from 'zod';

/**
 * Shared zod schemas / validators. Add request and response schemas next to the
 * api service that uses them; keep only cross-cutting primitives here.
 */

export const phoneSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number');

export const emailSchema = z.string().email('Enter a valid email');

export const panSchema = z
  .string()
  .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Enter a valid PAN');

export function safeParse<T>(schema: z.ZodType<T>, value: unknown) {
  return schema.safeParse(value);
}
