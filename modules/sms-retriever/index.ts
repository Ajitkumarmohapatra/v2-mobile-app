import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Play Services SMS Retriever, as seen from JS.
 *
 * Android-only: on iOS and web the native module is absent and every call
 * resolves as a no-op, matching install-referrer. Callers never need their
 * own Platform branch.
 *
 * Auto-read only works when the SMS last line is this install's 11-character
 * app hash (package + signing cert). Debug, EAS UAT, and Play prod hashes
 * differ. Send `appHash` on OTP request so the gateway can append the right
 * one; until the API honours it, backend can hardcode per environment.
 */

const OTP_LENGTH = 6;
/**
 * Play Services can stall — disabled, mid-update, force-stopped, or the GMS
 * binding never calls back. Nothing here may hold up the OTP request: a
 * missed auto-read is a minor inconvenience, a dead CTA is a dead end.
 */
const START_TIMEOUT_MS = 2000;
const HASH_TIMEOUT_MS = 1000;

function withTimeout<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    work
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

export type SmsRetrieverStartResult = {
  started: boolean;
  appHash: string | null;
};

interface SmsRetrieverNativeModule {
  startSmsRetriever: () => Promise<boolean>;
  getAppHash: () => Promise<string | null>;
  addListener: (
    eventName: 'onSmsReceived' | 'onTimeout',
    listener: (event: { message?: string }) => void,
  ) => { remove: () => void };
}

const nativeModule =
  requireOptionalNativeModule<SmsRetrieverNativeModule>('BlinkSmsRetriever');

export const isSmsRetrieverAvailable =
  Platform.OS === 'android' && nativeModule != null;

let pendingOtp: string | null = null;
let pendingOtpAt = 0;
/**
 * A buffered code older than this belongs to a previous OTP round. Replaying
 * it would auto-submit a spent code against a fresh requestId, costing the
 * user a verify attempt and walking them toward a lockout for something they
 * never typed. Comfortably longer than the gap any real screen transition
 * leaves between `prepareSmsRetriever` and the OTP step subscribing.
 */
const PENDING_OTP_TTL_MS = 90_000;
const otpListeners = new Set<(otp: string) => void>();

/**
 * OTP delivery diagnostics. The API client already times `/otp/request`; what
 * it cannot see is how long the SMS itself took to land. Play starts listening
 * immediately before the request goes out, so the gap from here to
 * `onSmsReceived` is the delivery leg — gateway, operator, handset.
 *
 * Timings only: the code and the message body are never logged. Logged in
 * every build, like the `[api]` lines, so a UAT device reports too.
 */
let listeningSince = 0;

function logSms(message: string): void {
  console.log(`[sms-retriever] ${message}`);
}

function secondsSinceListening(): string {
  return `${((Date.now() - listeningSince) / 1000).toFixed(1)}s`;
}
let nativeSubscription: { remove: () => void } | null = null;

function extractOtp(message: string, length = OTP_LENGTH): string | null {
  const match = message.match(new RegExp(`(\\d{${length}})`));
  return match?.[1] ?? null;
}

function emitOtp(otp: string): void {
  // Buffer only while nobody is listening. Holding on to a code a live
  // subscriber already took would let a remount replay a spent OTP, costing
  // the user a verify attempt and walking them toward a lockout.
  if (otpListeners.size === 0) {
    pendingOtp = otp;
    pendingOtpAt = Date.now();
    return;
  }
  pendingOtp = null;
  pendingOtpAt = 0;
  for (const listener of otpListeners) {
    listener(otp);
  }
}

function ensureNativeSubscription(): void {
  if (!nativeModule || nativeSubscription) return;
  const received = nativeModule.addListener('onSmsReceived', (event) => {
    if (listeningSince) {
      logSms(`sms arrived ${secondsSinceListening()} after listening started`);
    }
    const otp = extractOtp(event.message ?? '');
    if (otp) emitOtp(otp);
    // Worth knowing on its own: Play matched our hash and delivered a message,
    // but no six-digit code came out of it — that is a template problem, not a
    // delivery one.
    else logSms('sms arrived but no 6-digit code was parsed from it');
  });
  // Play's five-minute window has closed. Anything still buffered can no
  // longer belong to a live round, so drop it rather than wait out the TTL.
  const timedOut = nativeModule.addListener('onTimeout', () => {
    logSms('five-minute window closed with no matching sms');
    pendingOtp = null;
    pendingOtpAt = 0;
  });
  nativeSubscription = {
    remove: () => {
      received.remove();
      timedOut.remove();
    },
  };
}

/**
 * Six-digit OTP parsed from an SMS Retriever message, or null.
 * Exported for tests / callers that already have the raw body.
 */
export function parseSmsRetrieverOtp(
  message: string,
  length = OTP_LENGTH,
): string | null {
  return extractOtp(message, length);
}

/** Fixed for the life of an install — read it once, not on every resend. */
let cachedAppHash: string | null = null;

export async function getSmsRetrieverAppHash(): Promise<string | null> {
  if (!isSmsRetrieverAvailable || !nativeModule) return null;
  if (cachedAppHash) return cachedAppHash;
  try {
    const hash = await withTimeout(
      nativeModule.getAppHash(),
      HASH_TIMEOUT_MS,
      null,
    );
    cachedAppHash = hash?.trim() || null;
    return cachedAppHash;
  } catch {
    return null;
  }
}

/**
 * Start the 5-minute Play listener, then return this install's hash.
 *
 * Never rejects. `started: false` means type-it-yourself; the OTP request
 * should still go out.
 */
export async function prepareSmsRetriever(): Promise<SmsRetrieverStartResult> {
  pendingOtp = null;
  pendingOtpAt = 0;
  if (!isSmsRetrieverAvailable || !nativeModule) {
    return { started: false, appHash: null };
  }

  ensureNativeSubscription();

  const armStartedAt = Date.now();
  const started = await withTimeout(
    nativeModule.startSmsRetriever().then((ok) => ok === true),
    START_TIMEOUT_MS,
    false,
  );

  const appHash = await getSmsRetrieverAppHash();
  listeningSince = Date.now();
  logSms(
    `armed in ${listeningSince - armStartedAt}ms ` +
      `(listening=${started}, appHash=${appHash ? 'sent' : 'none'})`,
  );
  if (__DEV__ && appHash) {
    console.log('[sms-retriever] app hash', appHash);
  }

  return { started, appHash };
}

/**
 * Deliver the next (or already-buffered) OTP. Buffer covers the gap between
 * `prepareSmsRetriever` on the number screen and this subscribe on OTP.
 */
export function subscribeSmsRetrieverOtp(
  listener: (otp: string) => void,
): () => void {
  ensureNativeSubscription();
  otpListeners.add(listener);
  if (pendingOtp) {
    const otp = pendingOtp;
    const bufferedAt = pendingOtpAt;
    pendingOtp = null;
    pendingOtpAt = 0;
    // Only hand over a code that could plausibly belong to this round.
    if (Date.now() - bufferedAt < PENDING_OTP_TTL_MS) listener(otp);
  }
  return () => {
    otpListeners.delete(listener);
  };
}
