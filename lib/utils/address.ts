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

/* -------------------------------------------------------------------------- */
/* Three-part entry                                                            */
/* -------------------------------------------------------------------------- */

/**
 * The address screen collects a house/flat number and two address lines purely
 * so the form reads like a postal address — one long free-text box is what
 * users skimp on. The backend contract is untouched: the three parts are
 * joined back into the single `addressLine1` attribute before submission, and
 * nothing new is sent.
 */
export interface AddressParts {
  houseNo: string;
  line1: string;
  line2: string;
}

const ADDRESS_PART_SEPARATOR = ', ';

export const EMPTY_ADDRESS_PARTS: AddressParts = {
  houseNo: '',
  line1: '',
  line2: '',
};

/** The single `addressLine1` value the three inputs stand for. */
export function combineAddressParts(parts: AddressParts): string {
  return [parts.houseNo, parts.line1, parts.line2]
    .map((part) => part.replace(/^[,\s]+/, '').replace(/[,\s]+$/, ''))
    .filter(Boolean)
    .join(ADDRESS_PART_SEPARATOR);
}

/**
 * Seed the three inputs from a stored `addressLine1`.
 *
 * Splitting on the same separator {@link combineAddressParts} joins with makes
 * the round trip lossless: an address this app wrote comes back into the same
 * boxes, and one written elsewhere is split on its own commas rather than being
 * dropped into a single box the user then has to re-key.
 *
 * A value with no comma cannot name its own house number, so it seeds line 1
 * and leaves the house-number box for the user — which is the honest reading,
 * since that box is what the screen is asking for that the old field never did.
 */
export function splitAddressParts(value: string): AddressParts {
  const segments = sanitizeAddressInput(value)
    .split(',')
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (segments.length === 0) return EMPTY_ADDRESS_PARTS;
  if (segments.length === 1) {
    return { houseNo: '', line1: segments[0], line2: '' };
  }
  return {
    houseNo: segments[0],
    line1: segments[1],
    line2: segments.slice(2).join(ADDRESS_PART_SEPARATOR),
  };
}

/**
 * Inline error for the combined address, or null when it is acceptable.
 *
 * The length ceiling is checked before {@link getAddressError}, which
 * normalises — and therefore silently slices — its input: three parts that are
 * each within the limit can still exceed it together, and the user has to be
 * told rather than have the tail cut off on the way to the RTA.
 */
export function getAddressPartsError(parts: AddressParts): string | null {
  const combined = combineAddressParts(parts);
  if (combined.length > ADDRESS_MAX_LENGTH) {
    return `Address must be ${ADDRESS_MAX_LENGTH} characters or fewer`;
  }
  return getAddressError(combined);
}
