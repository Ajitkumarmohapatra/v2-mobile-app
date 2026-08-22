import {
  createInstallReferrerSync,
  isEmptyPayload,
  isPermanentRejection,
  type InstallReferrerSyncPayload,
  type SyncStatePort,
} from '@/lib/attribution/attribution-sync-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The outbox is the difference between "we captured a referrer" and "the
 * backend has it". These tests cover the states a real install actually hits:
 * offline first launch, backend 5xx, app killed mid-request, retry on a later
 * launch, duplicate submission, and a payload the backend will never accept.
 */

const PAYLOAD: InstallReferrerSyncPayload = {
  mobile: '9876543210',
  installReferrer: 'utm_source=google-ads&gclid=abc123',
  utm: { utmSource: 'google-ads', gclid: 'abc123' },
};

/** An in-memory stand-in for the persisted slice, with the same semantics. */
function createFakeState(): SyncStatePort & { peek: () => State } {
  type S = State;
  let s: S = {
    syncPayload: null,
    syncAttempts: 0,
    syncedAt: null,
    syncPermanentError: null,
  };
  return {
    peek: () => s,
    getSnapshot: () => s,
    enqueue: (payload) => {
      // Mirrors the store: first touch is immutable once acknowledged.
      if (s.syncedAt || s.syncPermanentError) return;
      s = { ...s, syncPayload: payload, syncAttempts: 0 };
    },
    recordAttempt: () => {
      s = { ...s, syncAttempts: s.syncAttempts + 1 };
    },
    markSynced: () => {
      s = {
        ...s,
        syncedAt: '2026-08-22T00:00:00.000Z',
        syncPayload: null,
        syncPermanentError: null,
      };
    },
    markPermanentlyFailed: (reason) => {
      s = { ...s, syncPayload: null, syncPermanentError: reason };
    },
  };
}

type State = {
  syncPayload: InstallReferrerSyncPayload | null;
  syncAttempts: number;
  syncedAt: string | null;
  syncPermanentError: string | null;
};

/** Typed explicitly: a bare `vi.fn()` does not satisfy the `logFailure` signature. */
function makeLogFailure() {
  return vi.fn<(message: string, error: unknown) => void>();
}

function httpError(status: number): Error & { response: { status: number } } {
  return Object.assign(new Error(`HTTP ${status}`), { response: { status } });
}

