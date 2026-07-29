/**
 * Bank logo resolution.
 *
 * Every bank mark the app renders is served from the CDN manifest under
 * `images/bank/<ifsc-prefix>/<variant>.<format>`, where the directory is the
 * lowercased four-letter IFSC bank code ("hdfc", "utib"). Nothing is bundled,
 * so adding a bank is a CDN upload plus one enum member here.
 *
 * Callers resolve through `resolveBankLogoSource` rather than building URLs by
 * hand: the backend sends bank identity as an IFSC on some screens and as free
 * text ("Axis Bank Ltd.") on others, and both must land on the same asset.
 */

import { remoteAssetUrl } from './remote-assets';

/** Lowercased IFSC bank code — the manifest directory for each bank. */
export enum BankLogoCode {
  AirtelPayments = 'airp',
  AuSmallFinance = 'aubl',
  BankOfBaroda = 'barb',
  Bandhan = 'bdbl',
  BankOfIndia = 'bkid',
  CentralBankOfIndia = 'cbin',
  CityUnion = 'ciub',
  Canara = 'cnrb',
  Csb = 'csbk',
  Dcb = 'dcbl',
  Dhanalakshmi = 'dlxb',
  Esaf = 'esmf',
  Federal = 'fdrl',
  Fino = 'fino',
  Hdfc = 'hdfc',
  Idbi = 'ibkl',
  Icici = 'icic',
  IdfcFirst = 'idfb',
  IndianBank = 'idib',
  IndusInd = 'indb',
  IndianOverseas = 'ioba',
  JammuAndKashmir = 'jaka',
  JioPayments = 'jiop',
  Karnataka = 'karb',
  Kotak = 'kkbk',
  KarurVysya = 'kvbl',
  BankOfMaharashtra = 'mahb',
  Nainital = 'ntbl',
  PunjabAndSind = 'psib',
  PunjabNational = 'punb',
  Paytm = 'pytm',
  Rbl = 'ratn',
  Sbi = 'sbin',
  StandardChartered = 'scbl',
  SouthIndian = 'sibl',
  TamilnadMercantile = 'tmbl',
  UnionBankOfIndia = 'ubin',
  Uco = 'ucba',
  Ujjivan = 'ujvn',
  Axis = 'utib',
  Yes = 'yesb',
}

/**
 * `symbol` is the square mark for avatars and list rows; `logo` is the full
 * horizontal wordmark, for headers and wide cards.
 */
export type BankLogoVariant = 'symbol' | 'logo';

/** PNG renders through `<Image>`; SVG needs react-native-svg's `SvgUri`. */
export type BankLogoFormat = 'png' | 'svg';

export interface BankLogoOptions {
  variant?: BankLogoVariant;
  format?: BankLogoFormat;
}

