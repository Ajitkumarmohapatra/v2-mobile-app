import { readV1Item, removeV1Item } from '@/store/persistence';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

const SECURE_STORE_OPTIONS = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

type AuthOtpRequestState = {
  requestId: string | null;
  identifier: string | null;
  channel: 'email' | 'mobile' | null;
  referralCode: string | null;
  /** Epoch ms of the OTP request; absent on snapshots written before it existed. */
  requestedAt?: number | null;
};

type PersistedAuthState = {
  token?: string | null;
  refreshToken?: string | null;
  otpRequest?: AuthOtpRequestState | null;
};

type PersistedAuthStorageValue = {
  state?: PersistedAuthState;
  version?: number;
};

/**
 * The keychain could not be read, as distinct from "there is no session".
 *
 * The difference decides what happens to a real user: an empty read means show
 * the signup screen, an unreadable one means the session may still exist and
 * must not be overwritten with nulls. Conflating them is how a transient
 * keychain failure turns into a permanent logout, so this is thrown rather
 * than swallowed and the auth store decides — see `useAuthStore`.
 */
export class AuthStorageUnavailableError extends Error {
  constructor(name: string, cause?: unknown) {
    super(`Auth storage unreadable (${name})`);
    this.name = 'AuthStorageUnavailableError';
    this.cause = cause;
  }
}

let v1AdoptionAttempted = false;

const isWeb = Platform.OS === 'web';

