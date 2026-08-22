import * as SecureStore from 'expo-secure-store';
import { createMMKV, type MMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

/**
 * Encrypted MMKV instance, used only for install attribution.
 *
 * WHY A SEPARATE INSTANCE
 *
 * The raw install referrer is the most sensitive thing the app persists before
 * login: it carries Meta's encrypted attribution ciphertext in `utm_content`
 * and Google click ids (`gclid`/`gbraid`/`wbraid`), which is exactly why
 * `lib/attribution/utm.ts` raises the length cap to 4096 for those keys. In v1
 * this lived in an encrypted MMKV file; v2 moved every store into one
 * unencrypted instance, so it has been sitting on disk in the clear.
 *
 * It is NOT fixed by encrypting the shared `blinkmoney.app` instance: MMKV
 * cannot read plaintext data once an encryption key is supplied, so doing that
 * would silently wipe auth, theme and onboarding state for every existing
 * install. A dedicated instance gets the referrer encrypted without touching
 * anything already persisted.
 *
 * The key is generated once and kept in the platform keystore/keychain. All
 * calls here are the synchronous SecureStore variants on purpose — an async key
 * read would let zustand rehydrate before the store is readable, and a store
 * that reports "no referrer yet" during that window is exactly the race that
 * causes a second Play referrer read.
 */

const ENCRYPTION_KEY_ID = 'blinkmoney.attribution.mmkv.key.v1';
const ATTRIBUTION_MMKV_ID = 'blinkmoney.attribution';

/** 32 random bytes as 64 hex chars. `crypto` is polyfilled in `index.js`. */
function generateEncryptionKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function resolveEncryptionKey(): string | null {
  try {
    const existing = SecureStore.getItem(ENCRYPTION_KEY_ID);
    if (existing) return existing;

    const created = generateEncryptionKey();
    SecureStore.setItem(ENCRYPTION_KEY_ID, created, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED,
    });
    return created;
  } catch {
    // Keystore unavailable (locked device on some Android OEMs, corrupted
    // keychain entry). Attribution must never take the app down, so fall back
    // to an unencrypted instance and keep working — see `isEncrypted` below,
    // which lets callers report the degraded state.
    return null;
  }
}

let instance: MMKV | null = null;
let encrypted = false;

function attributionMMKV(): MMKV {
  if (instance) return instance;

  const key = resolveEncryptionKey();
  try {
    instance = createMMKV(
      key
        ? { id: ATTRIBUTION_MMKV_ID, encryptionKey: key }
        : { id: ATTRIBUTION_MMKV_ID },
    );
    encrypted = Boolean(key);
  } catch {
    // A key mismatch against an existing file (key rotated, keychain restored
    // from another device) makes the old contents unreadable. Reopening plain
    // is wrong — it would leave the referrer in the clear. Open a fresh
    // encrypted file under a new id instead and treat the install as having no
    // stored attribution, which the outbox handles as a normal first capture.
    instance = createMMKV(
      key
        ? { id: `${ATTRIBUTION_MMKV_ID}.v2`, encryptionKey: key }
        : { id: `${ATTRIBUTION_MMKV_ID}.v2` },
    );
    encrypted = Boolean(key);
  }

  return instance;
}

/** Whether the referrer is actually being written encrypted. */
export function isAttributionStorageEncrypted(): boolean {
  attributionMMKV();
  return encrypted;
}

export const attributionStorage: StateStorage = {
  getItem: (name) => attributionMMKV().getString(name) ?? null,
  setItem: (name, value) => attributionMMKV().set(name, value),
  removeItem: (name) => {
    attributionMMKV().remove(name);
  },
};

/**
 * Read v1's attribution record, if this device upgraded from `mobile-app-BM`.
 *
 * v1 and v2 ship as the same Play listing and share one package id, so an
 * upgrade keeps v1's files on disk. Both apps use the persist key
 * `install-attribution-storage-key`, but v1 wrote it into MMKV instance
 * `auth-storage` (encrypted with its own SecureStore key) while v2 reads a
 * different instance. Without this, an upgraded device rehydrates empty,
 * decides it has never read the Play referrer, and asks again — and Play
 * happily re-serves the original referrer for 90 days, re-attributing a
 * long-standing user as a fresh campaign install.
 *
 * Returns the raw JSON string v1 persisted, or `null` when this is a genuine
 * fresh install (the overwhelmingly common case, and the cheap path).
 */
const V1_ENCRYPTION_KEY_ID = 'mkv-encryption-key-v1';
const V1_MMKV_ID = 'auth-storage';
const V1_PERSIST_KEY = 'install-attribution-storage-key';

export function readLegacyInstallAttribution(): string | null {
  try {
    const key = SecureStore.getItem(V1_ENCRYPTION_KEY_ID);
    if (!key) return null;

    const legacy = createMMKV({ id: V1_MMKV_ID, encryptionKey: key });
    return legacy.getString(V1_PERSIST_KEY) ?? null;
  } catch {
    return null;
  }
}