/** Display names, as the manifest records them. */
export const BANK_NAMES: Readonly<Record<BankLogoCode, string>> = {
  [BankLogoCode.AirtelPayments]: 'Airtel Payments Bank',
  [BankLogoCode.AuSmallFinance]: 'AU Small Finance Bank Limited',
  [BankLogoCode.BankOfBaroda]: 'Bank of Baroda',
  [BankLogoCode.Bandhan]: 'Bandhan Bank',
  [BankLogoCode.BankOfIndia]: 'Bank of India',
  [BankLogoCode.CentralBankOfIndia]: 'Central Bank of India',
  [BankLogoCode.CityUnion]: 'City Union Bank',
  [BankLogoCode.Canara]: 'Canara Bank',
  [BankLogoCode.Csb]: 'CSB Bank Limited',
  [BankLogoCode.Dcb]: 'DCB Bank Limited',
  [BankLogoCode.Dhanalakshmi]: 'Dhanalakshmi Bank',
  [BankLogoCode.Esaf]: 'ESAF Small Finance Bank',
  [BankLogoCode.Federal]: 'Federal Bank',
  [BankLogoCode.Fino]: 'FINO Payments Bank',
  [BankLogoCode.Hdfc]: 'HDFC Bank',
  [BankLogoCode.Idbi]: 'IDBI Bank',
  [BankLogoCode.Icici]: 'ICICI Bank Limited',
  [BankLogoCode.IdfcFirst]: 'IDFC First Bank Limited',
  [BankLogoCode.IndianBank]: 'Indian Bank',
  [BankLogoCode.IndusInd]: 'IndusInd Bank',
  [BankLogoCode.IndianOverseas]: 'Indian Overseas Bank',
  [BankLogoCode.JammuAndKashmir]: 'Jammu and Kashmir Bank',
  [BankLogoCode.JioPayments]: 'Jio Payments Bank',
  [BankLogoCode.Karnataka]: 'Karnataka Bank Limited',
  [BankLogoCode.Kotak]: 'Kotak Mahindra Bank Limited',
  [BankLogoCode.KarurVysya]: 'Karur Vysya Bank',
  [BankLogoCode.BankOfMaharashtra]: 'Bank of Maharashtra',
  [BankLogoCode.Nainital]: 'The Nainital Bank Limited',
  [BankLogoCode.PunjabAndSind]: 'Punjab and Sind Bank',
  [BankLogoCode.PunjabNational]: 'Punjab National Bank',
  [BankLogoCode.Paytm]: 'Paytm Payments Bank',
  [BankLogoCode.Rbl]: 'RBL Bank Limited',
  [BankLogoCode.Sbi]: 'State Bank of India',
  [BankLogoCode.StandardChartered]: 'Standard Chartered Bank',
  [BankLogoCode.SouthIndian]: 'South Indian Bank',
  [BankLogoCode.TamilnadMercantile]: 'Tamilnad Mercantile Bank Limited',
  [BankLogoCode.UnionBankOfIndia]: 'Union Bank of India',
  [BankLogoCode.Uco]: 'UCO Bank',
  [BankLogoCode.Ujjivan]: 'Ujjivan Small Finance Bank Ltd',
  [BankLogoCode.Axis]: 'Axis Bank',
  [BankLogoCode.Yes]: 'Yes Bank',
};

const ALL_CODES = Object.values(BankLogoCode);
const CODES_BY_VALUE = new Set<string>(ALL_CODES);

/** Absolute CDN URL for a bank mark. */
export function bankLogoUrl(
  code: BankLogoCode,
  { variant = 'symbol', format = 'png' }: BankLogoOptions = {},
): string {
  return remoteAssetUrl(`images/bank/${code}/${variant}.${format}`);
}

/** `<Image>` source for a bank mark. */
export function bankLogoSource(
  code: BankLogoCode,
  options?: BankLogoOptions,
): { uri: string } {
  return { uri: bankLogoUrl(code, options) };
}

/**
 * IFSC → bank code. The first four characters of an IFSC are the bank's code,
 * which is exactly how the manifest directories are named.
 */
export function bankCodeFromIfsc(
  ifsc: string | null | undefined,
): BankLogoCode | null {
  const prefix = ifsc?.trim().slice(0, 4).toLowerCase();
  if (!prefix || !CODES_BY_VALUE.has(prefix)) return null;
  return prefix as BankLogoCode;
}

/**
 * Bank names that do not contain any distinguishing token of their own code —
 * or whose obvious token would match the wrong bank.
 */