describe('install referrer outbox', () => {
  let state: ReturnType<typeof createFakeState>;
  let logFailure: ReturnType<typeof makeLogFailure>;

  beforeEach(() => {
    state = createFakeState();
    logFailure = makeLogFailure();
  });

  it('delivers on the happy path and clears the outbox', async () => {
    const send = vi.fn().mockResolvedValue({});
    const sync = createInstallReferrerSync({ state, send, logFailure });

    sync.enqueue(PAYLOAD);
    await sync.drain();

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(PAYLOAD);
    expect(state.peek().syncedAt).not.toBeNull();
    expect(state.peek().syncPayload).toBeNull();
    expect(sync.hasPending()).toBe(false);
  });

  it('keeps the payload queued when the device is offline', async () => {
    const send = vi.fn().mockRejectedValue(new Error('Network Error'));
    const sync = createInstallReferrerSync({ state, send, logFailure });

    sync.enqueue(PAYLOAD);
    await sync.drain();

    expect(state.peek().syncPayload).toEqual(PAYLOAD);
    expect(state.peek().syncedAt).toBeNull();
    expect(sync.hasPending()).toBe(true);
    // An offline user is not an incident.
    expect(logFailure).not.toHaveBeenCalled();
  });

  it('retries on a later launch and succeeds', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({});
    const sync = createInstallReferrerSync({ state, send, logFailure });

    sync.enqueue(PAYLOAD);
    await sync.drain(); // launch 1 — offline
    expect(sync.hasPending()).toBe(true);

    await sync.drain(); // launch 2 — back online
    expect(send).toHaveBeenCalledTimes(2);
    expect(state.peek().syncedAt).not.toBeNull();
    expect(sync.hasPending()).toBe(false);
  });

  it('survives an app kill mid-request — the payload was persisted first', async () => {
    // A send that never settles stands in for the process dying underneath it.
    const send = vi.fn().mockImplementation(() => new Promise(() => {}));
    const sync = createInstallReferrerSync({ state, send, logFailure });

    sync.enqueue(PAYLOAD);
    // The payload is already durable before the request resolves.
    expect(state.peek().syncPayload).toEqual(PAYLOAD);

    // Next launch: a fresh instance over the same persisted state delivers it.
    const revived = createInstallReferrerSync({
      state,
      send: vi.fn().mockResolvedValue({}),
      logFailure,
    });
    await revived.drain();
    expect(state.peek().syncedAt).not.toBeNull();
  });

  it('retries 5xx but gives up permanently on 4xx', async () => {
    const serverError = createFakeState();
    const sync5xx = createInstallReferrerSync({
      state: serverError,
      send: vi.fn().mockRejectedValue(httpError(503)),
      logFailure,
    });
    sync5xx.enqueue(PAYLOAD);
    await sync5xx.drain();
    expect(serverError.peek().syncPayload).toEqual(PAYLOAD);
    expect(serverError.peek().syncPermanentError).toBeNull();

    const badRequest = createFakeState();
    const sync4xx = createInstallReferrerSync({
      state: badRequest,
      send: vi.fn().mockRejectedValue(httpError(422)),
      logFailure,
    });
    sync4xx.enqueue(PAYLOAD);
    await sync4xx.drain();
    expect(badRequest.peek().syncPayload).toBeNull();
    expect(badRequest.peek().syncPermanentError).toBe('http_422');
    // A payload the backend will never accept IS worth reporting.
    expect(logFailure).toHaveBeenCalledTimes(1);
  });

  it('treats 429 as retryable, not permanent', async () => {
    const sync = createInstallReferrerSync({
      state,
      send: vi.fn().mockRejectedValue(httpError(429)),
      logFailure,
    });
    sync.enqueue(PAYLOAD);
    await sync.drain();
    expect(state.peek().syncPayload).toEqual(PAYLOAD);
    expect(state.peek().syncPermanentError).toBeNull();
  });

  it('stops after the attempt budget and reports once', async () => {
    const send = vi.fn().mockRejectedValue(new Error('Network Error'));
    const sync = createInstallReferrerSync({
      state,
      send,
      logFailure,
      maxAttempts: 3,
    });

    sync.enqueue(PAYLOAD);
    for (let i = 0; i < 6; i += 1) await sync.drain();

    expect(send).toHaveBeenCalledTimes(3);
    expect(state.peek().syncPermanentError).toBe('max_attempts_exceeded');
    expect(logFailure).toHaveBeenCalledTimes(1);
  });

  it('never re-sends once the backend has acknowledged', async () => {
    const send = vi.fn().mockResolvedValue({});
    const sync = createInstallReferrerSync({ state, send, logFailure });

    sync.enqueue(PAYLOAD);
    await sync.drain();

    // A second signup attempt, a re-login, another launch.
    sync.enqueue({ ...PAYLOAD, installReferrer: 'utm_source=other' });
    await sync.drain();
    await sync.drain();

    expect(send).toHaveBeenCalledTimes(1);
    expect(state.peek().syncedAt).not.toBeNull();
  });

  it('coalesces concurrent drains into one request', async () => {
    let resolveSend: (() => void) | undefined;
    const send = vi.fn().mockImplementation(
      () =>
        new Promise<void>((r) => {
          resolveSend = r;
        }),
    );
    const sync = createInstallReferrerSync({ state, send, logFailure });

    sync.enqueue(PAYLOAD);
    // Launch and login can both drain in the same tick.
    const a = sync.drain();
    const b = sync.drain();
    resolveSend?.();
    await Promise.all([a, b]);

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('does not send an empty payload', async () => {
    const send = vi.fn().mockResolvedValue({});
    const sync = createInstallReferrerSync({ state, send, logFailure });

    // What iOS/web produce when nothing was captured.
    sync.enqueue({ mobile: '9876543210', installReferrer: null, utm: {} });
    await sync.drain();

    expect(send).not.toHaveBeenCalled();
    expect(state.peek().syncPayload).toBeNull();
  });

  it('does send an organic-looking payload that still carries a field', async () => {
    const send = vi.fn().mockResolvedValue({});
    const sync = createInstallReferrerSync({ state, send, logFailure });

    sync.enqueue({
      mobile: '9876543210',
      installReferrer: null,
      utm: { analyticsInstanceId: 'abc123' },
    });
    await sync.drain();

    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('classification helpers', () => {
  it('isPermanentRejection', () => {
    expect(isPermanentRejection(httpError(400))).toBe(true);
    expect(isPermanentRejection(httpError(422))).toBe(true);
    expect(isPermanentRejection(httpError(429))).toBe(false);
    expect(isPermanentRejection(httpError(500))).toBe(false);
    expect(isPermanentRejection(httpError(503))).toBe(false);
    expect(isPermanentRejection(new Error('Network Error'))).toBe(false);
  });

  it('isEmptyPayload', () => {
    expect(
      isEmptyPayload({ mobile: '9', installReferrer: null, utm: {} }),
    ).toBe(true);
    expect(isEmptyPayload({ mobile: '9', installReferrer: 'x', utm: {} })).toBe(
      false,
    );
    expect(
      isEmptyPayload({ mobile: '9', installReferrer: null, utm: { a: 'b' } }),
    ).toBe(false);
  });
});
