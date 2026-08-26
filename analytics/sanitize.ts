import type { CleanParams } from '@/analytics/types';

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

const ALLOWED_EXACT: ReadonlySet<string> = new Set([
  'locationlatitude',
  'locationlongitude',
  'hasemail',
  'hasmobile',
  'hasphone',
  'haspan',
  'hasreferral',
  'hasreferrer',
  // Booleans about a credential, not the credential. Without these the
  // substring rules below ('refreshtoken', 'authtoken') drop them silently.
  'hasrefreshtoken',
  'hasauthtoken',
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

const PAN_SHAPED = /^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/;

const AADHAAR_SHAPED = /^[0-9]{4}\s?[0-9]{4}\s?[0-9]{4}$/;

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

const ID_SHAPED_SEGMENT = /^(?=.*[0-9])[A-Za-z0-9_-]{4,}$/;
const UUID_SHAPED_SEGMENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
