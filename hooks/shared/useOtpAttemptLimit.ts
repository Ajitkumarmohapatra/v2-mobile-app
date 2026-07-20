import { useCallback, useState } from 'react';

const MAX_ATTEMPTS = 5;

export interface OtpAttemptLimit {
  attemptsRemaining: number;
  isLocked: boolean;
  recordFailure: () => void;
  lock: () => void;
  reset: () => void;
}

export function useOtpAttemptLimit(): OtpAttemptLimit {
  const [failedAttempts, setFailedAttempts] = useState(0);

  const recordFailure = useCallback(() => {
    setFailedAttempts((count) => Math.min(count + 1, MAX_ATTEMPTS));
  }, []);

  const lock = useCallback(() => setFailedAttempts(MAX_ATTEMPTS), []);
  const reset = useCallback(() => setFailedAttempts(0), []);

  return {
    attemptsRemaining: Math.max(0, MAX_ATTEMPTS - failedAttempts),
    isLocked: failedAttempts >= MAX_ATTEMPTS,
    recordFailure,
    lock,
    reset,
  };
}
