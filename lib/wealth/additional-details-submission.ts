/**
 * What a person is actually waiting through after tapping Continue on an
 * additional-details screen, and how long they may be asked to wait for it.
 *
 * Submitting one of these screens is not one request. It is a local queue wait
 * on the shared `/api/v1/users` budget, a write, and a backend-authoritative
 * re-read of what is still owed — with a KYC gate behind that. All of it used
 * to sit under a single unlabelled spinner with no ceiling, which is why a
 * queued submission was indistinguishable from a hung one.
 *
 * Everything here is pure so the copy, the countdown and the deadline can be
 * reasoned about without a network or a component.
 */
import type { AnalyticsParams } from '@/analytics/types';
import {
  AdmissionQueueFullError,
  ApiError,
  RateLimitError,
} from '@/api/errors';
import { errorCopy } from '@/lib/errors';

/** The stages of a submission, in the order a user meets them. */
export type SubmissionPhase = 'idle' | 'queued' | 'saving' | 'evaluating';

export interface SubmissionProgress {
  phase: SubmissionPhase;
  /** True once the server has confirmed the write for this attempt. */
  saved: boolean;
  /**
   * Epoch ms the local request queue expects to release this submission, taken
   * from the scheduler's own deadline. `null` when the wait has no clock —
   * never a guess, because a countdown that is wrong is worse than none.
   */
  queuedUntil: number | null;
}

export const IDLE_SUBMISSION_PROGRESS: SubmissionProgress = {
  phase: 'idle',
  saved: false,
  queuedUntil: null,
};

/**
 * One budget for the whole submission — queue wait, requests and retries.
 *
 * The transport's 30s timeout starts only once a request has been admitted, so
 * it never covered the part of the wait the user was most likely to be stuck
 * in. This deadline starts when Continue is tapped.
 */
export const SUBMISSION_DEADLINE_MS = 30_000;

export class SubmissionDeadlineError extends Error {
  constructor() {
    super('Submission exceeded its deadline');
    this.name = 'SubmissionDeadlineError';
  }
}

/**
 * The local request budget will not release this submission inside its
 * deadline. Raised *before* anything is sent, because spending the whole
 * budget on a wait whose end is already known teaches the user nothing — the
 * honest answer is the time the wait ends at.
 */
export class QueuedBeyondDeadlineError extends Error {
  constructor(public readonly retryAt: number) {
    super('Local request budget releases after the submission deadline');
    this.name = 'QueuedBeyondDeadlineError';
  }
}

/** Whole seconds still to wait, from a deadline something actually holds. */
function secondsUntil(at: number, now: number): number {
  return Math.max(0, Math.ceil((at - now) / 1_000));
}

/**
 * A queue wait whose deadline has passed is no longer a wait — the request is
 * on its way. Deriving it keeps the countdown tick as the only timer, rather
 * than a second one racing it to relabel the button.
 */
function effectiveSubmissionPhase(
  progress: SubmissionProgress,
  now: number,
): SubmissionPhase {
  if (
    progress.phase === 'queued' &&
    progress.queuedUntil !== null &&
    progress.queuedUntil <= now
  ) {
    return 'saving';
  }
  return progress.phase;
}

/** The line shown under the button. `undefined` while nothing is in flight. */
export function submissionProgressLabel(
  progress: SubmissionProgress,
  now: number,
): string | undefined {
  switch (effectiveSubmissionPhase(progress, now)) {
    case 'queued': {
      const seconds =
        progress.queuedUntil === null
          ? 0
          : secondsUntil(progress.queuedUntil, now);
      return seconds > 0
        ? `Please wait ${seconds}s before we continue…`
        : 'Please wait a moment before we continue…';
    }
    case 'saving':
      return 'Saving your details…';
    case 'evaluating':
      return progress.saved
        ? 'Your details are saved. Checking your verification status…'
        : 'Checking your verification status…';
    default:
      return undefined;
  }
}

/**
 * What a submission knows about its own write.
 *
 * `unknown` is the state a client-side deadline creates and cannot resolve on
 * its own: the request was sent and never answered, so the record may or may
 * not hold the values. It is not a failure, and must never be retried as if it
 * were one.
 */
export type SaveOutcome = 'unsent' | 'unknown' | 'saved';

/**
 * True when a failure proves the write never reached the record.
 *
 * The server answering 4xx — including a throttled 429, which is refused
 * before the handler runs — is proof. A dropped connection or a local deadline
 * is not: those leave the outcome unknown, and the caller reconciles instead
 * of resending blind.
 */
export function isDefiniteSaveRejection(cause: unknown): boolean {
  // Both carry no HTTP status of their own, so neither is covered by the 4xx
  // test below.
  if (cause instanceof AdmissionQueueFullError) return true;
  if (cause instanceof RateLimitError) return true;
  return (
    cause instanceof ApiError &&
    typeof cause.status === 'number' &&
    cause.status >= 400 &&
    cause.status < 500
  );
}