const READ_ATTEMPTS = 3;
const WRITE_ATTEMPTS = 3;

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Set once a read has exhausted its retries; cleared by any successful read.
 *
 * While it is set, writes are refused. The blob on disk is the only surviving
 * copy of a session we could not read, and every in-memory value is therefore
 * an empty placeholder rather than state — persisting one would destroy the
 * very thing the retry was protecting. A locked iOS device can hold this true
 * for hours (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`), and a background push can mount
 * the app in exactly that state, so this has to be a latch and not a timeout.
 */
let readUnavailable = false;

/** True when the last read failed and the on-disk session is being protected. */
export function isAuthStorageUnavailable(): boolean {
  return readUnavailable;
}

/**
 * Serialises writes to one key and lets a superseded write bail.
 *
 * zustand's persist fires `setItem` from every `set` without awaiting it, so a
 * synchronous burst — `setAuthUser`, `setSession`, `clearOtpRequest` inside one
 * OTP commit — starts three overlapping round trips against the same key. Each
 * one captured its own snapshot, so the older ones' read-backs are guaranteed
 * to mismatch: not because the write failed, but because a newer value
 * legitimately replaced it. A retry loop with no notion of order reads that as
 * "not durable yet" and re-writes its stale snapshot last, and the first
 * snapshot in a signup commit is the one taken before the token was set.
 *
 * So a write records its sequence number, and any attempt made after a newer
 * write has been queued for that key is abandoned rather than replayed.
 */
let writeSeq = 0;
const latestSeq = new Map<string, number>();
let writeChain: Promise<void> = Promise.resolve();

/**
 * Write, then read back to confirm it landed.
 *
 * SecureStore reports success before the value is durable on some Android
 * OEMs, so a plain `setItemAsync` is not proof the session survived. The
 * read-back is what makes deleting the previous copy safe.
 */
const writeSecureVerified = async (
  name: string,
  value: string,
  seq: number,
): Promise<boolean> => {
  for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt += 1) {
    // A newer value for this key is already queued; this one is history.
    if (latestSeq.get(name) !== seq) return true;

    try {
      await SecureStore.setItemAsync(name, value, SECURE_STORE_OPTIONS);
      const readBack = await SecureStore.getItemAsync(
        name,
        SECURE_STORE_OPTIONS,
      );
      if (readBack === value) return true;
      if (latestSeq.get(name) !== seq) return true;
      console.warn(
        `Auth storage write not durable yet (${name}), attempt ${attempt}/${WRITE_ATTEMPTS}.`,
      );
    } catch (error) {
      console.error(
        `Auth storage write failed (${name}), attempt ${attempt}/${WRITE_ATTEMPTS}:`,
        error,
      );
    }
    if (attempt < WRITE_ATTEMPTS) await delay(attempt * 150);
  }
  return false;
};

/** Queue a verified write behind any already in flight for this key. */
const enqueueWrite = (name: string, value: string): Promise<boolean> => {
  const seq = ++writeSeq;
  latestSeq.set(name, seq);

  const result = writeChain.then(() => writeSecureVerified(name, value, seq));
  writeChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
};

const readSecureWithRetry = async (name: string): Promise<string | null> => {
  let lastError: unknown;

  for (let attempt = 1; attempt <= READ_ATTEMPTS; attempt += 1) {
    try {
      const value = await SecureStore.getItemAsync(name, SECURE_STORE_OPTIONS);
      readUnavailable = false;
      return value;
    } catch (error) {
      lastError = error;
      console.error(
        `Auth storage read failed (${name}), attempt ${attempt}/${READ_ATTEMPTS}:`,
        error,
      );
    }

    if (attempt < READ_ATTEMPTS) await delay(attempt * 150);
  }

  readUnavailable = true;
  throw new AuthStorageUnavailableError(name, lastError);
};

const readLocalStorage = (name: string): string | null => {
  if (typeof window === 'undefined') return null;

  try {
    return window.localStorage.getItem(name);
  } catch (error) {
    console.error(
      `Failed to read auth storage from localStorage (${name}):`,
      error,
    );
    return null;
  }
};

const writeLocalStorage = (name: string, value: string): void => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(name, value);
  } catch (error) {
    console.error(
      `Failed to write auth storage to localStorage (${name}):`,
      error,
    );
  }
};

const removeLocalStorage = (name: string): void => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(name);
  } catch (error) {
    console.error(
      `Failed to remove auth storage from localStorage (${name}):`,
      error,
    );
  }
};

/**
 * Recover a session written by v1 (`mobile-app-BM`).
 *
 * v1 wrote the auth blob to SecureStore under this same key, so the common
 * upgrade path needs nothing here. This covers the rest: a v1 install whose
 * SecureStore write never landed and which was therefore running off v1's own
 * MMKV fallback. That copy is in v1's *encrypted* instance, so it has to be
 * read through `readV1Item` — v2's own instance is a different file and can
 * only ever answer null.
 *
 * The v1 copy is dropped only once the value is verifiably in SecureStore.
 */
const adoptV1AuthSession = async (name: string): Promise<string | null> => {
  if (isWeb || v1AdoptionAttempted) return null;
  v1AdoptionAttempted = true;

  const v1Value = readV1Item(name);
  if (!v1Value) return null;

  if (await enqueueWrite(name, v1Value)) {
    removeV1Item(name);
  } else {
    console.warn(
      `Auth storage migration deferred (${name}); keeping v1 copy for retry.`,
    );
  }

  return v1Value;
};

const authSecureStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (isWeb) {
      return readLocalStorage(name);
    }

    // Throws `AuthStorageUnavailableError` after exhausting retries. Do not
    // catch it here: a null return would be read as a clean logged-out state
    // and the next write would overwrite a session that is still on disk.
    const value = await readSecureWithRetry(name);
    if (value) return value;

    return await adoptV1AuthSession(name);
  },
  setItem: async (name: string, value: string): Promise<void> => {
    if (isWeb) {
      writeLocalStorage(name, value);
      return;
    }

    // The read failed, so whatever is in memory is a placeholder, not state.
    // Writing it would overwrite the session still sitting on disk — the exact
    // loss the retry existed to prevent. See `readUnavailable`.
    if (readUnavailable) {
      console.warn(
        `Auth storage write suppressed (${name}); last read failed and the stored session is being preserved.`,
      );
      return;
    }

    if (await enqueueWrite(name, value)) {
      removeV1Item(name);
    } else {
      // Deleting the v1 copy now would discard the only surviving record of
      // the session, so it stays until a write is confirmed.
      console.error(
        `Auth session may not have persisted (${name}); v1 copy retained.`,
      );
    }
  },
  removeItem: async (name: string): Promise<void> => {
    if (isWeb) {
      removeLocalStorage(name);
      return;
    }

    try {
      // Overwrite rather than delete: `deleteItemAsync` is the flakier of the
      // two on Android, and a failed delete would leave the old token intact.
      const clearedValue: PersistedAuthStorageValue = {
        state: {
          token: null,
          refreshToken: null,
          otpRequest: {
            requestId: null,
            identifier: null,
            channel: null,
            referralCode: null,
            requestedAt: null,
          },
        },
      };

      await SecureStore.setItemAsync(
        name,
        JSON.stringify(clearedValue),
        SECURE_STORE_OPTIONS,
      );
    } catch (error) {
      console.error(
        `Failed to clear auth storage in SecureStore (${name}):`,
        error,
      );
    } finally {
      removeV1Item(name);
    }
  },
};

export default authSecureStorage;
