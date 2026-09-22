import { usersControllerAdmission } from '@/api/client';
import {
  userProfileQueryOptions,
  useUpdateUserMutation,
} from '@/api/queries/user/useUsersQueries';
import { additionalDetailsEvaluationQueryOptions } from '@/api/queries/wealth/useWealthQueries';
import { WEALTH_QUERY_KEYS } from '@/api/queries/wealth/wealth-query-keys';
import type {
  RequestGroupAvailability,
  ScheduledRequestClass,
} from '@/api/request-scheduler';
import type { UpdateUserDto, User } from '@/api/types/user.types';
import { haptics } from '@/lib/feedback';
import { resolveRateLimitDeadline } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import { stablePayloadKey } from '@/lib/utils/stable-payload-key';
import type { AdditionalDetailsStep } from '@/lib/wealth/additional-details-flow';
import {
  IDLE_SUBMISSION_PROGRESS,
  isDefiniteSaveRejection,
  QueuedBeyondDeadlineError,
  resolveSubmissionFailure,
  SUBMISSION_DEADLINE_MS,
  submissionActionState,
  SubmissionDeadlineError,
  submissionProgressLabel,
  type SaveOutcome,
  type SubmissionActionState,
  type SubmissionCopy,
  type SubmissionProgress,
} from '@/lib/wealth/additional-details-submission';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_additional_details';

/** How often the queue countdown and any cooldown are re-rendered. */
const TICK_MS = 500;

export interface DetailsSubmissionContext extends SubmissionCopy {
  /** Analytics screen name, e.g. `details_personal`. */
  screen: string;
}

export interface DetailsSubmissionRun {
  userId: string;
  data: UpdateUserDto;
  /**
   * Whether the backend's answer still names anything this screen collects.
   * It is how a submission whose write outcome is unknown finds out that the
   * write in fact landed, without resending it.
   */
  isScreenSatisfied: (missingFields: readonly string[]) => boolean;
  /** Called when the server rejected the values themselves (HTTP 400). */
  onRejected?: () => void;
}

export interface DetailsSubmission {
  /** Run — or resume — a submission. Safe to call again after a failure. */
  submit: (input: DetailsSubmissionRun) => Promise<void>;
  submitting: boolean;
  /** The stage line shown beside the button, or `undefined` when idle. */
  progressLabel: string | undefined;
  error: string | undefined;
  setError: (message: string | undefined) => void;
  /** Label and pressability of the primary button. */
  action: SubmissionActionState;
}

/** A save response is only a profile if it carries an identity to publish. */
function isUsableProfile(user: User | null): user is User {
  return Boolean(user && typeof user.id === 'string' && user.id.trim());
}

/** Re-read the profile so the store and cache match the record. */
function reconcileProfile(
  queryClient: QueryClient,
  userId: string,
): Promise<User> {
  return queryClient.fetchQuery({
    ...userProfileQueryOptions(queryClient, userId),
    retry: false,
    staleTime: 0,
  });
}

/** The backend's own list of what this user still owes. */
async function readMissingFields(
  queryClient: QueryClient,
): Promise<readonly string[]> {
  const data = await queryClient.fetchQuery({
    ...additionalDetailsEvaluationQueryOptions(queryClient),
    retry: false,
    staleTime: 0,
  });
  const missing = data?.missingFields;
  if (!missing) throw new Error('Additional-details truth was unavailable');
  return missing;
}

/**
 * The `/api/v1/users` budget's standing, refused when it releases past the
 * deadline. Nothing is reserved: this is what the pool would do right now.
 */
function admitWithin(
  deadlineAt: number,
  requestClass: ScheduledRequestClass,
): RequestGroupAvailability {
  const admission = usersControllerAdmission(requestClass);
  if (
    !admission.admitsNow &&
    admission.nextEligibleAt !== null &&
    admission.nextEligibleAt > deadlineAt
  ) {
    throw new QueuedBeyondDeadlineError(admission.nextEligibleAt);
  }
  return admission;
}

