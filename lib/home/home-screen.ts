export type HomeScreenKey = 'invest' | 'borrow' | 'history' | 'refer';

export const HOME_SCREEN_PARAM = 'tab';

export const LEGACY_HOME_SCREEN_PARAM = 'screen';

export const DEFAULT_HOME_SCREEN: HomeScreenKey = 'invest';

export const HOME_SCREEN_KEYS: readonly HomeScreenKey[] = [
  'invest',
  'borrow',
  'history',
  'refer',
];

/**
 * Older names for a section, still honoured.
 *
 * `activity` is the key History shipped under, so it is carried in every
 * notification deep link and every install that predates the rename. Dropping
 * it would land those users on Invest with no sign anything was redirected.
 */
const ALIASES: Record<string, HomeScreenKey> = {
  rewards: 'refer',
  referral: 'refer',
  wealth: 'invest',
  transactions: 'history',
  activity: 'history',
  acitvity: 'history',
  lamf: 'borrow',
};

function isHomeScreenKey(value: string): value is HomeScreenKey {
  return (HOME_SCREEN_KEYS as readonly string[]).includes(value);
}

/**
 * Whether a name refers to a home section at all.
 *
 * {@link parseHomeScreen} answers "which section", and answers `invest` for
 * anything it does not recognise — deliberately, so an unknown link lands
 * somewhere rather than nowhere. A caller that has to tell "this names a
 * section" from "this names something else entirely" — `/open/refer` versus
 * `/open/wealth/sip/list` — needs the question asked without that fallback.
 */
export function isHomeScreenName(raw: string | undefined): boolean {
  const value = raw?.trim().toLowerCase();
  if (!value) return false;
  return isHomeScreenKey(value) || value in ALIASES;
}

export function parseHomeScreen(
  raw: string | string[] | undefined,
): HomeScreenKey {
  const first = Array.isArray(raw) ? raw[0] : raw;
  const value = first?.trim().toLowerCase();
  if (!value) return DEFAULT_HOME_SCREEN;
  if (isHomeScreenKey(value)) return value;
  return ALIASES[value] ?? DEFAULT_HOME_SCREEN;
}
