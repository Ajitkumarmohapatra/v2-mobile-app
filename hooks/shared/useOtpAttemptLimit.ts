import { OTP_LOCKOUT_MS, useOtpLockoutStore } from '@/store/auth';
import { useCallback, useEffect, useState } from 'react';

const MAX_ATTEMPTS = 5;

export interface OtpAttemptLimit {
  attemptsRemaining: number;
  isLocked: boolean;
  /** Seconds until the block lifts. 0 when not locked or when session-only. */
  lockedSecondsRemaining: number;
  recordFailure: () => void;
  lock: () => void;
  /**
   * Clear the in-session attempt counter (e.g. a fresh code was sent).
   *
   * Deliberately does NOT lift a persisted recipient block: resending was one
   * of the ways the old block could be shrugged off.
   */
  reset: () => void;
  /** Lift the persisted block. Only for a recipient that actually verified. */
  clearLock: () => void;
}

/**
 * OTP attempt limiting.
 *
 * Pass `recipientKey` (see `otpLockoutKey`) to make the block belong to the
 * number/email being verified rather than to the mounted screen. Without it the
 * limit is session-only and is lost on unmount — which is what let a
 * change-number → same-number round trip start over.
 */
export function useOtpAttemptLimit(recipientKey?: string): OtpAttemptLimit {
  const [failedAttempts, setFailedAttempts] = useState(0);
  const lockedUntilMap = useOtpLockoutStore((s) => s.lockedUntil);
  const lockRecipient = useOtpLockoutStore((s) => s.lock);
  const clearRecipient = useOtpLockoutStore((s) => s.clear);

  const lockedUntil = recipientKey ? (lockedUntilMap[recipientKey] ?? 0) : 0;

  // Re-render as the block expires so the screen unlocks on its own rather
  // than showing a stale "blocked" state until the user navigates away.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!lockedUntil || lockedUntil <= now) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [lockedUntil, now]);

  const recipientLocked = lockedUntil > now;

  // When the recipient's window lapses, the in-session counter has to lapse
  // with it — otherwise the exhausted counter would keep the screen locked
  // past expiry, and only a remount would clear it. Adjusted during render
  // rather than in an effect so the unlocked frame never paints exhausted.
  const [lastRecipientLock, setLastRecipientLock] = useState({
    recipientKey,
    recipientLocked,
  });
  if (
    lastRecipientLock.recipientKey !== recipientKey ||
    lastRecipientLock.recipientLocked !== recipientLocked
  ) {
    setLastRecipientLock({ recipientKey, recipientLocked });
    if (recipientKey && !recipientLocked && failedAttempts >= MAX_ATTEMPTS) {
      setFailedAttempts(0);
    }
  }

  const lock = useCallback(() => {
    setFailedAttempts(MAX_ATTEMPTS);
    if (recipientKey) {
      lockRecipient(recipientKey, Date.now() + OTP_LOCKOUT_MS);
    }
  }, [lockRecipient, recipientKey]);

  const recordFailure = useCallback(() => {
    setFailedAttempts((count) => {
      const next = Math.min(count + 1, MAX_ATTEMPTS);
      if (next >= MAX_ATTEMPTS && recipientKey) {
        lockRecipient(recipientKey, Date.now() + OTP_LOCKOUT_MS);
      }
      return next;
    });
  }, [lockRecipient, recipientKey]);

  const reset = useCallback(() => setFailedAttempts(0), []);

  const clearLock = useCallback(() => {
    setFailedAttempts(0);
    if (recipientKey) clearRecipient(recipientKey);
  }, [clearRecipient, recipientKey]);

  const isLocked = failedAttempts >= MAX_ATTEMPTS || recipientLocked;

  return {
    attemptsRemaining: isLocked
      ? 0
      : Math.max(0, MAX_ATTEMPTS - failedAttempts),
    isLocked,
    lockedSecondsRemaining: recipientLocked
      ? Math.ceil((lockedUntil - now) / 1000)
      : 0,
    recordFailure,
    lock,
    reset,
    clearLock,
  };
}
