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
export function QueryRecoveryState(props: QueryRecoveryStateProps) {
  // Each error instance is observed once, at the moment it arrives: a new one
  // remounts the card so its clock and cooldown start over from that moment.
  const [observed, setObserved] = useState({
    error: props.error,
    errorGeneration: 0,
  });
  if (observed.error !== props.error) {
    setObserved({
      error: props.error,
      errorGeneration: observed.errorGeneration + 1,
    });
  }
  return <QueryRecoveryCard key={observed.errorGeneration} {...props} />;
}

function QueryRecoveryCard({
  title,
  error,
  onRetry,
  retrying = false,
  copyOptions,
  className,
}: QueryRecoveryStateProps) {
  const [observedAt] = useState(() => Date.now());
  const retryAt = useMemo(
    () => resolveRateLimitDeadline(error, observedAt),
    [error, observedAt],
  );
  const [now, setNow] = useState(observedAt);
  const retryInFlight = useRef(false);

  useEffect(() => {
    if (retryAt === null || retryAt <= Date.now()) return;

    const timer = setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      if (tick >= retryAt) clearInterval(timer);
    }, 1_000);

    return () => clearInterval(timer);
  }, [retryAt]);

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