/** Resolve `work`, or reject with `SubmissionDeadlineError` at `deadlineAt`. */
function withDeadline<T>(work: Promise<T>, deadlineAt: number): Promise<T> {
  // A result that lands after the deadline is ignored on purpose, so its
  // rejection must not surface as an unhandled one.
  work.catch(() => {});
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new SubmissionDeadlineError()),
      Math.max(0, deadlineAt - Date.now()),
    );
  });
  return Promise.race([work, expiry]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export function useDetailsSubmission(
  context: DetailsSubmissionContext,
  onComplete: (destination: AdditionalDetailsStep) => void,
  resolveDestination: (
    missingFields: readonly string[],
    options?: { retry?: boolean | number },
  ) => Promise<AdditionalDetailsStep | null>,
): DetailsSubmission {
  const { screen, savedCopy, saveFailureCopy } = context;
  const queryClient = useQueryClient();

  const updateUser = useUpdateUserMutation().mutateAsync;

  const [progress, setProgress] = useState<SubmissionProgress>(
    IDLE_SUBMISSION_PROGRESS,
  );
  const [error, setError] = useState<string>();
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [recoverable, setRecoverable] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const onCompleteRef = useRef(onComplete);
  const resolveDestinationRef = useRef(resolveDestination);
  useEffect(() => {
    onCompleteRef.current = onComplete;
    resolveDestinationRef.current = resolveDestination;
  });

  const attemptRef = useRef(0);

  const saveRef = useRef<{ key: string; outcome: SaveOutcome } | null>(null);

  // `now` is refreshed by whatever starts a countdown (`report`, a retry
  // deadline), so the clock only has to keep it moving from there.
  const ticking = progress.phase !== 'idle' || retryAt !== null;
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [ticking]);

  useEffect(() => {
    if (retryAt === null) return;
    const timer = setTimeout(
      () => setRetryAt(null),
      Math.max(0, retryAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [retryAt]);

  const submit = useCallback(
    async (input: DetailsSubmissionRun): Promise<void> => {
      const attempt = (attemptRef.current += 1);
      const isCurrent = () => attemptRef.current === attempt;
      const retire = () => {
        attemptRef.current += 1;
      };
      const report = (next: SubmissionProgress) => {
        if (!isCurrent()) return;
        setNow(Date.now());
        setProgress(next);
      };

      setError(undefined);
      setRecoverable(false);
      setRetryAt(null);

      const payloadKey = stablePayloadKey({
        userId: input.userId,
        ...input.data,
      });
      const outcome = (): SaveOutcome =>
        saveRef.current?.key === payloadKey
          ? saveRef.current.outcome
          : 'unsent';
      const recordOutcome = (next: SaveOutcome) => {
        saveRef.current = { key: payloadKey, outcome: next };
      };

      const deadlineAt = Date.now() + SUBMISSION_DEADLINE_MS;

      async function runSubmission(): Promise<AdditionalDetailsStep> {
        let missing: readonly string[] | null = null;
        if (outcome() === 'unknown') {
          admitWithin(deadlineAt, 'background-read');
          report({ phase: 'evaluating', saved: false, queuedUntil: null });
          await reconcileProfile(queryClient, input.userId);
          missing = await readMissingFields(queryClient);
          recordOutcome(input.isScreenSatisfied(missing) ? 'saved' : 'unsent');
        }

        if (outcome() !== 'saved') {
          missing = null;
          const admission = admitWithin(deadlineAt, 'mutation');
          report(
            admission.admitsNow
              ? { phase: 'saving', saved: false, queuedUntil: null }
              : {
                  phase: 'queued',
                  saved: false,
                  queuedUntil: admission.nextEligibleAt,
                },
          );
          recordOutcome('unknown');
          let updated: User | null;
          try {
            updated = await updateUser({ id: input.userId, data: input.data });
          } catch (cause) {
            if (isDefiniteSaveRejection(cause)) recordOutcome('unsent');
            throw cause;
          }
          recordOutcome('saved');
          if (!isUsableProfile(updated)) {
            await reconcileProfile(queryClient, input.userId);
          }
        }

        report({ phase: 'evaluating', saved: true, queuedUntil: null });
        const owed = missing ?? (await readMissingFields(queryClient));
        const destination = await resolveDestinationRef.current(owed, {
          retry: false,
        });
        if (!destination) {
          throw new Error('Additional details remain incomplete');
        }
        return destination;
      }

      try {
        const destination = await withDeadline(runSubmission(), deadlineAt);
        if (!isCurrent()) return;
        retire();
        setProgress(IDLE_SUBMISSION_PROGRESS);
        onCompleteRef.current(destination);
      } catch (cause) {
        if (!isCurrent()) return;
        retire();
        setProgress(IDLE_SUBMISSION_PROGRESS);

        if (cause instanceof SubmissionDeadlineError) {
          void queryClient.cancelQueries({
            queryKey: WEALTH_QUERY_KEYS.additionalDetailsEvaluation,
          });
          void queryClient.cancelQueries({
            queryKey: WEALTH_QUERY_KEYS.kycEvaluation,
          });
        }

        const observedAt = Date.now();
        const failure = resolveSubmissionFailure({
          cause,
          outcome: outcome(),
          copy: { savedCopy, saveFailureCopy },
          fieldsCount: Object.keys(input.data).length,
          cooldownAt: resolveRateLimitDeadline(cause, observedAt),
          now: observedAt,
        });
        logApiError(cause, {
          ...failure.telemetry,
          flow: FLOW,
          screen,
        });
        if (failure.rejected) input.onRejected?.();
        setNow(observedAt);
        setRetryAt(failure.retryAt);
        setRecoverable(failure.recoverable);
        setError(failure.copy);
        haptics.error();
      }
    },
    [queryClient, saveFailureCopy, savedCopy, screen, updateUser],
  );

  return {
    submit,
    submitting: progress.phase !== 'idle',
    progressLabel: submissionProgressLabel(progress, now),
    error,
    setError,
    action: submissionActionState({
      recoverable,
      retryAt,
      now,
      defaultLabel: 'Continue',
    }),
  };
}