/** The sentences only the submitting screen can supply. */
export interface SubmissionCopy {
  /** This screen's own sentence for a stored record, ending in a full stop. */
  savedCopy: string;
  /** Shown when the write itself failed for a reason with no better copy. */
  saveFailureCopy: string;
}

const SAVE_API = 'users/:id';
const RECHECK_API = 'wealth/additional-details/recheck';
const SUBMIT_API = 'wealth/additional-details/submit';

export interface SubmissionFailure {
  /** `logApiError` context for this failure; the caller adds flow and screen. */
  telemetry: { api: string; action: string; safePayload: AnalyticsParams };
  /** The message shown under the form. */
  copy: string;
  /** Epoch ms the next attempt becomes available, when a clock decides it. */
  retryAt: number | null;
  /** True once the button must read "Retry" rather than "Continue". */
  recoverable: boolean;
  /** The server rejected the values themselves — the form must surface them. */
  rejected: boolean;
}

/**
 * Everything a failed submission decides: what to say, what to log, and when
 * the user may try again.
 *
 * `cooldownAt` is the transport's own deadline for the failure, when it has
 * one. It is passed in rather than read here so this stays a pure mapping.
 */
export function resolveSubmissionFailure(input: {
  cause: unknown;
  outcome: SaveOutcome;
  copy: SubmissionCopy;
  fieldsCount: number;
  cooldownAt: number | null;
  now: number;
}): SubmissionFailure {
  const { cause, outcome, copy, fieldsCount, cooldownAt, now } = input;
  const saved = outcome === 'saved';

  if (cause instanceof QueuedBeyondDeadlineError) {
    return {
      telemetry: {
        api: SUBMIT_API,
        action: 'submission_queue_deferred',
        safePayload: {
          fields_count: fieldsCount,
          save_succeeded: saved,
          wait_seconds: secondsUntil(cause.retryAt, now),
        },
      },
      copy: 'Too many requests just now. Your details are kept — try again when the countdown ends.',
      retryAt: cause.retryAt,
      recoverable: true,
      rejected: false,
    };
  }

  if (cause instanceof SubmissionDeadlineError) {
    return {
      telemetry: {
        api: SUBMIT_API,
        action: 'submission_deadline',
        safePayload: {
          fields_count: fieldsCount,
          save_succeeded: saved,
          save_outcome: outcome,
        },
      },
      // What the user must not be told is that a write which landed did not.
      copy: saved
        ? `${copy.savedCopy} This is taking longer than usual — tap Retry to check the next step.`
        : 'This is taking longer than usual. Tap Retry — we will check whether your details were saved before sending them again.',
      retryAt: null,
      recoverable: true,
      rejected: false,
    };
  }

  // A 400 means the server rejected the values themselves — retrying the same
  // input cannot help, so ask the user to correct them instead. The backend's
  // own message is never surfaced.
  const rejected = !saved && cause instanceof ApiError && cause.status === 400;

  return {
    telemetry: {
      api: saved ? RECHECK_API : SAVE_API,
      action: saved ? 'recheck_after_save' : 'save_details',
      safePayload: { fields_count: fieldsCount, save_succeeded: saved },
    },
    copy: saved
      ? `${copy.savedCopy} We couldn't confirm the next step. Please retry.`
      : rejected
        ? 'Some details could not be accepted. Check your entries and try again.'
        : errorCopy(cause, {
            api: SAVE_API,
            // A request that was sent and never answered is not a failed save.
            // Saying it was would invite a resend of a write the record may
            // already hold.
            fallback:
              outcome === 'unknown'
                ? "We couldn't confirm whether your details were saved. Please retry."
                : copy.saveFailureCopy,
          }),
    retryAt: cooldownAt,
    recoverable: cooldownAt !== null,
    rejected,
  };
}

export interface SubmissionActionState {
  label: string;
  disabled: boolean;
}

/**
 * The button's label and whether it can be pressed.
 *
 * A cooldown is shown as the time it actually ends at, so "Retry" never invites
 * a press the transport is going to refuse locally.
 */
export function submissionActionState(options: {
  /** True once the attempt ended in a state the user must act on. */
  recoverable: boolean;
  /** Epoch ms a rate limit lifts, when one is in force. */
  retryAt: number | null;
  now: number;
  defaultLabel: string;
}): SubmissionActionState {
  const seconds =
    options.retryAt === null ? 0 : secondsUntil(options.retryAt, options.now);

  if (seconds > 0) return { label: `Retry in ${seconds}s`, disabled: true };
  return options.recoverable
    ? { label: 'Retry', disabled: false }
    : { label: options.defaultLabel, disabled: false };
}
