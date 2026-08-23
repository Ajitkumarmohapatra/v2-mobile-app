import { logWarn } from '@/lib/observability/logging';
import * as SecureStore from 'expo-secure-store';
import { createMMKV, type MMKV } from 'react-native-mmkv';

/**
 * Read access to the stores written by v1 (`mobile-app-BM`).
 *
 * v1 and v2 ship as the same Play listing under one package id
 * (`app.blinkmoney.in`), so a store update leaves every v1 file on disk. What
 * changed is where v2 looks: v1 wrote every zustand store into an MMKV instance
 * named `auth-storage`, encrypted with a key it kept in SecureStore; v2 writes
 * to a plain instance named `blinkmoney.app`. Nothing was deleted — v2 simply
 * opens a different, empty file and concludes the user has never signed in.
 *
 * That is the whole of the "updated from v1 and landed on the OTP screen"
 * report: the auth token lives in SecureStore and does survive, but the user id
 * lives in `users-storage-key` inside the encrypted instance, and
 * `app/index.tsx` requires both. Token without user id is the half-authenticated
 * state.
 *
 * Read-only by design. Adoption (copy up, then forget) belongs to the adapters
 * that own each key — see `storage.native.ts` and `store/auth/auth-storage.ts`.
 */

const V1_ENCRYPTION_KEY_ID = 'mkv-encryption-key-v1';
const V1_MMKV_ID = 'auth-storage';

/**
 * Whether v1's data is readable, definitively absent, or currently unknowable.
 *
 * The third case is the one that matters. The keystore is briefly unavailable
 * after a reboot before first unlock, and on some Android OEMs at cold start.
 * Reporting that as `absent` would tell `app/index.tsx` an upgraded user has no
 * v1 profile, which it would read as a token with no user behind it and wipe —
 * destroying an account whose data and token are both intact on disk, because
 * we asked at the wrong moment. Callers that act destructively on "no v1 data"
 * must treat `unavailable` as "do not act".
 */
export type V1StorageStatus = 'available' | 'absent' | 'unavailable';

let status: V1StorageStatus | null = null;
let instance: MMKV | null = null;

/**
 * Open v1's instance, memoising only a definitive answer.
 *
 * `unavailable` is deliberately not latched, so the next caller asks again.
 *
 * Synchronous throughout: zustand rehydrates synchronously off MMKV, and an
 * async key read here would let a store report "empty" during the window before
 * the key arrives — the same false logged-out state this module exists to
 * prevent.
 */
function v1MMKV(): MMKV | null {
  if (status !== null && status !== 'unavailable') return instance;

  try {
    const key = SecureStore.getItem(V1_ENCRYPTION_KEY_ID);
    if (!key) {
      // A definitive negative: the keystore answered and there is no v1 key.
      // The fresh-install path, and the overwhelmingly common one.
      status = 'absent';
      return null;
    }

    instance = createMMKV({ id: V1_MMKV_ID, encryptionKey: key });
    status = 'available';
  } catch (error) {
    // Two very different faults land here — a key that no longer decrypts the
    // file (keychain restored from another device) and a keystore that is
    // simply not ready yet — and they are indistinguishable from the outside.
    // Neither is latched.
    logWarn('[v1-storage] unreadable on this attempt', error);
    instance = null;
    status = 'unavailable';
  }

  return instance;
}

export function v1StorageStatus(): V1StorageStatus {
  v1MMKV();
  return status ?? 'unavailable';
}

/** Read one v1 persist key, or null when absent or unreachable. */
export function readV1Item(name: string): string | null {
  try {
    return v1MMKV()?.getString(name) ?? null;
  } catch (error) {
    logWarn(`[v1-storage] read failed (${name})`, error);
    return null;
  }
}

/**
 * Drop one v1 key once its value is safely in v2's own storage.
 *
 * Only call after a verified write: deleting first turns a failed adoption into
 * permanent data loss, and the copy-up is idempotent so migrating twice is
 * harmless.
 */
export function removeV1Item(name: string): void {
  try {
    v1MMKV()?.remove(name);
  } catch (error) {
    logWarn(`[v1-storage] remove failed (${name})`, error);
  }
}

/**
 * Keys describing the *install* rather than the session, kept across a wipe.
 *
 * `install-attribution-storage-key` marks that the Play install referrer has
 * already been read. Play re-serves that referrer for 90 days, so losing the
 * mark makes the next launch ask again and re-attribute a long-standing user as
 * a fresh campaign install. A forced logout says the session is untrustworthy;
 * it says nothing about where the install came from. `clearAllStores` excludes
 * the v2 copy for the same reason.
 */
const INSTALL_SCOPED_KEYS = new Set(['install-attribution-storage-key']);

/**
 * Wipe v1's session data.
 *
 * Part of a forced logout: clearing local storage has to include v1's file, or
 * the next launch reads the old session straight back out of it.
 */
export function clearV1Session(): void {
  const mmkv = v1MMKV();
  if (!mmkv) return;

  try {
    for (const key of mmkv.getAllKeys()) {
      if (INSTALL_SCOPED_KEYS.has(key)) continue;
      mmkv.remove(key);
    }
  } catch (error) {
    logWarn('[v1-storage] session wipe failed', error);
  }
}
