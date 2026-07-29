/**
 * Address (`addressLine1`) input rules for the KYC "Your details" step.
 *
 * Backend chain:
 *   `PATCH /users/:id` → `UpdateUserDto.addressLine1` (`@IsString`, no length)
 *   → `users.address_line1` (varchar)
 *   → FP KYC `buildAddressPayload`:
 *     `line1: user.addressLine1.trim().slice(0, FP_ADDRESS_LINE1_MAX_LENGTH)`
 *
 * That `.slice(0, 110)` is the provider ceiling. Product validation is stricter:
 * the app accepts at most 100 characters, so nothing is silently cut downstream.
 *
 * The product allowlist below is intentionally narrower than the provider
 * ceiling: only alphanumeric characters, spaces, hyphens, commas and slashes.
 */

/** Product limit. Must remain within the provider's 110-character ceiling. */
export const ADDRESS_MAX_LENGTH = 100;

/** V1 `validateAddress` minimum. A full postal address is never shorter. */
export const ADDRESS_MIN_LENGTH = 10;

/** Longest run of one repeated character before it reads as keyboard mashing. */
const MAX_REPEATED_CHARS = 4;

/** Exact product allowlist: letters, digits, space, hyphen, comma, and slash. */
const DISALLOWED_CHARS = /[^a-zA-Z0-9 ,/-]/g;
// Separate non-global copy: `.test()` on a /g regex is stateful via lastIndex
// and would alternate true/false across calls.
const DISALLOWED_CHARS_TEST = /[^a-zA-Z0-9 ,/-]/;

const HAS_ALPHANUMERIC = /[a-zA-Z0-9]/;

/**
 * Strip characters the KYC provider does not accept — emoji, quotes, symbols,
 * and any other non-address punctuation.
 *
 * Newlines and tabs become spaces rather than being deleted, so a pasted
 * multi-line address keeps its word boundaries instead of running together.
 * Interior runs of whitespace are collapsed, but a single trailing space is
 * preserved so the field stays typable.
 *
 * This mirrors V1, which sanitises on every keystroke.
 */
export function sanitizeAddressInput(value: string): string {
  const flattened = value.replace(/[\r\n\t]+/g, ' ');
  const allowed = flattened.replace(DISALLOWED_CHARS, '');
  const collapsed = allowed.replace(/ {2,}/g, ' ');
  // Leading spaces never carry meaning; trailing one is left for typing.
  return collapsed.replace(/^ +/, '').slice(0, ADDRESS_MAX_LENGTH);
}

/** Canonical value to submit: sanitised and fully trimmed. */
export function normalizeAddress(value: string): string {
  return sanitizeAddressInput(value).trim();
}

function hasExcessiveRepeats(value: string): boolean {
  let run = 1;
  for (let i = 1; i < value.length; i++) {
    const current = value[i];
    if (current === ' ') {
      run = 1;
      continue;
    }
    run = current === value[i - 1] ? run + 1 : 1;
    if (run > MAX_REPEATED_CHARS) return true;
  }
  return false;
}

/**
 * Inline error for the current value, or null when it is acceptable.
 *
 * Returns a message only for a value the user has actually committed to —
 * callers gate on touched/blur so the field does not turn red mid-typing.
 */
export function getAddressError(value: string): string | null {
  const trimmed = normalizeAddress(value);

  if (!trimmed) return 'Enter your address';

  if (!HAS_ALPHANUMERIC.test(trimmed)) {
    return 'Address must include letters or numbers';
  }

  if (trimmed.length < ADDRESS_MIN_LENGTH) {
    return `Address must be at least ${ADDRESS_MIN_LENGTH} characters`;
  }

  if (hasExcessiveRepeats(trimmed)) {
    return 'Address looks repetitive. Enter your full address';
  }

  return null;
}

export function isAddressValid(value: string): boolean {
  return getAddressError(value) === null;
}

/**
 * True when sanitising would drop something, i.e. the user typed or pasted a
 * character the KYC provider cannot accept. Used to explain the removal rather
 * than letting characters vanish with no feedback.
 */
export function hasUnsupportedAddressChars(value: string): boolean {
  return DISALLOWED_CHARS_TEST.test(value.replace(/[\r\n\t]+/g, ' '));
}
