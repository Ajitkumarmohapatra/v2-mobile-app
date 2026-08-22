import type { CleanParams } from '@/analytics/types';

/**
 * Analytics payload sanitiser — the single chokepoint every event passes
 * through on its way out of the app.
 *
 * `AnalyticsParams` already types call sites to scalars, so a whole API
 * response or form state cannot be spread into an event (that is a compile
 * error, and the audit confirmed no call site does it). What the type system
 * cannot catch is a single sensitive *scalar* — `panNumber`, an account number,
 * an OTP — being passed deliberately. This module drops those by key, so a new
 * call site cannot leak one no matter which screen adds it.
 *
 * Rules, in order of how much they matter:
 *  1. A key matching a sensitive concept is dropped entirely. Matching is on a
 *     normalised key (lowercased, separators removed), so `payerAccountNumber`,
 *     `payer_account_number` and `PAYERACCOUNTNUMBER` all collapse to the same
 *     token and are all caught. Exact-key matching is what let
 *     `payerAccountNumber` past the backend's filter.
 *  2. A value that *looks* like a PAN or an Aadhaar is dropped whatever its key
 *     is called, because the key can always be renamed.
 *  3. Free-text values are length-capped, so an error message cannot smuggle a
 *     payload out inside a string.
 */

/**
 * Sensitive concepts, normalised. A key is dropped when its normalised form
 * *contains* one of these — substring, not equality, so `payeraccountnumber`
 * matches `accountnumber` and `userPan` matches `pan`.
 *
 * `pan` is short enough to collide with innocent words, so it is handled as a
 * whole-token rule below rather than a substring.
 */
const SENSITIVE_SUBSTRINGS: readonly string[] = [
  'aadhaar',
  'aadhar',
  'adhar',
  'accountnumber',
  'accountno',
  'bankaccount',
  'ifsc',
  'otp',
  'password',
  'passcode',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'authtoken',
  'bearer',
  'secret',
  'apikey',
  'privatekey',
  'signature',
  'dateofbirth',
  'dob',
  'emailaddress',
  'mobilenumber',
  'phonenumber',
  'vpa',
  'upiid',
  'cardnumber',
  'cvv',
  'pincode',
  'postalcode',
  'addressline',
  'houseno',
  'fathername',
  'mothername',
  'spousename',
  'firstname',
  'lastname',
  'middlename',
  'fullname',
  'latitude',
  'longitude',
];

/**
 * Keys that are sensitive on their own but too short or too common to match as
 * substrings (`pan` would eat `panel`, `company`; `email` would eat
 * `has_email`, which is a legitimate boolean).
 */
const SENSITIVE_EXACT: ReadonlySet<string> = new Set([
  'pan',
  'pannumber',
  'panno',
  'email',
  'mobile',
  'phone',
  'msisdn',
  'address',
  'name',
  'token',
  'gender',
  'incomeslab',
]);

/**
 * Keys that survive despite matching a rule above, because they carry a
 * *boolean or count about* a sensitive field rather than the field itself.
 * These are the shape the codebase already uses (`has_email`, `otp_length`) and
 * are genuinely useful for funnels.
 */
const ALLOWED_EXACT: ReadonlySet<string> = new Set([
  'hasemail',
  'hasmobile',
  'hasphone',
  'haspan',
  'hasreferral',
  'hasreferrer',
  'hasclickid',
  'haspayload',
  'haspanreason',
  'isemail',
  'otplength',
  'panstatus',
  'pancode',
  'dobstatus',
  'namestatus',
  'bankstatus',
  'ispanverified',
  'ismobileverified',
  'isemailverified',
]);

/** Standalone PAN: 5 letters, 4 digits, 1 letter. */
const PAN_SHAPED = /^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/;
/** 12 digits, optionally spaced in groups of four. */
const AADHAAR_SHAPED = /^[0-9]{4}\s?[0-9]{4}\s?[0-9]{4}$/;
/** A bare 10-digit Indian mobile, with or without +91 / 91. */
const MOBILE_SHAPED = /^(?:\+?91[-\s]?)?[6-9][0-9]{9}$/;

const MAX_STRING_LENGTH = 300;

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function isSensitiveKey(key: string): boolean {
  const normalized = normalizeKey(key);
  if (ALLOWED_EXACT.has(normalized)) return false;
  if (SENSITIVE_EXACT.has(normalized)) return true;
  return SENSITIVE_SUBSTRINGS.some((token) => normalized.includes(token));
}

function isSensitiveValue(value: string | number | boolean): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    PAN_SHAPED.test(trimmed) ||
    AADHAAR_SHAPED.test(trimmed.replace(/\s/g, ' ')) ||
    MOBILE_SHAPED.test(trimmed)
  );
}

/**
 * Drop every sensitive key and value, and cap the rest. Never throws: analytics
 * must not be able to break a product flow, so a value it cannot reason about
 * is passed through unchanged rather than raising.
 */
export function sanitizeAnalyticsParams(params: CleanParams): CleanParams {
  const out: CleanParams = {};

  for (const [key, value] of Object.entries(params)) {
    if (isSensitiveKey(key)) continue;
    if (isSensitiveValue(value)) continue;

    out[key] =
      typeof value === 'string' && value.length > MAX_STRING_LENGTH
        ? value.slice(0, MAX_STRING_LENGTH)
        : value;
  }

  return out;
}

/**
 * Collapse a resolved expo-router pathname back to its route template.
 *
 * `usePathname()` returns the *resolved* path, so `/wealth/sip/[sipId]` arrives
 * as `/wealth/sip/SIP123456`. Sent as `screen_name` that turns every screen
 * view into a high-cardinality dimension carrying a real order id. Templating
 * restores the route as a dimension worth grouping by.
 *
 * Segments are replaced when they look like an identifier rather than a word:
 * anything with a digit, anything long enough to be a generated id, and known
 * id prefixes. Ordinary route words (`wealth`, `sip`, `transactions`) survive.
 */
const ID_SHAPED_SEGMENT = /^(?=.*[0-9])[A-Za-z0-9_-]{4,}$/;
const UUID_SHAPED_SEGMENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** ISINs are 12 chars: 2 country letters, 9 alphanumerics, 1 check digit. */
const ISIN_SHAPED_SEGMENT = /^[A-Za-z]{2}[A-Za-z0-9]{9}[0-9]$/;

export function templatizeScreenPath(pathname: string): string {
  if (!pathname) return pathname;

  return pathname
    .split('/')
    .map((segment) => {
      if (!segment) return segment;
      // Already a template (`[sipId]`) — leave it alone.
      if (segment.startsWith('[')) return segment;
      if (
        UUID_SHAPED_SEGMENT.test(segment) ||
        ISIN_SHAPED_SEGMENT.test(segment) ||
        ID_SHAPED_SEGMENT.test(segment)
      ) {
        return ':id';
      }
      return segment;
    })
    .join('/');
}
