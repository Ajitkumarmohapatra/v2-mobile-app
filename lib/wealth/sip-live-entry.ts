export type SipLiveEntry = 'consent' | 'home_carousel';

/** Which order the screen is about. */
export const SIP_LIVE_ORDER_QUERY_PARAM = 'order_id';

/** Which arrival to render. Absent means the end of the consent flow. */
export const SIP_LIVE_ENTRY_QUERY_PARAM = 'from';

/**
 * An untrusted `from` narrowed to an entry this screen knows how to render.
 *
 * Anything unrecognised falls back to `consent`, the variant that offers a way
 * out: a mistyped parameter must not strand the user on a screen with no
 * footer and a back button they may not find.
 */
export function normalizeSipLiveEntry(
  value: string | string[] | undefined,
): SipLiveEntry {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return raw === 'home_carousel' ? 'home_carousel' : 'consent';
}
