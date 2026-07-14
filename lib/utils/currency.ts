/** Parse a rupee-formatted string like "₹17,000" into a number. */
export function parseRupees(value: string): number {
  const digits = value.replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
}

/** Format a number into "₹17,000" (Indian grouping). */
export function formatRupees(value: number): string {
  return `₹${value.toLocaleString('en-IN')}`;
}
