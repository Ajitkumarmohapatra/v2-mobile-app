/**
 * Outbox policy for the install-referrer send, with every dependency injected.
 *
 * Split from `attribution-sync.ts` for the same reason as
 * `device-attribution-core.ts`: the rules that decide whether attribution
 * survives a bad network are the part most worth testing, and they should be
 * exercisable without an MMKV instance, an axios client or a native module in
 * the room.
 */

export type InstallReferrerSyncPayload = {
  mobile: string;
  installReferrer: string | null;
  utm: Record<string, string>;
};

/** The slice of the persisted store this policy reads and writes. */
export interface SyncStatePort {
  getSnapshot(): {
    syncPayload: InstallReferrerSyncPayload | null;
    syncAttempts: number;
    syncedAt: string | null;
    syncPermanentError: string | null;
    recoveryPayload: InstallReferrerSyncPayload | null;
    recoveryAttempts: number;
  };
  enqueue(payload: InstallReferrerSyncPayload): void;
  recordAttempt(): void;
  markSynced(recoveryPayload: InstallReferrerSyncPayload | null): void;
  markPermanentlyFailed(reason: string): void;
  recordRecoveryAttempt(): void;
  setRecoveryPayload(payload: InstallReferrerSyncPayload | null): void;
}

export interface InstallReferrerSyncDeps {
  state: SyncStatePort;
  send(payload: InstallReferrerSyncPayload): Promise<unknown>;
  /**
   * Last chance to complete the payload before it goes out.
   *
   * The identifiers gathered at signup are time-boxed so attribution can never
   * delay an OTP, which means a slow device can queue a payload with the Apple
   * AdServices token or the Firebase instance id missing — the two keys that
   * decide whether the backend can resolve an Apple or Google campaign at all.
   * Draining happens off the signup path, so the gap is worth closing here.
   *
   * Optional, and never fatal: a rejection falls back to the queued payload.
   */
  enrich?(
    payload: InstallReferrerSyncPayload,
  ): Promise<InstallReferrerSyncPayload>;
  countMissingIdentifiers?(payload: InstallReferrerSyncPayload): number;
  /** Called only for states worth acting on — never for an ordinary retry. */
  logFailure(message: string, error: unknown): void;
  maxAttempts?: number;
}

export const DEFAULT_MAX_SYNC_ATTEMPTS = 6;
const MAX_RECOVERY_ATTEMPTS = 5;

/**
 * A 4xx other than 429 means the payload itself is wrong — a malformed mobile,
 * a referrer past the length cap. Retrying cannot fix it.
 */
export function isPermanentRejection(error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  if (typeof status !== 'number') return false;
  return status >= 400 && status < 500 && status !== 429;
}

export function describeFailure(error: unknown): string {
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  return typeof status === 'number' ? `http_${status}` : 'network_error';
}

export interface InstallReferrerSync {
  enqueue(payload: InstallReferrerSyncPayload): void;
  drain(): Promise<void>;
  hasPending(): boolean;
}

export function createInstallReferrerSync(
  deps: InstallReferrerSyncDeps,
): InstallReferrerSync {
  const maxAttempts = deps.maxAttempts ?? DEFAULT_MAX_SYNC_ATTEMPTS;
  let inFlight: Promise<void> | null = null;

  function countMissingIdentifiers(
    payload: InstallReferrerSyncPayload,
  ): number {
    return deps.countMissingIdentifiers?.(payload) ?? 0;
  }

  function toRecoveryPayload(
    sentPayload: InstallReferrerSyncPayload,
  ): InstallReferrerSyncPayload | null {
    return countMissingIdentifiers(sentPayload) > 0 ? sentPayload : null;
  }

  function enrichPayload(
    payload: InstallReferrerSyncPayload,
  ): Promise<InstallReferrerSyncPayload> {
    if (!deps.enrich) return Promise.resolve(payload);
    return deps.enrich(payload).catch(() => payload);
  }

  function hasPending(): boolean {
    const s = deps.state.getSnapshot();
    return Boolean(s.syncPayload) && !s.syncedAt;
  }

  function enqueue(payload: InstallReferrerSyncPayload): void {
    deps.state.enqueue(payload);
    void drain();
  }

  async function deliverQueuedPayload(): Promise<void> {
    const snapshot = deps.state.getSnapshot();
    const payload = snapshot.syncPayload;

    if (!payload) return;
    if (snapshot.syncPermanentError) return;

    if (snapshot.syncAttempts >= maxAttempts) {
      deps.state.markPermanentlyFailed('max_attempts_exceeded');
      return;
    }

    deps.state.recordAttempt();

    try {
      const outgoing = await enrichPayload(payload);
      await deps.send(outgoing);
      deps.state.markSynced(toRecoveryPayload(outgoing));
    } catch (error) {
      const isPermanent = isPermanentRejection(error);
      const attemptCount = deps.state.getSnapshot().syncAttempts;
      const hasExhaustedAttempts = attemptCount >= maxAttempts;

      if (isPermanent) {
        deps.state.markPermanentlyFailed(describeFailure(error));
      }

      if (isPermanent || hasExhaustedAttempts) {
        const outcome = isPermanent ? 'rejected' : 'exhausted';
        deps.logFailure(
          `install referrer sync ${outcome} ` +
            `(${describeFailure(error)}, attempt ${attemptCount}/${maxAttempts})`,
          error,
        );
      }
    }
  }

  async function recoverMissingIdentifiers(): Promise<void> {
    const { recoveryPayload, recoveryAttempts } = deps.state.getSnapshot();
    if (!recoveryPayload) return;

    if (recoveryAttempts >= MAX_RECOVERY_ATTEMPTS) {
      deps.state.setRecoveryPayload(null);
      return;
    }

    deps.state.recordRecoveryAttempt();
    const outgoing = await enrichPayload(recoveryPayload);
    const hasNewIdentifier =
      countMissingIdentifiers(outgoing) <
      countMissingIdentifiers(recoveryPayload);
    if (!hasNewIdentifier) return;

    try {
      await deps.send(outgoing);
      deps.state.setRecoveryPayload(toRecoveryPayload(outgoing));
    } catch (error) {
      if (!isPermanentRejection(error)) return;
      deps.state.setRecoveryPayload(null);
      deps.logFailure(
        `install referrer recovery rejected (${describeFailure(error)})`,
        error,
      );
    }
  }

  function drain(): Promise<void> {
    if (inFlight) return inFlight;

    inFlight = (async () => {
      try {
        const isAlreadySynced = Boolean(deps.state.getSnapshot().syncedAt);
        if (isAlreadySynced) await recoverMissingIdentifiers();
        else await deliverQueuedPayload();
      } finally {
        inFlight = null;
      }
    })();

    return inFlight;
  }

  return { enqueue, drain, hasPending };
}
