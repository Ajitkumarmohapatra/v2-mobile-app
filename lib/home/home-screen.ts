/**
 * The three states of the root home screen.
 *
 * Home is one route, `/`, and the section on show is a query parameter on it
 * rather than a route of its own. Invest, Borrow and Refer share a header, a
 * bottom nav and a safe-area frame; making each a screen meant three copies of
 * all three and a bottom nav that pushed navigation history every time a user
 * changed their mind.
 *
 * @see {@link HOME_SCREEN_PARAM} for why the parameter is `tab`, not `screen`.
 */
export type HomeScreenKey = 'invest' | 'borrow' | 'refer';

/**
 * Query parameter that carries the section: `/?tab=borrow`.
 *
 * Deliberately not `screen`. React Navigation reserves that key for the name
 * of a nested screen, and Expo Router strips it out of every href-based
 * navigation while building the action payload — `delete payload.params
 * ['screen']` in `getPayloadFromStateRoute`. A parameter called `screen`
 * therefore survives `router.setParams` but is silently dropped by `navigate`,
 * `replace` and `<Redirect>`, which lands every deep link on the default
 * section.
 */
export const HOME_SCREEN_PARAM = 'tab';

/**
 * Read-only alias for the same thing.
 *
 * Only a cold deep link can still carry it — anything routed inside the app
 * has already had it stripped — but honouring it costs one lookup and keeps an
 * externally minted `/?screen=borrow` working.
 */
export const LEGACY_HOME_SCREEN_PARAM = 'screen';

/** Where `/` lands with no parameter — the investment dashboard, as before. */
export const DEFAULT_HOME_SCREEN: HomeScreenKey = 'invest';

export const HOME_SCREEN_KEYS: readonly HomeScreenKey[] = [
  'invest',
  'borrow',
  'refer',
];

/**
 * Aliases kept resolvable, so links minted before the shell existed still land
 * on the section they meant.
 */
const ALIASES: Record<string, HomeScreenKey> = {
  rewards: 'refer',
  referral: 'refer',
  wealth: 'invest',
  lamf: 'borrow',
};

function isHomeScreenKey(value: string): value is HomeScreenKey {
  return (HOME_SCREEN_KEYS as readonly string[]).includes(value);
}

/**
 * Resolve the section a raw query value asks for.
 *
 * Anything unrecognised — absent, misspelt, repeated — resolves to the default
 * rather than redirecting: the shell simply renders Invest, so an unknown value
 * can never bounce the URL and can never loop.
 */
export function parseHomeScreen(
  raw: string | string[] | undefined,
): HomeScreenKey {
  // Expo Router hands back an array when a parameter appears more than once.
  const first = Array.isArray(raw) ? raw[0] : raw;
  const value = first?.trim().toLowerCase();
  if (!value) return DEFAULT_HOME_SCREEN;
  if (isHomeScreenKey(value)) return value;
  return ALIASES[value] ?? DEFAULT_HOME_SCREEN;
}
