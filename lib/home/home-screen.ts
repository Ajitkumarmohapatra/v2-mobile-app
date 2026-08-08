export type HomeScreenKey = 'invest' | 'borrow' | 'activity' | 'refer';

export const HOME_SCREEN_PARAM = 'tab';

export const LEGACY_HOME_SCREEN_PARAM = 'screen';

export const DEFAULT_HOME_SCREEN: HomeScreenKey = 'invest';

export const HOME_SCREEN_KEYS: readonly HomeScreenKey[] = [
  'invest',
  'borrow',
  'activity',
  'refer',
];

const ALIASES: Record<string, HomeScreenKey> = {
  rewards: 'refer',
  referral: 'refer',
  wealth: 'invest',
  transactions: 'activity',
  acitvity: 'activity',
  lamf: 'borrow',
};

function isHomeScreenKey(value: string): value is HomeScreenKey {
  return (HOME_SCREEN_KEYS as readonly string[]).includes(value);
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