const NAME_ALIASES: readonly (readonly [RegExp, BankLogoCode])[] = [
  [/\baxis\b/i, BankLogoCode.Axis],
  [/\bstate\s*bank|^sbi\b|\bsbi\b/i, BankLogoCode.Sbi],
  [/\bicici\b/i, BankLogoCode.Icici],
  [/\bhdfc\b/i, BankLogoCode.Hdfc],
  [/\bkotak\b|\bmahindra\s*bank\b/i, BankLogoCode.Kotak],
  [/\bidfc\b/i, BankLogoCode.IdfcFirst],
  [/\bidbi\b/i, BankLogoCode.Idbi],
  [/\bindusind\b/i, BankLogoCode.IndusInd],
  [/\byes\s*bank\b/i, BankLogoCode.Yes],
  [/\brbl\b|\bratnakar\b/i, BankLogoCode.Rbl],
  [/\bfederal\b/i, BankLogoCode.Federal],
  [/\bpaytm\b/i, BankLogoCode.Paytm],
  [/\bairtel\b/i, BankLogoCode.AirtelPayments],
  [/\bjio\b/i, BankLogoCode.JioPayments],
  [/\bfino\b/i, BankLogoCode.Fino],
  [/\bau\s*small\b/i, BankLogoCode.AuSmallFinance],
  [/\bujjivan\b/i, BankLogoCode.Ujjivan],
  [/\besaf\b/i, BankLogoCode.Esaf],
  [/\bcsb\b|\bcatholic\s*syrian\b/i, BankLogoCode.Csb],
  [/\bdcb\b/i, BankLogoCode.Dcb],
  [/\bdhanalakshmi\b|\bdhanlaxmi\b/i, BankLogoCode.Dhanalakshmi],
  [/\bcity\s*union\b/i, BankLogoCode.CityUnion],
  [/\bunion\s*bank\b/i, BankLogoCode.UnionBankOfIndia],
  [/\bcentral\s*bank\b/i, BankLogoCode.CentralBankOfIndia],
  [/\bcanara\b/i, BankLogoCode.Canara],
  [/\bbaroda\b/i, BankLogoCode.BankOfBaroda],
  [/\bbandhan\b/i, BankLogoCode.Bandhan],
  [/\bmaharashtra\b/i, BankLogoCode.BankOfMaharashtra],
  [/\bpunjab\s*(and|&)\s*sind\b/i, BankLogoCode.PunjabAndSind],
  [/\bpunjab\s*national\b|\bpnb\b/i, BankLogoCode.PunjabNational],
  [/\bstandard\s*chartered\b/i, BankLogoCode.StandardChartered],
  [/\bsouth\s*indian\b/i, BankLogoCode.SouthIndian],
  [/\bindian\s*overseas\b/i, BankLogoCode.IndianOverseas],
  [/\btamilnad\b|\btamil\s*nad\b/i, BankLogoCode.TamilnadMercantile],
  [/\bkarur\b/i, BankLogoCode.KarurVysya],
  [/\bkarnataka\b/i, BankLogoCode.Karnataka],
  [/\bnainital\b/i, BankLogoCode.Nainital],
  [/\bjammu\b|\bj\s*&\s*k\b/i, BankLogoCode.JammuAndKashmir],
  [/\buco\b/i, BankLogoCode.Uco],
  [/\bbank\s*of\s*india\b|\bboi\b/i, BankLogoCode.BankOfIndia],
  // Last: "Indian Bank" would otherwise swallow "Indian Overseas Bank".
  [/\bindian\s*bank\b/i, BankLogoCode.IndianBank],
];

/**
 * Free-text bank name → bank code. Returns null when nothing matches
 * confidently, so a caller shows its neutral placeholder instead of another
 * bank's mark.
 */
export function bankCodeFromName(
  bankName: string | null | undefined,
): BankLogoCode | null {
  const name = bankName?.trim();
  if (!name) return null;

  for (const [pattern, code] of NAME_ALIASES) {
    if (pattern.test(name)) return code;
  }

  // Some payloads send the IFSC code itself as the bank label.
  const compact = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (CODES_BY_VALUE.has(compact)) return compact as BankLogoCode;

  return null;
}

export interface BankIdentity {
  ifscCode?: string | null;
  bankName?: string | null;
}

/**
 * Resolve a bank from whatever identity a screen happens to hold. IFSC wins:
 * it is exact, while a name is the backend's free text.
 */
export function resolveBankCode({
  ifscCode,
  bankName,
}: BankIdentity): BankLogoCode | null {
  return bankCodeFromIfsc(ifscCode) ?? bankCodeFromName(bankName);
}

/** Resolved `<Image>` source for a bank, or null when the bank is unknown. */
export function resolveBankLogoSource(
  identity: BankIdentity,
  options?: BankLogoOptions,
): { uri: string } | null {
  const code = resolveBankCode(identity);
  return code ? bankLogoSource(code, options) : null;
}

/** Display name for a resolved bank, falling back to the caller's own text. */
export function resolveBankName(identity: BankIdentity): string | null {
  const code = resolveBankCode(identity);
  return code ? BANK_NAMES[code] : (identity.bankName?.trim() ?? null);
}
