import type { StateStorage } from 'zustand/middleware';

/** localStorage-backed adapter for the web target. */
export const persistStorage: StateStorage = {
  getItem: (name) => {
    try {
      return globalThis.localStorage?.getItem(name) ?? null;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      globalThis.localStorage?.setItem(name, value);
    } catch {
      /* noop */
    }
  },
  removeItem: (name) => {
    try {
      globalThis.localStorage?.removeItem(name);
    } catch {
      /* noop */
    }
  },
};

/** Mirrors the native adapter's exclusions — see `storage.native.ts`. */
const INSTALL_SCOPED_KEYS = new Set([
  'referral-attribution-storage-key',
  'install-attribution-storage-key',
  'avatar-storage-key',
  'welcome-story-storage-key',
  'support-install-id-storage-key',
]);

/** Wipe every persisted store except the install-scoped keys above. */
export function clearAllStorage(): void {
  try {
    const store = globalThis.localStorage;
    if (!store) return;
    for (const key of Object.keys(store)) {
      if (INSTALL_SCOPED_KEYS.has(key)) continue;
      store.removeItem(key);
    }
  } catch {
    /* noop */
  }
}

export default persistStorage;
