/** Stable identity for the flat API payloads latched after a successful write. */
export function stablePayloadKey(payload: object): string {
  return JSON.stringify(
    Object.entries(payload).sort(([left], [right]) =>
      left.localeCompare(right),
    ),
  );
}
