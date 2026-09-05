/**
 * Compare dotted numeric releases, treating missing segments as zero.
 * Return null for unreadable versions so malformed Remote Config cannot
 * trigger an update prompt.
 */
export function compareAppVersions(a: string, b: string): number | null {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left || !right) return null;

  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  return 0;
}

function parseVersion(value: string): number[] | null {
  const version = value.trim();
  if (!/^\d+(\.\d+)*$/.test(version)) return null;

  const segments = version.split('.').map(Number);
  return segments.every(Number.isSafeInteger) ? segments : null;
}

export function isBelowMinimumVersion(
  current: string,
  minimum: string,
): boolean {
  return compareAppVersions(current, minimum) === -1;
}
