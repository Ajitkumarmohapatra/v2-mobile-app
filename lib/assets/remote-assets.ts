/**
 * Remote asset resolution.
 *
 * Every hosted image the app renders lives on the CDN described by
 * `https://assets.blinkmoney.in/mobile-app/manifest.json`. Paths are declared
 * here as enums so a URL is never hand-typed at a call site, and so a renamed
 * asset breaks at compile time rather than as a blank image on a user's screen.
 */

export const REMOTE_ASSET_BASE = 'https://assets.blinkmoney.in/mobile-app';

/** Manifest slugs for AMC (fund house) logos, `images/amc/<slug>_blinkmoney.png`. */
export enum AmcLogo {
  Aditya = 'aditya',
  Axis = 'axis',
  Bajaj = 'bajaj',
  Bandhan = 'bandhan',
  BarodaBnpParibas = 'barodabnpparibasmutualfund',
  Canara = 'canara',
  Capitalmind = 'capitalmind',
  Choice = 'choice',
  Dsp = 'dsp',
  Edelweiss = 'edelweiss',
  Franklin = 'franklin',
  Hdfc = 'hdfc',
  Helios = 'helios',
  Hsbc = 'hsbc',
  Icici = 'icici',
  Indiabulls = 'indiabulls',
  Invesco = 'invesco',
  Iti = 'iti',
  JioBlackrock = 'jioblackrock',
  Jm = 'jm',
  Kotak = 'kotak',
  Lic = 'lic',
  Mahindra = 'mahindra',
  Mirae = 'mirae',
  Motilal = 'motilal',
  Navi = 'navi',
  Nippon = 'nippon',
  Nj = 'nj',
  Pgim = 'pgim',
  Ppfas = 'ppfas',
  Quant = 'quant',
  Quantum = 'quantum',
  Samco = 'samco',
  Sbi = 'sbi',
  Shriram = 'shriram',
  Sundaram = 'sundaram',
  Tata = 'tata',
  Taurus = 'taurus',
  Trust = 'trust',
  Unifi = 'unifi',
  Union = 'union',
  Uti = 'uti',
  Whiteoak = 'whiteoak',
  Zerodha = 'zerodha',
  Abakkus = 'abakkus',
  ThreeSixty = '360',
  BankOfIndia = 'bank',
}

/** Non-AMC manifest images, keyed by their manifest path. */
export enum RemoteImage {
  Digilocker = 'images/common/digilocker.png',
  WealthCube = 'images/common/wealth-cube.png',
  BorrowBanner = 'images/banner/borrow-page-bg-banner.png',
}

/** Absolute URL for any manifest path. */
export function remoteAssetUrl(path: string): string {
  return `${REMOTE_ASSET_BASE}/${path.replace(/^\/+/, '')}`;
}

export function remoteImageSource(image: RemoteImage): { uri: string } {
  return { uri: remoteAssetUrl(image) };
}

export function amcLogoUrl(logo: AmcLogo): string {
  return remoteAssetUrl(`images/amc/${logo}_blinkmoney.png`);
}

export function amcLogoSource(logo: AmcLogo): { uri: string } {
  return { uri: amcLogoUrl(logo) };
}

/**
 * Slugs too short or too generic to match on their own — "trust" appears in
 * marketing copy, "360" and "nj" collide with numbers and initials in fund
 * names. They resolve only from an exact word match.
 */
const WORD_MATCH_ONLY = new Set<string>([
  AmcLogo.ThreeSixty,
  AmcLogo.Nj,
  AmcLogo.Jm,
  AmcLogo.Iti,
  AmcLogo.Trust,
  AmcLogo.Navi,
  AmcLogo.BankOfIndia,
]);

/**
 * "Bank" appears inside plenty of other houses' names, so it may only win once
 * every real AMC token has been ruled out.
 */
const LAST_RESORT = new Set<string>([AmcLogo.BankOfIndia]);

/** Fund-house names that do not contain their own manifest slug. */
const NAME_ALIASES: readonly (readonly [RegExp, AmcLogo])[] = [
  [/parag\s*parikh/i, AmcLogo.Ppfas],
  [/jio\s*blackrock|blackrock/i, AmcLogo.JioBlackrock],
  [/baroda|bnp\s*paribas/i, AmcLogo.BarodaBnpParibas],
  [/birla|absl/i, AmcLogo.Aditya],
  [/reliance\s*(nippon|mutual)/i, AmcLogo.Nippon],
  [/prudential/i, AmcLogo.Icici],
  [/white\s*oak/i, AmcLogo.Whiteoak],
  [/360\s*one/i, AmcLogo.ThreeSixty],
];

const ALL_LOGOS = Object.values(AmcLogo);

/**
 * Best-effort fund-house → logo lookup for names the backend sends as free
 * text ("ICICI Prudential Mutual Fund", "HDFC AMC"). Returns null when nothing
 * matches confidently — the caller renders no logo rather than the wrong one.
 */
export function resolveAmcLogo(
  fundHouse: string | null | undefined,
): AmcLogo | null {
  const name = fundHouse?.trim();
  if (!name) return null;

  for (const [pattern, logo] of NAME_ALIASES) {
    if (pattern.test(name)) return logo;
  }

  const tokens = name
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter(Boolean);
  const compact = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const candidates = ALL_LOGOS.filter((slug) => !LAST_RESORT.has(slug));

  // Leftmost token wins: a fund house leads with its own brand, so "Kotak
  // Mahindra" is Kotak — not Mahindra, whose slug merely happens to be longer.
  let best: { slug: AmcLogo; position: number } | null = null;
  for (const slug of candidates) {
    const position = tokens.indexOf(slug);
    if (position < 0) continue;
    if (
      !best ||
      position < best.position ||
      (position === best.position && slug.length > best.slug.length)
    ) {
      best = { slug, position };
    }
  }
  if (best) return best.slug;

  // Fall back to substring matching for names written without separators.
  // Longest slug first: "quantum" must win over "quant" on "QuantumAMC".
  const bySpecificity = [...candidates].sort((a, b) => b.length - a.length);
  for (const slug of bySpecificity) {
    if (
      !WORD_MATCH_ONLY.has(slug) &&
      slug.length >= 4 &&
      compact.includes(slug)
    ) {
      return slug;
    }
  }

  for (const slug of LAST_RESORT) {
    if (tokens.includes(slug)) return slug as AmcLogo;
  }

  return null;
}

/** Resolved logo source for a fund house, or null when unknown. */
export function resolveAmcLogoSource(
  fundHouse: string | null | undefined,
): { uri: string } | null {
  const logo = resolveAmcLogo(fundHouse);
  return logo ? amcLogoSource(logo) : null;
}
