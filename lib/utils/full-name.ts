/** Parts of a full name, matching the `firstName`/`middleName`/`lastName` DTO. */
export interface FullNameParts {
  firstName: string;
  middleName?: string;
  lastName?: string;
}

/** Collapse runs of whitespace and trim, keeping the characters as typed. */
export function normalizeFullName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/**
 * Split a full name into first / middle / last.
 *
 * Only the first name is required — a legal name can be a single word, and
 * names contain characters no regex should be policing. Everything between the
 * first and last word becomes the middle name.
 */
export function splitFullName(value: string): FullNameParts {
  const words = normalizeFullName(value).split(' ').filter(Boolean);

  if (words.length === 0) return { firstName: '' };
  if (words.length === 1) return { firstName: words[0] };
  if (words.length === 2) return { firstName: words[0], lastName: words[1] };

  return {
    firstName: words[0],
    middleName: words.slice(1, -1).join(' '),
    lastName: words[words.length - 1],
  };
}

/** A name is usable once it has at least one non-whitespace word. */
export function hasFirstName(value: string): boolean {
  return splitFullName(value).firstName.length > 0;
}
