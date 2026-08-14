/**
 * Tiny logging facade. Routes through console today; swap the sinks here to add
 * a remote logger without touching call sites.
 */

type LogArgs = unknown[];

export function logDebug(message: string, ...args: LogArgs): void {
  if (__DEV__) console.log(`[debug] ${message}`, ...args);
}

export function logInfo(message: string, ...args: LogArgs): void {
  console.log(`[info] ${message}`, ...args);
}

export function logWarn(message: string, ...args: LogArgs): void {
  console.warn(`[warn] ${message}`, ...args);
}

export function logError(message: string, error?: unknown): void {
  console.error(`[error] ${message}`, error);
}

/* -------------------------------------------------------------------------- */
/* Redaction for request/response logging                                      */
/* -------------------------------------------------------------------------- */

/** Credentials — the value is never useful in a log and never safe in one. */
const SECRET_KEY =
  /(^|[._])(id_?token|token|access_?token|refresh_?token|authorization|otp_?code|otp|password|secret|encrypted|encryptedkey|iv|hash)([._]|$)/i;

/** Personal data — kept recognisable for debugging, not readable. */
const PII_KEY =
  /(email|mobile|phone|pan_?number|account_?number|aadhaar|date_?of_?birth|^dob$|ifsc|first_?name|last_?name)/i;

const MAX_STRING = 300;
const MAX_DEPTH = 6;
const MAX_ARRAY = 20;

function maskPii(value: string): string {
  if (!value) return value;
  const at = value.indexOf('@');
  if (at > 0) {
    // Email: keep enough to tell two accounts apart, not enough to identify.
    return `${value.slice(0, Math.min(2, at))}***${value.slice(at)}`;
  }
  if (value.length <= 4) return '***';
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}

/**
 * Deep copy of `value` with credentials removed and personal data masked,
 * ready to print.
 *
 * Redaction is keyed on the field name, so a NEW sensitive field added to a
 * request is only protected once its name matches above — extend the patterns
 * when adding one. Bodies are logged in every environment, so the default has
 * to be conservative.
 */
export function redactForLog(value: unknown, depth = 0): unknown {
  if (value == null) return value;
  if (depth > MAX_DEPTH) return '[depth-limit]';

  if (typeof value === 'string') {
    return value.length > MAX_STRING
      ? `${value.slice(0, MAX_STRING)}…[+${value.length - MAX_STRING}]`
      : value;
  }
  if (typeof value !== 'object') return value;

  if (Array.isArray(value)) {
    const clipped = value
      .slice(0, MAX_ARRAY)
      .map((v) => redactForLog(v, depth + 1));
    return value.length > MAX_ARRAY
      ? [...clipped, `…[+${value.length - MAX_ARRAY} more]`]
      : clipped;
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, v]) => {
      if (SECRET_KEY.test(key)) return [key, '[redacted]'];
      if (PII_KEY.test(key) && typeof v === 'string') return [key, maskPii(v)];
      return [key, redactForLog(v, depth + 1)];
    }),
  );
}

/** Compact JSON for a log line; never throws on cycles or odd values. */
export function forLog(value: unknown): string {
  if (value === undefined) return '(none)';
  try {
    return JSON.stringify(redactForLog(value)) ?? String(value);
  } catch {
    return '[unserializable]';
  }
}
