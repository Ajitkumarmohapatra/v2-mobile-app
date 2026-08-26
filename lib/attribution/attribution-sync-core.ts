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
  };
  enqueue(payload: InstallReferrerSyncPayload): void;
  recordAttempt(): void;
  markSynced(): void;
  markPermanentlyFailed(reason: string): void;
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
  /** Called only for states worth acting on — never for an ordinary retry. */
  logFailure(message: string, error: unknown): void;
  maxAttempts?: number;
}

export const DEFAULT_MAX_SYNC_ATTEMPTS = 6;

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

/** Nothing was captured — sending this is noise, and still creates a lead row. */
export function isEmptyPayload(payload: InstallReferrerSyncPayload): boolean {
  return !payload.installReferrer && Object.keys(payload.utm).length === 0;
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

  function hasPending(): boolean {
    const s = deps.state.getSnapshot();
    return Boolean(s.syncPayload) && !s.syncedAt;
  }

  function enqueue(payload: InstallReferrerSyncPayload): void {
    if (isEmptyPayload(payload)) return;
    deps.state.enqueue(payload);
    void drain();
  }

  function drain(): Promise<void> {
    if (inFlight) return inFlight;

    inFlight = (async () => {
      try {
        const snapshot = deps.state.getSnapshot();
        const payload = snapshot.syncPayload;

        // Already delivered, permanently rejected, or nothing queued.
        if (!payload) return;
        if (snapshot.syncedAt) return;
        if (snapshot.syncPermanentError) return;

        if (snapshot.syncAttempts >= maxAttempts) {
          deps.state.markPermanentlyFailed('max_attempts_exceeded');
          return;
        }

        deps.state.recordAttempt();

        try {
          const outgoing = deps.enrich
            ? await deps.enrich(payload).catch(() => payload)
            : payload;
          await deps.send(outgoing);
          deps.state.markSynced();
        } catch (error) {
          const permanent = isPermanentRejection(error);
          const attempts = deps.state.getSnapshot().syncAttempts;

          if (permanent) {
            deps.state.markPermanentlyFailed(describeFailure(error));
          }

          // Only the two states worth acting on are reported: a payload the
          // backend will never accept, and an install that has exhausted its
          // budget. An offline user on attempt 2 is the design working.
          if (permanent || attempts >= maxAttempts) {
            deps.logFailure(
              `install referrer sync ${permanent ? 'rejected' : 'exhausted'} ` +
                `(${describeFailure(error)}, attempt ${attempts}/${maxAttempts})`,
              error,
            );
          }
        }
      } finally {
        inFlight = null;
      }
    })();

    return inFlight;
  }

  return { enqueue, drain, hasPending };
}
