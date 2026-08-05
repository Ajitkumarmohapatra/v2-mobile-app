/**
 * ISO (`YYYY-MM-DD`) date handling shared by every screen that collects a date.
 *
 * The API speaks ISO; `DateInput` emits the `DD-MM-YYYY` the user typed. Both
 * directions round-trip through here so no screen invents its own parsing —
 * and a "date" that does not exist (`2024-02-31`) is rejected rather than
 * silently rolled forward the way `new Date()` would.
 */

/** `null` unless `iso` is a real calendar date in `YYYY-MM-DD` form. */
export function parseIsoDate(iso: string): Date | null {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** `DateInput`'s `DD-MM-YYYY` output → ISO, or `null` if it is not a date. */
export function displayDateToIso(value: string): string | null {
  const match = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return parseIsoDate(iso) ? iso : null;
}

/** Trim a stored timestamp back to a date, dropping anything unparseable. */
export function normalizeIsoDate(
  value: string | null | undefined,
): string | null {
  const iso = value?.slice(0, 10);
  return iso && parseIsoDate(iso) ? iso : null;
}

/** True once `value` is a complete `DD-MM-YYYY` the user has finished typing. */
export function isCompleteDisplayDate(value: string): boolean {
  return /^\d{2}-\d{2}-\d{4}$/.test(value);
}
