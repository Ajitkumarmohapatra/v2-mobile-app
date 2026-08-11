import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { errorCopy, type ErrorCopyOptions } from '@/lib/errors';
import {
  queryRecoverySnapshot,
  resolveRateLimitDeadline,
} from '@/lib/http/query-recovery';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface QueryRecoveryStateProps {
  title: string;
  error: unknown;
  onRetry: () => void | Promise<void>;
  retrying?: boolean;
  copyOptions?: ErrorCopyOptions;
  className?: string;
}

/**
 * Shared cold-query failure with an honest server-driven cooldown.
 *
 * This component never refetches on its own. It only makes the existing manual
 * action truthful: disabled while the route is closed, enabled once the
 * absolute deadline passes, and disabled again while that one retry is running.
 */
export function QueryRecoveryState({
  title,
  error,
  onRetry,
  retrying = false,
  copyOptions,
  className,
}: QueryRecoveryStateProps) {
  const observation = useMemo(
    () => ({ error, observedAt: Date.now() }),
    [error],
  );
  const retryAt = useMemo(
    () => resolveRateLimitDeadline(observation.error, observation.observedAt),
    [observation],
  );
  const [now, setNow] = useState(observation.observedAt);
  const retryInFlight = useRef(false);

  useEffect(() => {
    const current = Date.now();
    setNow(current);
    if (retryAt === null || retryAt <= current) return;

    const timer = setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      if (tick >= retryAt) clearInterval(timer);
    }, 1_000);

    return () => clearInterval(timer);
  }, [error, retryAt]);

  const recovery = queryRecoverySnapshot(error, now, retrying, retryAt);
  const handleRetry = useCallback(() => {
    if (retryInFlight.current) return;
    retryInFlight.current = true;
    void Promise.resolve()
      .then(onRetry)
      .catch(() => undefined)
      .finally(() => {
        retryInFlight.current = false;
      });
  }, [onRetry]);

  return (
    <FeedbackState
      actionDisabled={recovery.actionDisabled}
      actionLabel={recovery.actionLabel}
      className={className}
      description={errorCopy(error, copyOptions)}
      loading={retrying}
      title={title}
      tone="error"
      onAction={handleRetry}
    />
  );
}
