import type { Formatter, Sanitizer } from './text-input-types';

/** Composes sanitizers left to right. */
export function pipe(...steps: Sanitizer[]): Sanitizer {
  return (raw: string) => steps.reduce((value, step) => step(value), raw);
}

/**
 * Drops every character outside the allow-list. Length-monotone.
 *
 * `classBody` is the inside of a character class — `"A-Za-z "`, not `"[A-Za-z ]"`.
 */
export function allow(classBody: string): Sanitizer {
  const disallowed = new RegExp(`[^${classBody}]`, 'gu');
  return (raw) => raw.replace(disallowed, '');
}

/** True when the value contains anything outside the allow-list. */
export function hasDisallowed(classBody: string, raw: string): boolean {
  return new RegExp(`[^${classBody}]`, 'u').test(raw);
}

/** Case change only — same length, same order, caret unaffected. */
export const upperCase: Sanitizer = (raw) => raw.toUpperCase();

export const lowerCase: Sanitizer = (raw) => raw.toLowerCase();

export const digitsOnly: Sanitizer = (raw) => raw.replace(/\D/g, '');

/** Newlines and tabs become spaces so a pasted block keeps its word breaks. */
export const flattenWhitespace: Sanitizer = (raw) =>
  raw.replace(/[\r\n\t]+/g, ' ');

/**
 * Collapses interior runs of spaces and drops leading ones, but keeps a single
 * trailing space: the field has to stay typable between two words.
 *
 * This one is length-changing, so it is only safe on values where a run of
 * spaces cannot appear in front of the caret — in practice, applied together
 * with `allow` on a field whose own keypress can only ever add one space.
 */
export const collapseSpacesKeepingTail: Sanitizer = (raw) => {
  const collapsed = raw.replace(/ {2,}/g, ' ').replace(/^ +/, '');
  return collapsed;
};

/** Cuts the tail past `max`. Never touches anything before it. */
export function clamp(max: number): Sanitizer {
  return (raw) => (raw.length > max ? raw.slice(0, max) : raw);
}

/**
 * A pasted Indian mobile keeps its last ten digits rather than its first.
 *
 * `+91 98765 43210` and `919876543210` both mean the same number, and cutting
 * from the front would silently store `9198765432`. Only applied once the
 * digits are long enough to be unambiguous, so typing is untouched.
 */
export const indianMobileDigits: Sanitizer = (raw) => {
  const digits = raw.replace(/\D/g, '');
  if (digits.length > 10 && (digits.startsWith('91') || digits.startsWith('0')))
    return digits.slice(-10);
  return digits.slice(0, 10);
};

/* --------------------------------- formatters ------------------------------ */

/** Trim and collapse runs of whitespace, keeping the characters as typed. */
export const collapseWhitespace: Formatter = (value) =>
  value.trim().replace(/\s+/g, ' ');

/** Trim, collapse, then title-case each word — including after `.`, `'`, `-`. */
export const titleCase: Formatter = (value) =>
  collapseWhitespace(value)
    .toLowerCase()
    .replace(
      /(^|[\s.'-])(\p{Ll})/gu,
      (_match, separator: string, letter: string) =>
        `${separator}${letter.toUpperCase()}`,
    );

export const trim: Formatter = (value) => value.trim();

/** True when sanitizing would drop something the user typed or pasted. */
export function dropsCharacters(sanitize: Sanitizer, raw: string): boolean {
  return sanitize(raw) !== raw;
}
