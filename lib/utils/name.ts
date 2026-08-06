/**
 * KYC name input rules — father's, mother's and spouse's name.
 *
 * These go to the RTA verbatim, and the provider accepts letters and spaces
 * only. Anything else (emoji, digits, punctuation, quotes) is stripped on every
 * keystroke rather than at submit, so the user sees exactly what will be sent
 * instead of having characters vanish later.
 *
 * Mirrors V1's `sanitizeName` / `sanitizeNameInput`.
 */

/** Trim, collapse runs of whitespace, then title-case each word. */
export function capitalizeName(value: string | null | undefined): string {
  return (typeof value === 'string' ? value : '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(
      /(^|[\s.'-])([a-z])/g,
      (_, separator: string, letter: string) =>
        `${separator}${letter.toUpperCase()}`,
    );
}

/** Canonical value to submit: letters and single spaces, title-cased. */
export function sanitizeName(text: string): string {
  return capitalizeName(text.replace(/[^a-zA-Z ]/g, ''));
}

/**
 * Per-keystroke variant. Same rules, except one trailing space survives — the
 * field has to stay typable between two words.
 */
export function sanitizeNameInput(text: string): string {
  const sanitized = text.replace(/[^a-zA-Z ]/g, '').replace(/ {2,}/g, ' ');
  const hasTrailingSpace = sanitized.endsWith(' ');
  const normalized = sanitizeName(sanitized);
  return hasTrailingSpace && normalized ? `${normalized} ` : normalized;
}

/** True when the value is letters separated by single spaces, and non-empty. */
export function isValidName(value: string): boolean {
  return /^[a-zA-Z]+(?: [a-zA-Z]+)*$/.test(value.trim());
}
